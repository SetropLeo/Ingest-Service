import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import { CreateEventDto } from '../dto/create-event.dto.js';
import { IngestService } from '../services/ingest.service.js';

@Controller({ path: 'events', version: ['1', VERSION_NEUTRAL] })
export class EventsController {
  constructor(private readonly ingest: IngestService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  create(@Body() dto: CreateEventDto) {
    return this.ingest.accept(dto);
  }
}
