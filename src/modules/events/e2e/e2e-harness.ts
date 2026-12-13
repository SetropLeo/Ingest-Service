import { INestApplication, InjectionToken } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import mongoose, { Connection } from 'mongoose';
import request from 'supertest';

// Runs against a real MongoDB, in a database of its own that is dropped at the end.
const mongoUrl = process.env.E2E_MONGODB_URL ?? 'mongodb://127.0.0.1:27017';

/** How long `vi.waitFor` waits for something that happens in the background. */
export const WAIT = { timeout: 10_000, interval: 50 };

/** A provider of the application that the test replaces. */
export interface Replacement {
  provider: InjectionToken;
  value: unknown;
}

/** Runs the application against a database of its own, as many times as needed. */
export interface E2eHarness {
  /** Connection to the database the applications use, to read and write it. */
  db: Connection;
  /** Starts one more instance of the application on a free port. */
  startApp: () => Promise<INestApplication>;
  /** Sends an event to an instance and returns the response. */
  send: (app: INestApplication, body: object) => request.Test;
  closeApps: () => Promise<void>;
  /** Closes the applications, drops the database and closes the connection. */
  close: () => Promise<void>;
}

/**
 * Connects to MongoDB and prepares to start instances of the application.
 *
 * @param environment - Variables set before the application is loaded, because
 * the configuration is read when the module loads.
 * @param replacements - Providers the instances use instead of the real ones.
 * @throws When MongoDB is not reachable.
 */
export async function createHarness(
  environment: Record<string, string>,
  replacements: Replacement[],
): Promise<E2eHarness> {
  const uri = `${mongoUrl}/ingest-e2e-${randomUUID()}`;
  const apps: INestApplication[] = [];
  let db: Connection;

  try {
    db = await mongoose
      .createConnection(uri, { serverSelectionTimeoutMS: 2000 })
      .asPromise();
  } catch {
    throw new Error(
      `MongoDB is not reachable at ${mongoUrl}. Start it with "docker compose up -d mongo" or set E2E_MONGODB_URL.`,
    );
  }

  process.env.MONGODB_URI = uri;
  Object.assign(process.env, environment);
  const { AppModule } = await import('../../../app.module.js');
  const { configureApp } = await import('../../../app.setup.js');

  const startApp = async () => {
    let builder = Test.createTestingModule({ imports: [AppModule] });
    for (const { provider, value } of replacements) {
      builder = builder.overrideProvider(provider).useValue(value);
    }
    const moduleRef = await builder.compile();
    const app = moduleRef.createNestApplication();
    configureApp(app);
    await app.listen(0);
    apps.push(app);
    return app;
  };

  const closeApps = async () => {
    await Promise.all(apps.splice(0).map((app) => app.close()));
  };

  return {
    db,
    startApp,
    send: (app, body) =>
      request(app.getHttpServer()).post('/events').send(body),
    closeApps,
    close: async () => {
      await closeApps();
      await db.dropDatabase();
      await db.close();
    },
  };
}
