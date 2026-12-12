import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  MongooseHealthIndicator,
} from '@nestjs/terminus';

@Controller({ version: '1' })
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly mongoose: MongooseHealthIndicator,
  ) {}

  // Liveness: answers 200 while the process runs. It checks no dependency,
  // because restarting the API does not fix an unavailable database.
  @Get('livez')
  live() {
    return { status: 'ok' };
  }

  // Readiness: 200 when MongoDB answers a ping, 503 when it does not.
  @Get('healthz')
  @HealthCheck()
  check() {
    return this.health.check([
      () => this.mongoose.pingCheck('mongodb').withTimeout(2000),
    ]);
  }
}
