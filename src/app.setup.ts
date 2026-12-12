import { INestApplication } from '@nestjs/common';

export function configureApp(app: INestApplication) {
  // On SIGTERM or SIGINT, runs the modules' cleanup (e.g. closing the MongoDB connection) before exiting.
  app.enableShutdownHooks();
}
