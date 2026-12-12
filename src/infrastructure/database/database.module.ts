import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGODB_URI'),
        // A write is acknowledged only after it reached the on-disk journal, so a
        // crash right after a 202 does not lose the event.
        writeConcern: { w: 'majority', journal: true },
        // Fail at once while disconnected instead of queueing the operation.
        bufferCommands: false,
        // With MongoDB stopped or frozen, an operation must fail fast so the API
        // can answer 503 before the sender gives up. The driver has no limit for the
        // whole operation, so each stage gets 1 s (no server found, a connection
        // that never completes, an open connection that stops answering). Measured
        // worst case with a frozen MongoDB: 3.5 s.
        serverSelectionTimeoutMS: 1000,
        connectTimeoutMS: 1000,
        socketTimeoutMS: 1000,
      }),
    }),
  ],
})
export class DatabaseModule {}
