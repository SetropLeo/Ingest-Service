import { describe, expect, it } from 'vitest';
import { readOptions } from './options.ts';
import { buildTrafficPlan } from './traffic-plan.ts';

const options = readOptions([], {});

describe('buildTrafficPlan', () => {
  it('plans 1000 unique events per minute for 2 minutes from 200 patients', () => {
    const plan = buildTrafficPlan(options);

    const patients = new Set(
      plan.sends.map((send) => JSON.parse(send.body).patientId),
    );
    expect(plan.uniqueEvents).toBe(2000);
    expect(patients.size).toBe(200);
  });

  it('repeats about 10% of the events, in the three ways', () => {
    const plan = buildTrafficPlan(options);

    const repeats = plan.sends.filter((send) =>
      send.kind.startsWith('duplicate'),
    );
    const kinds = new Set(repeats.map((send) => send.kind));
    expect(repeats.length / plan.uniqueEvents).toBeGreaterThan(0.08);
    expect(repeats.length / plan.uniqueEvents).toBeLessThan(0.2);
    expect(kinds).toEqual(
      new Set([
        'duplicate-same-moment',
        'duplicate-later',
        'duplicate-other-key-order',
      ]),
    );
  });

  it('writes a repeat in another key order and time zone, for the same event', () => {
    const plan = buildTrafficPlan(options);
    const repeat = plan.sends.find(
      (send) => send.kind === 'duplicate-other-key-order',
    )!;
    const original = plan.sends.find(
      (send) => send.kind === 'original' && send.eventKey === repeat.eventKey,
    )!;

    const repeatBody = JSON.parse(repeat.body);
    const originalBody = JSON.parse(original.body);

    expect(Object.keys(repeatBody)).toEqual(
      Object.keys(originalBody).reverse(),
    );
    expect(repeatBody.ts).toMatch(/\+03:00$/);
    expect(Date.parse(repeatBody.ts)).toBe(Date.parse(originalBody.ts));
  });

  it('sends a few events very late, long after the newer ones of their patient', () => {
    const plan = buildTrafficPlan(options);

    const late = plan.sends.filter((send) => send.kind === 'late');
    expect(late.length).toBe(plan.lateEventKeys.length);
    expect(late.length).toBeGreaterThanOrEqual(5);
  });

  it('sends the events of a patient out of the order of their ts, close together', () => {
    const plan = buildTrafficPlan(options);
    const sentByPatient = new Map<string, { ts: number; at: number }[]>();

    for (const send of plan.sends.filter((item) => item.kind === 'original')) {
      const body = JSON.parse(send.body);
      const sent = sentByPatient.get(body.patientId) ?? [];
      sent.push({ ts: Date.parse(body.ts), at: send.sendAtMilliseconds });
      sentByPatient.set(body.patientId, sent);
    }

    const firstBurst = sentByPatient.get('patient-0')!.slice(0, 5);
    const arrivedBackwards = [...sentByPatient.values()].filter((sent) =>
      sent.some((item, index) => index > 0 && item.ts < sent[index - 1].ts),
    );
    const spread =
      Math.max(...firstBurst.map((item) => item.at)) -
      Math.min(...firstBurst.map((item) => item.at));
    expect(arrivedBackwards.length).toBeGreaterThan(100);
    expect(spread).toBeLessThan(2000);
  });

  it('repeats itself for the same seed and changes with another', () => {
    const same = buildTrafficPlan(options);
    const again = buildTrafficPlan(options);
    const other = buildTrafficPlan({ ...options, seed: 7 });

    expect(again.sends).toEqual(same.sends);
    expect(other.sends).not.toEqual(same.sends);
  });
});

describe('readOptions', () => {
  it('lets the command line win over the environment', () => {
    const result = readOptions(['--minutes', '1', '--keep'], {
      DEMO_MINUTES: '5',
      DEMO_RATE: '300',
    });

    expect(result).toMatchObject({ minutes: 1, rate: 300, keep: true });
  });

  it('refuses an unknown option and a value that is not a positive number', () => {
    expect(() => readOptions(['--fast'], {})).toThrow(/Unknown option/);
    expect(() => readOptions(['--rate=0'], {})).toThrow(/positive number/);
  });
});
