import { INestApplication, VersioningType } from '@nestjs/common';

export function configureApp(app: INestApplication) {
  // Puts the version declared by each controller in the URL, e.g. /v1/healthz.
  app.enableVersioning({ type: VersioningType.URI });

  // On SIGTERM or SIGINT, runs the modules' cleanup (e.g. closing the MongoDB connection) before exiting.
  app.enableShutdownHooks();
}
