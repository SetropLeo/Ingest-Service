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

  /** Liveness: tells that the process runs. Must not check dependencies. */
  @Get('livez')
  live() {
    return { status: 'ok' };
  }

  /** Readiness: tells whether MongoDB is reachable. */
  @Get('healthz')
  @HealthCheck()
  check() {
    return this.health.check([
      () => this.mongoose.pingCheck('mongodb').withTimeout(2000),
    ]);
  }
}
