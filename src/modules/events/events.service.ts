import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { describeError } from '../../common/describe-error.js';
import { CreateEventDto } from './dto/create-event.dto.js';
import { eventIdentity } from './event-identity.js';
import { EventsRepository } from './repositories/events.repository.js';
import { EventResults } from './repositories/event-results.js';
import { NewEvent } from './schemas/event.schema.js';

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly repository: EventsRepository,
    private readonly results: EventResults,
  ) {}

  /**
   * Stores an event received from a sender.
   *
   * @param dto - Validated request body.
   * @returns The id of the event, the same one when it is sent again.
   * @throws ServiceUnavailableException when the event could not be stored.
   */
  async accept(dto: CreateEventDto): Promise<{ id: string }> {
    try {
      const event = this.toNewEvent(dto);
      await this.repository.store(event);

      return { id: event._id };
    } catch (error) {
      this.logger.error(`Failed to store event: ${describeError(error)}`);
      throw new ServiceUnavailableException('Event could not be stored');
    }
  }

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

  private toNewEvent(dto: CreateEventDto): NewEvent {
    return {
      _id: eventIdentity(dto),
      patientId: dto.patientId,
      type: dto.type,
      data: dto.data,
      ts: new Date(dto.ts),
      receivedAt: new Date(),
    };
  }
}
