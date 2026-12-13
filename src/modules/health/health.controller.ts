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

  // Liveness: 200 while the process runs; must not check dependencies. See ADR 0005.
  @Get('livez')
  live() {
    return { status: 'ok' };
  }

  // Readiness: 200 when MongoDB answers a ping, 503 otherwise. See ADR 0005.
  @Get('healthz')
  @HealthCheck()
  check() {
    return this.health.check([
      () => this.mongoose.pingCheck('mongodb').withTimeout(2000),
    ]);
  }
}
