import { execFile, execFileSync } from 'node:child_process';
import { connect } from 'node:net';
import { promisify } from 'node:util';

const run = promisify(execFile);

const COMPOSE_FILE = 'docker-compose.demo.yml';
const PROJECT_ROOT = new URL('../../', import.meta.url);
const IMAGE = 'ingest-demo-api';

/** Base URL of each instance of the API, from the host. */
export const INSTANCE_URLS = ['http://127.0.0.1:3101', 'http://127.0.0.1:3102'];
/** Compose service of each instance, in the same order as the URLs. */
export const INSTANCE_SERVICES = ['api-1', 'api-2'];
export const MONGODB_URL = 'mongodb://127.0.0.1:27117/ingest';
const PUBLISHED_PORTS = [3101, 3102, 27117];

/** The Docker Compose project of the demo, and nothing else. */
export class DockerEnvironment {
  private stopped = false;

  /**
   * Checks that Docker works and the ports are free, and removes what an
   * earlier demo that was cut short may have left.
   *
   * @throws With a message that says what to do.
   */
  async assertReady(): Promise<void> {
    await this.requireCommand(
      ['info'],
      'Docker is not running. Start Docker and try again.',
    );
    await this.requireCommand(
      ['compose', 'version'],
      'Docker Compose is not available. Install Docker Compose v2.',
    );
    await this.compose(['down', '--volumes', '--remove-orphans']);

    const busyPorts = await this.findBusyPorts();

    if (busyPorts.length > 0) {
      throw new Error(
        `Port ${busyPorts.join(', ')} is already in use. Stop what uses it and try again.`,
      );
    }
  }

  /** Builds the image and starts MongoDB and both instances, waiting until they are healthy. */
  async start(): Promise<void> {
    await this.compose(['up', '--detach', '--build', '--wait']);
  }

  /** Kills the process of one instance at once, with no chance to finish what it does. */
  async kill(service: string): Promise<void> {
    await this.compose(['kill', '--signal', 'SIGKILL', service]);
  }

  /** Starts an instance that was killed, waiting until it is healthy. */
  async restart(service: string): Promise<void> {
    await this.compose(['up', '--detach', '--wait', service]);
  }

  /** Removes the containers, the volume, the network and the image. It is safe to call twice. */
  async stop(): Promise<void> {
    if (this.stopped) {
      return;
    }
    this.stopped = true;
    await this.compose(['down', '--volumes', '--remove-orphans']);
    await run('docker', ['rmi', IMAGE]).catch(() => undefined);
  }

  /** Same as `stop`, but blocks, for the moment the process is leaving. */
  stopNow(): void {
    if (this.stopped) {
      return;
    }
    this.stopped = true;
    const options = { cwd: PROJECT_ROOT, stdio: 'ignore' } as const;

    try {
      execFileSync(
        'docker',
        this.composeArguments(['down', '--volumes', '--remove-orphans']),
        options,
      );
      execFileSync('docker', ['rmi', IMAGE], options);
    } catch {
      // Nothing left to clean, or Docker is gone. Either way there is no more to do.
    }
  }

  private composeArguments(command: string[]): string[] {
    return ['compose', '--file', COMPOSE_FILE, ...command];
  }

  private async compose(command: string[]): Promise<void> {
    try {
      await run('docker', this.composeArguments(command), {
        cwd: PROJECT_ROOT,
        maxBuffer: 64 * 1024 * 1024,
      });
    } catch (error) {
      const failure = error as { stderr?: string };
      const lastLines = (failure.stderr ?? '')
        .trim()
        .split('\n')
        .slice(-8)
        .join('\n');
      throw new Error(
        `docker compose ${command.join(' ')} failed:\n${lastLines}`,
      );
    }
  }

  private async requireCommand(
    command: string[],
    message: string,
  ): Promise<void> {
    try {
      await run('docker', command);
    } catch {
      throw new Error(message);
    }
  }

  private async findBusyPorts(): Promise<number[]> {
    const results = await Promise.all(
      PUBLISHED_PORTS.map(async (port) => ({
        port,
        busy: await isListening(port),
      })),
    );

    return results.filter((result) => result.busy).map((result) => result.port);
  }
}

function isListening(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ port, host: '127.0.0.1' });
    socket.setTimeout(1000);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
  });
}
