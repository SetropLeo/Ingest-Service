import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { CreateEventDto } from '../dto/create-event.dto.js';
import { eventIdentity } from '../identity/event-identity.js';
import { EventsRepository } from '../repositories/events.repository.js';

@Injectable()
export class IngestService {
  private readonly logger = new Logger(IngestService.name);

  constructor(private readonly repository: EventsRepository) {}

  async accept(dto: CreateEventDto): Promise<{ id: string }> {
    try {
      const id = eventIdentity(dto);
      await this.repository.store({
        _id: id,
        patientId: dto.patientId,
        type: dto.type,
        data: dto.data,
        ts: new Date(dto.ts),
        receivedAt: new Date(),
      });
      return { id };
    } catch (error) {
      // Error messages can carry clinical data: log only name and code. See ADR 0008.
      const { name, code } = error as {
        name?: string;
        code?: string | number;
      };
      this.logger.error(`Failed to store event: ${name} ${code ?? ''}`.trim());
      throw new ServiceUnavailableException('Event could not be stored');
    }
  }
}
