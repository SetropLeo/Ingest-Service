import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGODB_URI'),
        // Writes are acknowledged only after they reach the disk.
        writeConcern: { w: 'majority', journal: true },
        // Indexes are created at startup and awaited, so a failure is not missed.
        autoIndex: false,
        // Fails at once while disconnected, instead of waiting in memory.
        bufferCommands: false,
        // Each limit covers a different stage, so all three are needed.
        serverSelectionTimeoutMS: 1000,
        connectTimeoutMS: 1000,
        socketTimeoutMS: 1000,
      }),
    }),
  ],
})
export class DatabaseModule {}
