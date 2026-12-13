import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGODB_URI'),
        // Durable writes: acknowledged only after the journal. See ADR 0004.
        writeConcern: { w: 'majority', journal: true },
        // Fast failure: fail at once while disconnected. See ADR 0004.
        bufferCommands: false,
        // Fast failure: 1 s per stage, all three needed. See ADR 0004.
        serverSelectionTimeoutMS: 1000,
        connectTimeoutMS: 1000,
        socketTimeoutMS: 1000,
      }),
    }),
  ],
})
export class DatabaseModule {}
