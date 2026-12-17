import { extractEmails, type ExtractOptions, type ExtractionResult } from './extractor.ts';

interface WorkerRequest {
  id: number;
  text: string;
  options: ExtractOptions;
}

interface WorkerSuccess {
  id: number;
  ok: true;
  result: ExtractionResult;
}

interface WorkerFailure {
  id: number;
  ok: false;
  message: string;
}

type WorkerResponse = WorkerSuccess | WorkerFailure;
type WorkerContext = Pick<Window, 'addEventListener'> & {
  postMessage: (...args: [WorkerResponse]) => void;
};

const workerScope = self as unknown as WorkerContext;

workerScope.addEventListener('message', (event) => {
  const { id, text, options } = (event as MessageEvent<WorkerRequest>).data;

  try {
    workerScope.postMessage({ id, ok: true, result: extractEmails(text, options) });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Extraction failed. Please try again.';
    workerScope.postMessage({ id, ok: false, message });
  }
});
