/** What the external system needs to know about an event. */
interface ExternalSystemInput {
  /** Identifies the event, so the system can recognise a repeated call. */
  id: string;
  patientId: string;
  type: string;
  data: Record<string, unknown>;
  ts: Date;
}

/** What the external system answers after handling an event. */
export type ExternalSystemOutcome = {
  result: string;
};

/** Slow system that handles one event per call. Used as the injection token. */
export abstract class ExternalSystem {
  /**
   * Hands one event to the external system and waits for its answer.
   *
   * @param input - Event to handle.
   * @param signal - Cancels the call, which then rejects.
   * @returns The answer of the system.
   * @throws When the call fails or is cancelled.
   */
  abstract process(
    input: ExternalSystemInput,
    signal: AbortSignal,
  ): Promise<ExternalSystemOutcome>;
}
