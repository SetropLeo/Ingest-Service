import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CreateEventDto } from './create-event.dto.js';
import { IngestService } from './ingest.service.js';

@Controller('events')
export class EventsController {
  constructor(private readonly ingest: IngestService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  create(@Body() dto: CreateEventDto) {
    return this.ingest.accept(dto);
  }
}
