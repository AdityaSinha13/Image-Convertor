import { Known, messageOf } from '../core/errors';
import type { Reply, Request } from './protocol';

export interface Answer {
  r: unknown;
  move?: Transferable[];
}

type Handler = (args: never, report: (part: number) => void) => Answer | Promise<Answer>;

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<Request>) => void) | null;
  postMessage(message: Reply, transfer?: Transferable[]): void;
};

/** Answers requests one at a time, in the order they arrive. */
export function serve(jobs: Record<string, Handler>, hooks: { before?(): void; after?(): void; failed?(): void } = {}) {
  let chain: Promise<void> = Promise.resolve();
  scope.onmessage = ({ data: { id, job, args } }) => {
    chain = chain.then(async () => {
      hooks.before?.();
      try {
        const { r, move } = await jobs[job](args as never, (p) => scope.postMessage({ id, p }));
        scope.postMessage({ id, r }, move ?? []);
      } catch (e) {
        hooks.failed?.();
        scope.postMessage({ id, error: messageOf(e), known: e instanceof Known });
      }
      hooks.after?.();
    });
  };
}
