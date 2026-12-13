import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventQueue } from '../storage/event-queue.js';
import { Event } from '../storage/event.schema.js';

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
  private readyPatients: string[] = [];

  constructor(
    private readonly queue: EventQueue,
    config: ConfigService,
  ) {
    this.orderingWindowInMilliseconds =
      config.getOrThrow<number>('ORDERING_WINDOW_MS');
  }

  /**
   * Takes the next event and marks it as processing.
   *
   * @returns The event, or `null` when no patient can start now. It searches
   * again only once per call, so a busy queue is not searched in a loop.
   * @throws When MongoDB does not answer.
   */
  async takeNext(): Promise<Event | null> {
    const eventFromKnownPatients = await this.takeFromReadyPatients();

    if (eventFromKnownPatients) {
      return eventFromKnownPatients;
    }

    await this.searchReadyPatients();

    return this.takeFromReadyPatients();
  }

  private async takeFromReadyPatients(): Promise<Event | null> {
    let patientId = this.readyPatients.shift();

    while (patientId !== undefined) {
      const event = await this.queue.takeEarliestOf(
        patientId,
        this.arrivedBefore(),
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

  /** Latest arrival that already waited the ordering window. */
  private arrivedBefore(): Date {
    const now = Date.now();

    return new Date(now - this.orderingWindowInMilliseconds);
  }
}
