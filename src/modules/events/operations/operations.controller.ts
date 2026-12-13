import { Controller, Get } from '@nestjs/common';
import { OperationsService, QueueStats } from './operations.service.js';

@Controller({ path: 'events', version: '1' })
export class OperationsController {
  constructor(private readonly operations: OperationsService) {}

  @Get('stats')
  getStats(): Promise<QueueStats> {
    return this.operations.getQueueStats();
  }
}
