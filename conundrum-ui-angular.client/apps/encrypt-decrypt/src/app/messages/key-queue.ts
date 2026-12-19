import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { CipherRunner } from '@conundrum/cipher-kit';
import { Message, MessagesRepository, describeApiError } from '@conundrum/shared-domain';
import { Subscription } from 'rxjs';

/**
 * Sends the letters that messages are waiting on, and hands the answers back. Each message has one request under way
 * at most, because every answer is where the next one starts; different messages don't wait for each other. It follows
 * the messages themselves, so letters that were still pending when the page was reloaded go out as well.
 */
@Injectable({ providedIn: 'root' })
export class KeyQueue {
  private readonly runner = inject(CipherRunner);
  private readonly messages = inject(MessagesRepository);

  private readonly sending = new Map<string, { epoch: number; request: Subscription }>();
  /** The last failure per message, with the letters it was about. */
  private readonly failures = signal<ReadonlyMap<string, { attempt: string; reason: string }>>(new Map());

  constructor() {
    effect(() => {
      const messages = this.messages.messages();
      untracked(() => this.follow(messages));
    });
  }

  /** Why the message's pending letters weren't answered, or `null`. Typing or undoing a letter tries again. */
  failure(message: Message): string | null {
    const failure = this.failures().get(message.id);
    return failure?.attempt === attemptOf(message) ? failure.reason : null;
  }

  retry({ id }: Message): void {
    this.failures.update((failures) => new Map([...failures].filter(([failed]) => failed !== id)));
    this.follow(this.messages.messages());
  }

  private follow(messages: readonly Message[]): void {
    for (const [id, { epoch, request }] of this.sending) {
      if (messages.find((m) => m.id === id)?.epoch !== epoch) {
        request.unsubscribe(); // the message was closed, or its machine was moved
        this.sending.delete(id);
      }
    }
    for (const message of messages) {
      if (message.pending && !this.sending.has(message.id) && !this.failure(message)) {
        this.send(message);
      }
    }
  }

  private send({ id, key, state, epoch, pending }: Message): void {
    const request = new Subscription();
    this.sending.set(id, { epoch, request });
    request.add(
      this.runner.press(key, state, pending).subscribe({
        next: (steps) => {
          this.sending.delete(id);
          this.messages.answer(id, epoch, steps);
        },
        error: (err) => {
          this.sending.delete(id);
          const message = this.messages.messages().find((m) => m.id === id);
          if (message) {
            const failure = { attempt: attemptOf(message), reason: describeApiError(err, "The server didn't answer.") };
            this.failures.update((failures) => new Map(failures).set(id, failure));
          }
        },
      }),
    );
  }
}

/** What a failure was about: these letters, from this state. */
function attemptOf({ epoch, pending }: Message): string {
  return `${epoch}:${pending}`;
}
