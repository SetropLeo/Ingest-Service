/** What the person running the demo can change. */
export interface DemoOptions {
  /** How long the load lasts. */
  minutes: number;
  /** Unique events sent per minute. */
  rate: number;
  patients: number;
  /** Makes two runs generate the same events at the same moments. */
  seed: number;
  /** Leaves the environment running at the end, to look at it. */
  keep: boolean;
}

const DEFAULTS = { minutes: 2, rate: 1000, patients: 200, seed: 42 };

/**
 * Reads the options from the command line, which win, and from `DEMO_*` variables.
 *
 * @param args - Arguments after the script name, e.g. `--minutes 1` or `--rate=500`.
 * @param environment - Environment variables.
 * @throws When a value is not a positive number, or an option is unknown.
 */
export function readOptions(
  args: string[],
  environment: Record<string, string | undefined>,
): DemoOptions {
  const values = parseArguments(args);
  const keep = values.has('keep');

  return {
    minutes: readNumber('minutes', values, environment, DEFAULTS.minutes),
    rate: readNumber('rate', values, environment, DEFAULTS.rate),
    patients: readNumber('patients', values, environment, DEFAULTS.patients),
    seed: readNumber('seed', values, environment, DEFAULTS.seed),
    keep,
  };
}

function parseArguments(args: string[]): Map<string, string> {
  const values = new Map<string, string>();
  const known = ['minutes', 'rate', 'patients', 'seed', 'keep'];

  for (let index = 0; index < args.length; index++) {
    const argument = args[index];
    const [flag, inlineValue] = argument.split('=');
    const name = flag.replace(/^--/, '');

    if (!flag.startsWith('--') || !known.includes(name)) {
      throw new Error(
        `Unknown option "${argument}". Options: --minutes, --rate, --patients, --seed, --keep`,
      );
    }

    const isFlag = name === 'keep';
    const value = isFlag ? '' : (inlineValue ?? args[++index]);
    values.set(name, value);
  }

  return values;
}

function readNumber(
  name: string,
  values: Map<string, string>,
  environment: Record<string, string | undefined>,
  fallback: number,
): number {
  const fromEnvironment = environment[`DEMO_${name.toUpperCase()}`];
  const text = values.get(name) ?? fromEnvironment;

  if (text === undefined) {
    return fallback;
  }

  const number = Number(text);
  const isValid = Number.isFinite(number) && number > 0;

  if (!isValid) {
    throw new Error(`--${name} must be a positive number, got "${text}"`);
  }

  return number;
}
