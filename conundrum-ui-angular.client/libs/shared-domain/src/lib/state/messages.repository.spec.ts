import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PersistedCipher } from '../models/cipher-setting';
import { Message, MessageStep, isLocked } from '../models/message';
import { CiphersRepository, ciphersStore } from './ciphers.repository';
import { MessagesRepository } from './messages.repository';
import { workspaceStore } from './workspace.store';

const setting: PersistedCipher = { id: 's1', type: 'One', name: 'Shark', date: '2026-12-19', revision: 4 };

/** A machine that counts: typing "AB" from 0 ends at 2. The output is the input in lower case. */
const steps = (from: number, letters: string): MessageStep[] =>
  [...letters].map((input, i) => ({ input, output: input.toLowerCase(), state: from + i + 1 }));

describe('MessagesRepository', () => {
  let messages: MessagesRepository;

  beforeEach(() => {
    workspaceStore.reset();
    ciphersStore.reset();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    messages = TestBed.inject(MessagesRepository);
  });

  const get = (id: string) => messages.messages().find((m) => m.id === id) as Message;
  /** Types letters and has them answered. */
  const press = (id: string, letters: string) => {
    messages.type(id, letters);
    messages.answer(id, get(id).epoch, steps(get(id).state as number, letters));
  };

  it('opens a message with its own copy of the setting, and makes it active', () => {
    const id = messages.open(setting, 0);

    expect(messages.active()).toMatchObject({ id, title: 'Shark', key: setting, source: { settingId: 's1', revision: 4 }, state: 0 });
    expect(messages.lastSettingId()).toBe('s1');
    expect(isLocked(get(id))).toBe(false);
  });

  it('tells messages on the same setting apart, and never mixes them up', () => {
    const first = messages.open(setting, 0);
    const second = messages.open(setting, 0);

    press(first, 'AB');

    expect(messages.messages().map((m) => m.title)).toEqual(['Shark', 'Shark #2']);
    expect(new Set(messages.messages().map((m) => m.color)).size).toBe(2);
    expect(get(first)).toMatchObject({ state: 2, tape: { input: 'AB', output: 'ab' } });
    expect(get(second)).toMatchObject({ state: 0, tape: { input: '' } });
  });

  it('locks the start from the first letter until every letter is gone', () => {
    const id = messages.open(setting, 0);
    messages.setStart(id, 5);
    expect(get(id)).toMatchObject({ startState: 5, state: 5 });

    messages.type(id, 'A');
    messages.setStart(id, 9);
    expect(get(id).startState).toBe(5); // not even while the letter waits for its answer

    messages.answer(id, get(id).epoch, steps(5, 'A'));
    messages.setStart(id, 9);
    expect(get(id)).toMatchObject({ startState: 5, state: 6 });

    messages.undo(id);
    messages.setStart(id, 9);
    expect(get(id)).toMatchObject({ startState: 9, state: 9 });

    press(id, 'ABC');
    messages.clear(id);
    expect(get(id)).toMatchObject({ startState: 9, state: 9, tape: { input: '', output: '' }, history: [] });
    expect(isLocked(get(id))).toBe(false);
  });

  it('takes answers to part of what was typed', () => {
    const id = messages.open(setting, 0);
    messages.type(id, 'AB');
    const { epoch } = get(id);
    messages.type(id, 'C');

    messages.answer(id, epoch, steps(0, 'AB'));

    expect(get(id)).toMatchObject({ state: 2, pending: 'C', tape: { input: 'AB' }, lastStep: { input: 'B' } });
  });

  it('undoes the letters one by one, the unanswered ones first', () => {
    const id = messages.open(setting, 0);
    press(id, 'AB');
    messages.type(id, 'CD');

    const left = [1, 2, 3, 4, 5].map(() => {
      messages.undo(id);
      const { tape, pending, state } = get(id);
      return [tape.input, pending, state];
    });

    expect(left).toEqual([['AB', 'C', 2], ['AB', '', 2], ['A', '', 1], ['', '', 0], ['', '', 0]]);
  });

  it.each([
    ['undo', (id: string) => messages.undo(id)],
    ['reset', (id: string) => messages.reset(id)],
    ['clear', (id: string) => messages.clear(id)],
    ['re-key', (id: string) => messages.rekey(id, setting, 7)],
  ])('ignores an answer that was on its way during %s', (_, action) => {
    const id = messages.open(setting, 0);
    press(id, 'A');
    messages.type(id, 'B');
    const { epoch } = get(id);
    action(id);
    const before = get(id);

    messages.answer(id, epoch, steps(1, 'B'));

    expect(get(id)).toEqual(before);
  });

  it('goes back to the start without losing the tape', () => {
    const id = messages.open(setting, 3);
    press(id, 'AB');

    messages.reset(id);

    expect(get(id)).toMatchObject({ state: 3, history: [], tape: { input: 'AB', marks: [{ at: 2, text: 'Back to the start' }] } });
    expect(isLocked(get(id))).toBe(true);
  });

  it('drops the oldest letters of a very long tape, and says so', () => {
    const id = messages.open(setting, 0);
    press(id, 'A'.repeat(10_000));
    messages.reset(id);
    press(id, 'B'.repeat(10_001));

    const { tape, history } = get(id);
    expect(tape.input).toHaveLength(15_000);
    expect(tape.output).toHaveLength(15_000);
    expect(tape.marks.map(({ at, text }) => [at, text])).toEqual([
      [0, 'The oldest letters were removed'],
      [4_999, 'Back to the start'],
    ]);
    expect(tape.input.indexOf('B')).toBe(4_999);
    expect(history).toHaveLength(2_000);
  });

  it('moves on to the neighbour of a closed tab, and puts the tab back', () => {
    const [a, b, c] = [1, 2, 3].map(() => messages.open(setting, 0));
    messages.setActive(b);

    const closed = messages.close(b);
    expect(messages.active()?.id).toBe(c);
    messages.close(c);
    expect(messages.active()?.id).toBe(a);

    if (closed) {
      messages.restore(closed);
    }
    expect(messages.messages().map((m) => m.id)).toEqual([a, b]);
    expect(messages.active()?.id).toBe(b);
  });

  it('keeps the title when the new one is empty', () => {
    const id = messages.open(setting, 0);
    messages.rename(id, '  Daily  ');
    messages.rename(id, '  ');
    expect(get(id).title).toBe('Daily');
  });

  describe('when the saved setting changes', () => {
    const edited = { ...setting, name: 'Shark II', revision: 5 };
    let http: HttpTestingController;
    let id: string;

    beforeEach(() => {
      http = TestBed.inject(HttpTestingController);
      id = messages.open(setting, 0);
    });

    const load = (settings: PersistedCipher[]) => {
      TestBed.inject(CiphersRepository).load(true).subscribe();
      http.expectOne('/api/ciphersettings').flush(settings);
    };

    it('says nothing until the settings have loaded, or while they are the same', () => {
      expect(messages.stale().size).toBe(0);
      load([setting]);
      expect(messages.stale().size).toBe(0);
    });

    it('offers the new version, and takes it over from its own start', () => {
      press(id, 'AB');
      load([edited]);
      expect(messages.stale().get(id)).toEqual({ name: 'Shark II', latest: edited });

      messages.rekey(id, edited, 7);

      expect(get(id)).toMatchObject({ key: edited, startState: 7, state: 7, tape: { input: 'AB', marks: [{ at: 2, text: 'Re-keyed to revision 5' }] } });
      expect(messages.stale().size).toBe(0);
    });

    it('stays quiet about a version that was turned down, until the next one', () => {
      load([edited]);
      messages.keepKey(id);
      expect(messages.stale().size).toBe(0);
      expect(get(id).key).toBe(setting);

      load([{ ...edited, revision: 6 }]);
      expect(messages.stale().has(id)).toBe(true);
    });

    it('says when it was deleted', () => {
      load([]);
      expect(messages.stale().get(id)).toEqual({ name: 'Shark' });
    });
  });
});
