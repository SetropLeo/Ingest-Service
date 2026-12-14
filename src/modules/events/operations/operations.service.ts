import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EventResults } from '../repositories/event-results.js';

@Injectable()
export class OperationsService {
  constructor(private readonly results: EventResults) {}

  /**
   * Puts a failed event back in the queue to be tried again.
   *
   * @param eventId - Event to try again.
   * @returns The id of the event.
   * @throws NotFoundException When there is no such event.
   * @throws ConflictException When the event has not failed.
   */
  async retryFailedEvent(eventId: string): Promise<{ id: string }> {
    const result = await this.results.requeueFailed(eventId);

    if (result === 'not-found') {
      throw new NotFoundException('Event not found');
    }

    if (result === 'not-failed') {
      throw new ConflictException('Only a failed event can be retried');
    }

    return { id: eventId };
  }
}
