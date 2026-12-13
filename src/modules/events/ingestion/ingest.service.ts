import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { describeError } from '../../../infrastructure/logging/describe-error.js';
import { CreateEventDto } from './create-event.dto.js';
import { eventIdentity } from './event-identity.js';
import { EventsRepository } from '../storage/events.repository.js';
import { NewEvent } from '../storage/event.schema.js';

@Injectable()
export class IngestService {
  private readonly logger = new Logger(IngestService.name);

  constructor(private readonly repository: EventsRepository) {}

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
