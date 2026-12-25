/** An error whose message is written for the person using the app. */
export class Known extends Error {
  override name = 'Known';
}

/** Work that the person cancelled. */
export class Stopped extends Error {
  override name = 'Stopped';
  constructor(message = 'stopped') {
    super(message);
  }
}

export const TOO_BIG =
  'This image has more pixels than this browser can handle safely. Try a computer, or a smaller copy.';

/** Turns any error into a sentence that is fit to show. */
export const explain = (error: unknown): string =>
  error instanceof Known ? error.message : 'Something went wrong with this image. Try again, or try a smaller copy.';

export const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
