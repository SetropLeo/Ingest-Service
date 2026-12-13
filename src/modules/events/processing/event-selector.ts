import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventRecovery } from '../storage/event-recovery.js';
import { EventQueue } from '../storage/event-queue.js';
import { TakenEvent } from '../storage/event.schema.js';
import { createLease, Lease } from '../storage/lease.js';

const PATIENTS_PER_SEARCH = 100;

/**
 * Chooses the next event to process: one patient at a time, the earliest event
 * of that patient. One search lists several ready patients, used one by one
 * before searching again, so a take does not pay for a search. The list is only
 * a hint, because every take checks again in the database.
 */
@Injectable()
export class EventSelector {
  private readonly orderingWindowInMilliseconds: number;
  private readonly leaseDurationInMilliseconds: number;
  private readyPatients: string[] = [];

  constructor(
    private readonly queue: EventQueue,
    private readonly recovery: EventRecovery,
    config: ConfigService,
  ) {
    this.orderingWindowInMilliseconds =
      config.getOrThrow<number>('ORDERING_WINDOW_MS');
    this.leaseDurationInMilliseconds =
      config.getOrThrow<number>('LEASE_DURATION_MS');
  }

  /**
   * Takes the next event and marks it as processing.
   *
   * @returns The event, or `null` when no patient can start now. It searches
   * again only once per call, so a busy queue is not searched in a loop.
   * @throws When MongoDB does not answer.
   */
  async takeNext(): Promise<TakenEvent | null> {
    const abandonedEvent = await this.recovery.retakeExpired(this.newLease());

    if (abandonedEvent) {
      return abandonedEvent;
    }

    const eventFromKnownPatients = await this.takeFromReadyPatients();

    if (eventFromKnownPatients) {
      return eventFromKnownPatients;
    }

    await this.searchReadyPatients();

    return this.takeFromReadyPatients();
  }

  private async takeFromReadyPatients(): Promise<TakenEvent | null> {
    let patientId = this.readyPatients.shift();

    while (patientId !== undefined) {
      const event = await this.queue.takeEarliestOf(
        patientId,
        this.arrivedBefore(),
        this.newLease(),
      );

      if (event) {
        return event;
      }

      patientId = this.readyPatients.shift();
    }

    return null;
  }

  private async searchReadyPatients(): Promise<void> {
    this.readyPatients = await this.queue.findReadyPatients(
      this.arrivedBefore(),
      PATIENTS_PER_SEARCH,
    );
  }

  private newLease(): Lease {
    return createLease(this.leaseDurationInMilliseconds);
  }

  /** Latest arrival that already waited the ordering window. */
  private arrivedBefore(): Date {
    const now = Date.now();

    return new Date(now - this.orderingWindowInMilliseconds);
  }
}
