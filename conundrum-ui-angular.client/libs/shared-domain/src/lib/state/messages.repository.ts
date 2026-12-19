import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { select, setProps } from '@ngneat/elf';
import {
  addEntities,
  deleteEntities,
  getActiveId,
  getAllEntities,
  getEntity,
  selectActiveEntity,
  selectAllEntities,
  setActiveId,
  setEntities,
  updateEntities,
} from '@ngneat/elf-entities';
import { PersistedCipher } from '../models/cipher-setting';
import { Message, MessageStep, isLocked } from '../models/message';
import { CiphersRepository } from './ciphers.repository';
import { workspaceStore } from './workspace.store';

/** How many tab colours there are. */
export const TAB_COLORS = 6;
const MAX_TAPE = 20_000;
const MAX_HISTORY = 2_000;

/** A message's saved setting has moved on. Without `latest`, it was deleted. */
export interface StaleNotice {
  readonly name: string;
  readonly latest?: PersistedCipher;
}

/** A message that was closed, and where its tab was. */
export interface ClosedMessage {
  readonly message: Message;
  readonly index: number;
}

/**
 * The messages open in this browser tab. It knows nothing about ciphers: start states come from the caller, and
 * answers to keys from the Messages page's queue.
 */
@Injectable({ providedIn: 'root' })
export class MessagesRepository {
  private readonly ciphers = inject(CiphersRepository);

  readonly messages = toSignal(workspaceStore.pipe(selectAllEntities()), { requireSync: true });
  readonly active = toSignal(workspaceStore.pipe(selectActiveEntity()));
  readonly lastSettingId = toSignal(workspaceStore.pipe(select((state) => state.lastSettingId)), { requireSync: true });

  /** The messages whose saved setting was edited or deleted since they took their copy, by message id. */
  readonly stale = computed<ReadonlyMap<string, StaleNotice>>(() => {
    const stale = new Map<string, StaleNotice>();
    if (this.ciphers.status().value !== 'success') {
      return stale; // a setting that hasn't loaded isn't a deleted one
    }
    for (const { id, source, keptRevision } of this.messages()) {
      const latest = this.ciphers.ciphers().find((s) => s.id === source.settingId);
      if (!latest) {
        stale.set(id, { name: source.name });
      } else if (revisionOf(latest) > revisionOf(source) && revisionOf(latest) !== keptRevision) {
        stale.set(id, { name: latest.name, latest });
      }
    }
    return stale;
  });

  /** Opens a new message on a saved setting, and makes it the active one. */
  open(setting: PersistedCipher, startState: unknown): string {
    const used = workspaceStore.query(getAllEntities()).map((m) => m.color);
    const colors = Array.from({ length: TAB_COLORS }, (_, i) => i);
    const message: Message = {
      id: crypto.randomUUID(),
      title: uniqueTitle(setting.name),
      color: colors.find((color) => !used.includes(color)) ?? used.length % TAB_COLORS,
      source: sourceOf(setting),
      key: setting,
      startState,
      state: startState,
      tape: { input: '', output: '', marks: [] },
      history: [],
      pending: '',
      epoch: 0,
    };
    workspaceStore.update(addEntities(message), setActiveId(message.id), setProps({ lastSettingId: setting.id }));
    return message.id;
  }

  setActive(id: string): void {
    workspaceStore.update(setActiveId(id));
  }

  /** @returns What {@link restore} needs to undo it. */
  close(id: string): ClosedMessage | null {
    return removeMessage(id);
  }

  /** Puts a closed message back where it was. */
  restore({ message, index }: ClosedMessage): void {
    const messages = [...workspaceStore.query(getAllEntities())];
    messages.splice(index, 0, message);
    workspaceStore.update(setEntities(messages), setActiveId(message.id));
  }

  rename(id: string, title: string): void {
    const name = title.trim();
    if (name) {
      change(id, () => ({ title: name }));
    }
  }

  /** Sets where the machine starts. Refused while the message has letters. */
  setStart(id: string, startState: unknown): void {
    change(id, (m) => (isLocked(m) ? {} : moved(m, startState, { startState, lastStep: undefined })));
  }

  /** Keeps something of the plug-in's with the message. */
  setProcedure(id: string, procedure: unknown): void {
    change(id, () => ({ procedure }));
  }

  /** Types letters. They wait in `pending` until {@link answer} has what became of them. */
  type(id: string, letters: string): void {
    change(id, (m) => ({ pending: m.pending + letters }));
  }

  /** Takes in the answers to the first pending letters. Ignored if the machine was moved after they were sent. */
  answer(id: string, epoch: number, steps: readonly MessageStep[]): void {
    const lastStep = steps.at(-1);
    if (!lastStep) {
      return;
    }
    change(id, (m) =>
      m.epoch !== epoch
        ? {}
        : {
            state: lastStep.state,
            lastStep,
            pending: m.pending.slice(steps.length),
            tape: written(m.tape, steps),
            history: [...m.history, m.state, ...steps.slice(0, -1).map((step) => step.state)].slice(-MAX_HISTORY),
          },
    );
  }

  /** Takes back the last letter, whether it has been answered or not. */
  undo(id: string): void {
    change(id, (m) => {
      if (m.pending) {
        return { pending: m.pending.slice(0, -1), epoch: m.epoch + 1 };
      }
      if (!m.history.length) {
        return {};
      }
      const { input, output, marks } = m.tape;
      return {
        ...moved(m, m.history.at(-1), { history: m.history.slice(0, -1) }),
        tape: { input: input.slice(0, -1), output: output.slice(0, -1), marks },
      };
    });
  }

  /** Turns the machine back to the start, and keeps the tape. */
  reset(id: string): void {
    change(id, (m) => ({ ...moved(m, m.startState), tape: marked(m, 'Back to the start') }));
  }

  /** Empties the message, which unlocks its start. */
  clear(id: string): void {
    change(id, (m) => ({ ...moved(m, m.startState), tape: { input: '', output: '', marks: [] } }));
  }

  /** Takes over the latest version of the message's setting, from that setting's own start. */
  rekey(id: string, setting: PersistedCipher, startState: unknown): void {
    change(id, (m) => ({
      ...moved(m, startState, { startState, procedure: undefined }),
      key: setting,
      source: sourceOf(setting),
      tape: m.tape.input ? marked(m, `Re-keyed to revision ${revisionOf(setting)}`) : m.tape,
    }));
  }

  /** Stays with the message's own copy until the setting changes again. */
  keepKey(id: string): void {
    const latest = this.stale().get(id)?.latest;
    if (latest) {
      change(id, () => ({ keptRevision: revisionOf(latest) }));
    }
  }
}

/** `title`, with a number if another message has it already. */
export function uniqueTitle(title: string): string {
  const taken = new Set(workspaceStore.query(getAllEntities()).map((m) => m.title));
  let unique = title;
  for (let n = 2; taken.has(unique); n++) {
    unique = `${title} #${n}`;
  }
  return unique;
}

/** Takes a message out of the workspace. If it was the active one, its neighbour takes over. */
export function removeMessage(id: string): ClosedMessage | null {
  const index = workspaceStore.query(getAllEntities()).findIndex((m) => m.id === id);
  if (index < 0) {
    return null;
  }
  const message = workspaceStore.query(getAllEntities())[index];
  const wasActive = workspaceStore.query(getActiveId) === id;
  workspaceStore.update(deleteEntities(id));
  if (wasActive) {
    const left = workspaceStore.query(getAllEntities());
    workspaceStore.update(setActiveId((left[index] ?? left.at(-1))?.id ?? null));
  }
  return { message, index };
}

function change(id: string, changes: (message: Message) => Partial<Message>): void {
  if (workspaceStore.query(getEntity(id))) {
    workspaceStore.update(updateEntities(id, (message) => ({ ...message, ...changes(message) })));
  }
}

/** The machine in another state, for any reason but a key: what was typed or could be undone no longer applies. */
function moved(m: Message, state: unknown, changes: Partial<Message> = {}): Partial<Message> {
  return { state, history: [], pending: '', lastStep: undefined, epoch: m.epoch + 1, ...changes };
}

function marked({ tape }: Message, text: string): Message['tape'] {
  return { ...tape, marks: [...tape.marks, { at: tape.input.length, text }] };
}

/** The tape with more letters on it. When it gets too long for the browser's storage, the oldest fall off. */
function written(tape: Message['tape'], steps: readonly MessageStep[]): Message['tape'] {
  const input = tape.input + steps.map((step) => step.input).join('');
  const output = tape.output + steps.map((step) => step.output).join('');
  if (input.length <= MAX_TAPE) {
    return { input, output, marks: tape.marks };
  }
  const cut = input.length - MAX_TAPE + MAX_TAPE / 4; // some to spare, so that it doesn't happen at every letter
  const marks = tape.marks.filter(({ at }) => at > cut).map(({ at, text }) => ({ at: at - cut, text }));
  return {
    input: input.slice(cut),
    output: output.slice(cut),
    marks: [{ at: 0, text: 'The oldest letters were removed' }, ...marks],
  };
}

function sourceOf(setting: PersistedCipher): Message['source'] {
  return { settingId: setting.id, name: setting.name, revision: setting.revision };
}

function revisionOf({ revision }: { revision?: number }): number {
  return revision ?? 0;
}
