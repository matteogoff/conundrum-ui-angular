import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DescribedError, MessagesRepository, PersistedCipher, ciphersStore, workspaceStore } from '@conundrum/shared-domain';
import { firstValueFrom, of } from 'rxjs';
import { CipherGateway } from './cipher-gateway';
import { CipherRegistry } from './cipher-registry';
import { CipherRunner, MessageStarter } from './cipher-runner';

const setting: PersistedCipher = { id: 's1', type: 'One', name: 'Shark', date: '2026-12-19', revision: 1 };

interface KeysBody {
  at: number;
  input: string;
  direction?: string;
}

describe('running ciphers', () => {
  // A machine that counts its keys.
  const keys = vi.fn((_type: string, { at, input }: KeysBody) => of({ last: at + input.length, input }));
  const plugin = {
    type: 'One',
    startState: (_: unknown, catalog: { start: number }) => catalog.start,
    keysRequest: (_: unknown, at: number, input: string, options?: object) => ({ at, input, ...options }),
    readKeys: (response: { input: string }, from: number) =>
      [...response.input].map((input, i) => ({ input, output: input.toLowerCase(), state: from + i + 1 })),
  };

  beforeEach(() => {
    keys.mockClear();
    workspaceStore.reset();
    ciphersStore.reset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: CipherRegistry,
          useValue: { resolve: async (type: string) => (type === 'One' ? plugin : null), displayName: (type: string) => `Cipher ${type}` },
        },
        { provide: CipherGateway, useValue: { catalog: () => of({ start: 7 }), keys } },
      ],
    });
  });

  describe('CipherRunner', () => {
    it('presses keys from a state, passing the options on', async () => {
      const runner = TestBed.inject(CipherRunner);

      const steps = await firstValueFrom(runner.press(setting, 3, 'AB', { direction: 'decrypt' }));

      expect(steps).toEqual([
        { input: 'A', output: 'a', state: 4 },
        { input: 'B', output: 'b', state: 5 },
      ]);
      expect(keys).toHaveBeenCalledExactlyOnceWith('One', { at: 3, input: 'AB', direction: 'decrypt' });
    });

    it('splits a long text, and starts each part where the last one ended', async () => {
      const steps = await firstValueFrom(TestBed.inject(CipherRunner).press(setting, 0, 'A'.repeat(1001)));

      expect(steps).toHaveLength(1001);
      expect(steps[1000].state).toBe(1001);
      expect(keys.mock.calls.map(([, { at, input }]) => [at, input.length])).toEqual([[0, 500], [500, 500], [1000, 1]]);
    });

    it('fails for a type that is not supported, in words for the user', async () => {
      const pressed = firstValueFrom(TestBed.inject(CipherRunner).press({ ...setting, type: 'Two' }, 0, 'A'));
      await expect(pressed).rejects.toThrow("Cipher Two isn't supported in this version.");
      await expect(pressed).rejects.toBeInstanceOf(DescribedError);
    });

    it('fails when the answer has no step for a key', async () => {
      keys.mockReturnValueOnce(of({ last: 0, input: '' }));

      const pressed = firstValueFrom(TestBed.inject(CipherRunner).press(setting, 0, 'A'.repeat(501)));

      await expect(pressed).rejects.toThrow("The server's answer doesn't match the keys that were sent.");
      await expect(pressed).rejects.toBeInstanceOf(DescribedError);
      expect(keys).toHaveBeenCalledOnce();
    });
  });

  describe('MessageStarter', () => {
    it('opens a message where the plug-in says the machine starts, and re-keys it the same way', async () => {
      const starter = TestBed.inject(MessageStarter);
      const messages = TestBed.inject(MessagesRepository);

      const id = await starter.open(setting);
      expect(messages.active()).toMatchObject({ id, key: setting, startState: 7, state: 7 });

      const latest = { ...setting, revision: 2 };
      await starter.rekey(messages.messages()[0], latest);
      expect(messages.active()).toMatchObject({ id, key: latest, state: 7 });
    });

    it('opens nothing for a type that is not supported', async () => {
      await expect(TestBed.inject(MessageStarter).open({ ...setting, type: 'Two' })).rejects.toThrow();
      expect(TestBed.inject(MessagesRepository).messages()).toEqual([]);
    });
  });
});
