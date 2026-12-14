import { Module } from '@nestjs/common';
import { ExternalSystem } from './external-system.js';
import { SimulatedExternalSystem } from './simulated-external-system.js';

@Module({
  providers: [{ provide: ExternalSystem, useClass: SimulatedExternalSystem }],
  exports: [ExternalSystem],
})
export class ExternalSystemModule {}
