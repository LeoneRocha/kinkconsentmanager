/// <reference lib="webworker" />

import { solvePow, type PowWorkerRequest, type PowWorkerResponse } from './pow-solver';

const activeControllers = new Map<string, AbortController>();

function postPowResponse(message: PowWorkerResponse): void {
  postMessage(message);
}

addEventListener('message', async (event: MessageEvent<PowWorkerRequest>) => {
  const request = event.data;
  if (!request) {
    return;
  }

  if (request.type === 'cancel') {
    const existing = activeControllers.get(request.requestId);
    if (existing) {
      existing.abort();
      activeControllers.delete(request.requestId);
    }
    return;
  }

  if (request.type !== 'solve') {
    return;
  }

  const previous = activeControllers.get(request.requestId);
  if (previous) {
    previous.abort();
  }

  const controller = new AbortController();
  activeControllers.set(request.requestId, controller);

  try {
    const found = await solvePow(request.salt, request.challenge, request.maxNumber, {
      signal: controller.signal,
    });

    if (controller.signal.aborted) {
      postPowResponse({
        type: 'cancelled',
        requestId: request.requestId,
      });
      return;
    }

    if (found !== null) {
      postPowResponse({
        type: 'solved',
        requestId: request.requestId,
        number: found,
      });
      return;
    }

    postPowResponse({
      type: 'not-found',
      requestId: request.requestId,
    });
  } catch (error: unknown) {
    postPowResponse({
      type: 'error',
      requestId: request.requestId,
      message: error instanceof Error ? error.message : 'Unexpected PoW worker failure.',
    });
  } finally {
    if (activeControllers.get(request.requestId) === controller) {
      activeControllers.delete(request.requestId);
    }
  }
});
