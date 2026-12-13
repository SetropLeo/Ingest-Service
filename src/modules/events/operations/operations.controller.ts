import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { OperationsService, QueueStats } from './operations.service.js';

@Controller({ path: 'events', version: '1' })
export class OperationsController {
  constructor(private readonly operations: OperationsService) {}

  @Get('stats')
  getStats(): Promise<QueueStats> {
    return this.operations.getQueueStats();
  }

  @Post(':id/retry')
  @HttpCode(HttpStatus.ACCEPTED)
  retry(@Param('id') id: string): Promise<{ id: string }> {
    return this.operations.retryFailedEvent(id);
  }
}
