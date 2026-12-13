import {
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';

/**
 * Applies the HTTP settings shared by the application and the tests.
 *
 * @param app - Application to configure, before it starts listening.
 */
export function configureApp(app: INestApplication) {
  // Version in the URL, e.g. /v1/healthz.
  app.enableVersioning({ type: VersioningType.URI });

  // Rejects missing, invalid or unknown fields with 400.
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );

  // On SIGTERM or SIGINT, closes connections (e.g. MongoDB) before exiting.
  app.enableShutdownHooks();
}
