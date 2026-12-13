import { Injectable } from '@nestjs/common';
import { EventStatistics } from '../storage/event-statistics.js';

/** The state of the queue, for the people who run the service. */
export interface QueueStats {
  pending: number;
  processing: number;
  failed: number;
  /** Age of the oldest pending event in seconds, or `null` when none is pending. */
  oldestPendingAgeSeconds: number | null;
}

@Injectable()
export class OperationsService {
  constructor(private readonly statistics: EventStatistics) {}

  /**
   * Tells how many events wait, run and failed, and how long the oldest
   * pending one has waited. If that age only grows, the service is not keeping
   * up. It carries no data of any patient.
   *
   * @throws When MongoDB does not answer.
   */
  async getQueueStats(): Promise<QueueStats> {
    const counts = await this.statistics.readQueue();
    const oldestArrival = counts.oldestPendingReceivedAt;

    return {
      pending: counts.pending,
      processing: counts.processing,
      failed: counts.failed,
      oldestPendingAgeSeconds: this.ageInSeconds(oldestArrival),
    };
  }

  private ageInSeconds(arrival: Date | null): number | null {
    if (arrival === null) {
      return null;
    }

    const ageInMilliseconds = Date.now() - arrival.getTime();
    const ageInSeconds = Math.floor(ageInMilliseconds / 1000);

    return Math.max(ageInSeconds, 0);
  }
}
