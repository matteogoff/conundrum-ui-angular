import { Message } from '@conundrum/shared-domain';

/** A stretch of the tape between two marks. */
export interface TapeSegment {
  /** What it says above the stretch. */
  readonly mark?: string;
  readonly input: string;
  readonly output: string;
}

/** Cuts the tape up at its marks. */
export function segments({ input, output, marks }: Message['tape']): TapeSegment[] {
  const starts: { at: number; text?: string }[] = marks[0]?.at === 0 ? marks : [{ at: 0 }, ...marks];
  return starts.map(({ at, text }, i) => {
    const end = starts[i + 1]?.at;
    return { mark: text, input: input.slice(at, end), output: output.slice(at, end) };
  });
}

/**
 * Writes letters in groups of five, as messages were sent. Text that has anything else in it, such as a setting's
 * bypass characters, stays as it is: in that text a space means something.
 */
export function inGroups(text: string): string {
  return /^[A-Z]*$/.test(text) ? (text.match(/.{1,5}/g) ?? []).join(' ') : text;
}
