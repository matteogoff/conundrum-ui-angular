import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, input, output, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { CipherSettingBase } from '@conundrum/shared-domain';
import { mergeMap, of, throwError, timer } from 'rxjs';
import { CipherGateway } from '../cipher-gateway';
import { CipherMachineMessage } from '../cipher-plugin';
import { provideCipherKit } from '../provide-cipher-kit';
import { CipherConfiguratorHostComponent } from './cipher-configurator-host.component';
import { CipherMachineHostComponent } from './cipher-machine-host.component';

interface FakeSetting extends CipherSettingBase {
  secret: string;
}

@Component({
  selector: 'cipher-fake-configurator',
  template: `<button (click)="settingChange.emit({ ...setting(), secret: 'changed' })">{{ setting().secret.length }} {{ catalog() }}</button>`,
})
class FakeConfiguratorComponent {
  readonly setting = input.required<FakeSetting>();
  readonly catalog = input.required<string>();
  readonly settingChange = output<FakeSetting>();
}

@Component({
  selector: 'cipher-fake-machine',
  template: `
    <output>{{ message().state }} {{ catalog() }} {{ locked() }}{{ typing() ? '' : ' quiet' }}</output>
    <button class="key" (click)="press.emit('K')">K</button>
    <button class="start" (click)="setStart.emit('B')">B</button>
    <button class="procedure" (click)="procedureChange.emit('step 1')">1</button>
  `,
})
class FakeMachineComponent {
  readonly message = input.required<CipherMachineMessage<FakeSetting, string>>();
  readonly catalog = input.required<string>();
  readonly locked = input.required<boolean>();
  readonly typing = input.required<boolean>();
  readonly press = output<string>();
  readonly setStart = output<string>();
  readonly procedureChange = output<unknown>();
}

/** Has no procedure to go through, as most machines. */
@Component({ selector: 'cipher-plain-machine', template: `<output>plain {{ message().state }}</output>` })
class PlainMachineComponent {
  readonly message = input.required<CipherMachineMessage<FakeSetting, string>>();
  readonly catalog = input.required<string>();
  readonly locked = input.required<boolean>();
  readonly typing = input.required<boolean>();
  readonly press = output<string>();
  readonly setStart = output<string>();
}

@Component({
  imports: [CipherConfiguratorHostComponent, CipherMachineHostComponent],
  template: `
    @if (show() === 'configurator') {
      <cipher-configurator-host [setting]="setting()" (settingChange)="setting.set($event)" />
    } @else {
      <cipher-machine-host
        [message]="{ key: setting(), startState: state(), state: state() }"
        [locked]="locked()"
        [typing]="typing()"
        (press)="pressed.set($event)"
        (setStart)="state.set($event)"
        (procedureChange)="procedure.set($event)"
      />
    }
  `,
})
class PageComponent {
  readonly show = signal<'configurator' | 'machine'>('configurator');
  readonly setting = signal<CipherSettingBase>({ type: 'Fake', name: 'n', date: '2026-12-18', secret: 'abc' } as FakeSetting);
  readonly state = signal<unknown>('A');
  readonly locked = signal(false);
  readonly typing = signal(true);
  readonly procedure = signal<unknown>(undefined);
  readonly pressed = signal('');
}

describe('plug-in hosts', () => {
  const catalog = vi.fn();
  let plugin: { type: string; configurator: unknown; machine: unknown };

  beforeEach(() => {
    catalog.mockReset().mockReturnValue(of('parts'));
    plugin = { type: 'Fake', configurator: FakeConfiguratorComponent, machine: FakeMachineComponent };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideCipherKit({ loadRemoteModule: () => Promise.resolve({ plugin }) }),
        { provide: CipherGateway, useValue: { catalog } },
      ],
    });
  });

  async function open(show: 'configurator' | 'machine', types = [{ type: 'Fake', remote: 'cipherFake' }]) {
    const fixture = TestBed.createComponent(PageComponent);
    const page = fixture.componentInstance;
    page.show.set(show);
    fixture.autoDetectChanges();
    expect(text(fixture)).toContain('Loading…');
    TestBed.inject(HttpTestingController).expectOne('/api/v2/ciphers').flush(types);
    await fixture.whenStable();
    return { fixture, page };
  }

  const text = (fixture: { nativeElement: HTMLElement }) =>
    (fixture.nativeElement.querySelector('output') ?? fixture.nativeElement).textContent?.trim();

  it('renders the configurator with the setting and the catalog, and relays its changes', async () => {
    const { fixture, page } = await open('configurator');
    expect(text(fixture)).toBe('3 parts');

    fixture.nativeElement.querySelector('button').click();
    await fixture.whenStable();

    expect(page.setting()).toMatchObject({ secret: 'changed' });
    expect(text(fixture)).toBe('7 parts');
  });

  it('renders the machine view and relays keys and start changes', async () => {
    const { fixture, page } = await open('machine');
    expect(text(fixture)).toBe('A parts false');

    fixture.nativeElement.querySelector('.key').click();
    fixture.nativeElement.querySelector('.start').click();
    await fixture.whenStable();

    expect(page.pressed()).toBe('K');
    expect(text(fixture)).toBe('B parts false');
  });

  it('tells the machine view not to take typing, and relays its procedure', async () => {
    const { fixture, page } = await open('machine');
    page.typing.set(false);
    fixture.nativeElement.querySelector('.procedure').click();
    await fixture.whenStable();

    expect(text(fixture)).toBe('A parts false quiet');
    expect(page.procedure()).toBe('step 1');
  });

  it('renders a machine view without a procedure', async () => {
    plugin.machine = PlainMachineComponent;
    const { fixture } = await open('machine');
    expect(text(fixture)).toBe('plain A');
  });

  it('drops a start change while locked, even if the plug-in sends one', async () => {
    const { fixture, page } = await open('machine');
    page.locked.set(true);
    await fixture.whenStable();

    fixture.nativeElement.querySelector('.start').click();
    await fixture.whenStable();

    expect(text(fixture)).toBe('A parts true');
  });

  it('moves on to a type it cannot load without breaking the old component', async () => {
    const { fixture, page } = await open('configurator');

    // This setting has no `secret`, so the fake configurator would throw if it were handed over.
    page.setting.set({ type: 'Unknown', name: 'n', date: '2026-12-18' });
    await fixture.whenStable();

    expect(text(fixture)).toBe('Not supported in this version.');
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('offers to try again when the catalog cannot be loaded', async () => {
    // Fails later, as a request does.
    catalog.mockReturnValueOnce(timer(0).pipe(mergeMap(() => throwError(() => new Error('offline')))));
    const { fixture } = await open('configurator');
    await vi.waitFor(() => expect(text(fixture)).toContain("couldn't be loaded"));

    fixture.nativeElement.querySelector('button').click();
    await fixture.whenStable();

    expect(text(fixture)).toBe('3 parts');
  });
});
