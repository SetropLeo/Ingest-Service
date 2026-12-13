import { type SenderReport } from './sender.ts';
import { type TrafficPlan } from './traffic-plan.ts';
import { type SenderFacts } from './verification.ts';

/**
 * Turns what the sender heard into what the verification compares.
 *
 * @param plan - What was planned.
 * @param report - What the sender did.
 */
export function toSenderFacts(
  plan: TrafficPlan,
  report: SenderReport,
): SenderFacts {
  const idsPerEvent = [...report.idsByEventKey.values()];
  const eventsWithSeveralIds = idsPerEvent.filter((ids) => ids.size > 1).length;
  const lateEventIds = plan.lateEventKeys.flatMap((eventKey) => [
    ...(report.idsByEventKey.get(eventKey) ?? []),
  ]);

  return {
    acknowledgementsById: report.acknowledgementsById,
    unacknowledgedSends: report.unacknowledgedSends.length,
    eventsWithSeveralIds,
    lateEventIds,
  };
}
