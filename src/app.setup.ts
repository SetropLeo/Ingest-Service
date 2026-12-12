import {
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';

export function configureApp(app: INestApplication) {
  // Puts the version declared by each controller in the URL, e.g. /v1/healthz.
  app.enableVersioning({ type: VersioningType.URI });

  // Validates request bodies against their DTO and answers 400 for a missing,
  // invalid or unknown field. The error lists the fields, never the values sent.
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );

  // On SIGTERM or SIGINT, runs the modules' cleanup (e.g. closing the MongoDB connection) before exiting.
  app.enableShutdownHooks();
}
