import { Controller, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { OperationsService } from './operations.service.js';

@Controller('events')
export class OperationsController {
  constructor(private readonly operations: OperationsService) {}

  @Post(':id/retry')
  @HttpCode(HttpStatus.ACCEPTED)
  retry(@Param('id') id: string): Promise<{ id: string }> {
    return this.operations.retryFailedEvent(id);
  }
}
