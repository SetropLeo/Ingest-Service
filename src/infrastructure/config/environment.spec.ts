import { describe, expect, it } from 'vitest';
import { validateEnvironment } from './environment.js';

const validConfig = { MONGODB_URI: 'mongodb://user:secret@host/db' };

describe('validateEnvironment', () => {
  it('applies the defaults when only the connection string is set', () => {
    const environment = validateEnvironment(validConfig);

    expect(environment).toMatchObject({
      PORT: 3000,
      WORKER_CONCURRENCY: 200,
      WORKER_POLL_INTERVAL_MS: 500,
      EXTERNAL_SYSTEM_DELAY_MS: 5000,
      ORDERING_WINDOW_MS: 2000,
      LEASE_DURATION_MS: 30000,
      EXTERNAL_SYSTEM_TIMEOUT_MS: 15000,
      RETRY_DELAY_MS: 5000,
      MAX_ATTEMPTS: 10,
      EXTERNAL_SYSTEM_FAILURE_RATE: 0,
    });
  });

  it('converts numeric strings to numbers', () => {
    const environment = validateEnvironment({
      ...validConfig,
      PORT: '3100',
      WORKER_CONCURRENCY: '10',
    });

    expect(environment.PORT).toBe(3100);
    expect(environment.WORKER_CONCURRENCY).toBe(10);
  });

  it.each([
    ['is missing', undefined],
    ['is empty', ''],
  ])('refuses a connection string that %s', (_name, value) => {
    const config = { MONGODB_URI: value };

    expect(() => validateEnvironment(config)).toThrow(/MONGODB_URI/);
  });

  it.each([
    ['PORT', 'abc'],
    ['PORT', '0'],
    ['PORT', '70000'],
    ['WORKER_CONCURRENCY', '0'],
    ['WORKER_CONCURRENCY', '1.5'],
    ['WORKER_POLL_INTERVAL_MS', '-1'],
    ['EXTERNAL_SYSTEM_DELAY_MS', 'soon'],
    ['ORDERING_WINDOW_MS', '-1'],
    ['ORDERING_WINDOW_MS', '1.5'],
    ['LEASE_DURATION_MS', '0'],
    ['EXTERNAL_SYSTEM_TIMEOUT_MS', '0'],
    ['RETRY_DELAY_MS', '0'],
    ['MAX_ATTEMPTS', '0'],
    ['EXTERNAL_SYSTEM_FAILURE_RATE', '-0.1'],
    ['EXTERNAL_SYSTEM_FAILURE_RATE', '1.1'],
    ['EXTERNAL_SYSTEM_FAILURE_RATE', 'often'],
  ])('refuses %s set to %s', (name, value) => {
    const config = { ...validConfig, [name]: value };

    expect(() => validateEnvironment(config)).toThrow(name);
  });

  it('never prints the value of an invalid variable', () => {
    const config = {
      MONGODB_URI: 'mongodb://user:secret@host/db',
      PORT: 'hunter2',
    };

    expect(() => validateEnvironment(config)).toThrow(/PORT/);
    expect(() => validateEnvironment(config)).not.toThrow(/hunter2|secret/);
  });

  it.each([
    ['equal to', '15000'],
    ['shorter than', '20000'],
  ])(
    'refuses a lease %s the timeout of the external system',
    (_name, timeout) => {
      const config = {
        ...validConfig,
        LEASE_DURATION_MS: '15000',
        EXTERNAL_SYSTEM_TIMEOUT_MS: timeout,
      };

      expect(() => validateEnvironment(config)).toThrow(
        /LEASE_DURATION_MS.*EXTERNAL_SYSTEM_TIMEOUT_MS/,
      );
    },
  );

  it('accepts a lease longer than the timeout', () => {
    const config = {
      ...validConfig,
      LEASE_DURATION_MS: '15001',
      EXTERNAL_SYSTEM_TIMEOUT_MS: '15000',
    };

    expect(() => validateEnvironment(config)).not.toThrow();
  });
});
