import {
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';

export function configureApp(app: INestApplication) {
  // Version in the URL, e.g. /v1/healthz. See ADR 0006.
  app.enableVersioning({ type: VersioningType.URI });

  // Rejects missing, invalid or unknown fields with 400, never echoing values. See ADRs 0007 and 0008.
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );

  // On SIGTERM or SIGINT, closes connections (e.g. MongoDB) before exiting.
  app.enableShutdownHooks();
}
