import { CompareEngine, type CompareRequest, type CompareResponse } from './compare.ts';

type WorkerContext = Pick<Window, 'addEventListener'> & {
  postMessage: (response: CompareResponse) => void;
};

const scope = self as unknown as WorkerContext;
const engine = new CompareEngine();

scope.addEventListener('message', (event) => {
  const request = (event as MessageEvent<CompareRequest>).data;
  void engine.process(request).then(
    (outcome) => scope.postMessage({ id: request.id, ok: true, outcome }),
    (error: unknown) =>
      scope.postMessage({
        id: request.id,
        ok: false,
        message: error instanceof Error ? error.message : 'Comparison could not complete.',
      }),
  );
});
