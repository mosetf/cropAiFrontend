export type EstimateSubmissionState =
  | { phase: 'idle' | 'submitting' }
  | EstimateFailure;

type EstimateFailure = { phase: 'retry' | 'error'; message: string; mayAlreadyBeSaved?: boolean };

type SubmitOptions<Input, Result> = {
  send: (input: Input) => Promise<Result>;
  onState: (state: EstimateSubmissionState) => void;
  onSuccess: (result: Result) => void;
};

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? value as Record<string, unknown> : {};
}

export function estimateFailure(error: unknown): EstimateFailure {
  const { response } = record(error);
  const { status, data } = record(response);
  if (!response || status === 408 || status === 502 || status === 504) {
    return {
      phase: 'retry',
      message: 'We didn’t get a response. Your estimate may already be saved. Check your recent estimates before trying again.',
      mayAlreadyBeSaved: true,
    };
  }
  if (status === 429 || status === 503) {
    return { phase: 'retry', message: 'The service is temporarily unavailable. Your inputs are still here. Wait a moment, then try again.' };
  }
  if (status === 400) {
    const problems = Object.entries(record(data)).flatMap(([field, messages]) =>
      Array.isArray(messages) && typeof messages[0] === 'string' ? [`${field}: ${messages[0]}`] : [],
    );
    return { phase: 'error', message: problems.join(', ') || 'Check your inputs and submit again.' };
  }
  return { phase: 'error', message: 'We couldn’t create the estimate. Your inputs are still here.' };
}

export function createEstimateSubmission<Input, Result>({ send, onState, onSuccess }: SubmitOptions<Input, Result>) {
  // Lock immediately, before React can render a disabled submit button.
  let locked = false;
  return async (input: Input) => {
    if (locked) return;
    locked = true;
    onState({ phase: 'submitting' });

    let result: Result;
    try {
      result = await send(input);
    } catch (error) {
      locked = false; // A retry only occurs when the user submits again.
      onState(estimateFailure(error));
      return;
    }
    // Keep the lock until the page unmounts after successful navigation.
    onSuccess(result);
  };
}
