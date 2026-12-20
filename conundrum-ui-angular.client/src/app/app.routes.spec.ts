import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Route, Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MsalGuard } from '@azure/msal-angular';
import { provideCipherKit } from '@conundrum/cipher-kit';
import { appRoutes } from './app.routes';

@Component({ template: 'Messages page' })
class MessagesPageComponent {}

@Component({ template: 'Settings page' })
class SettingsPageComponent {}

const UNAVAILABLE = 'This feature is currently unavailable. Please try again later.';

describe('appRoutes', () => {
  /** What each remote exposes as `./Routes`. A remote that isn't here can't be loaded. */
  let remotes: Record<string, Route[]>;
  let loaded: string[];
  let logged: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    remotes = {
      encryptDecrypt: [{ path: '', component: MessagesPageComponent }],
      settingsConfig: [{ path: '', component: SettingsPageComponent }],
    };
    loaded = [];
    logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const loadRemoteModule = async (remote: string, exposed: string) => {
      loaded.push(`${remote} ${exposed}`);
      if (!remotes[remote]) {
        throw new Error(`${remote} is down`);
      }
      return { remoteRoutes: remotes[remote] };
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter(appRoutes),
        provideCipherKit({ loadRemoteModule }),
        { provide: MsalGuard, useValue: { canActivate: () => true } },
      ],
    });
  });

  afterEach(() => logged.mockRestore());

  const text = (harness: RouterTestingHarness) => harness.routeNativeElement?.textContent?.trim();

  it('opens a page from the routes its remote exposes, loading only that remote', async () => {
    const harness = await RouterTestingHarness.create('/settings-config');

    expect(text(harness)).toBe('Settings page');
    expect(loaded).toEqual(['settingsConfig ./Routes']);
    expect(logged).not.toHaveBeenCalled();
  });

  it('sends the home page and unknown paths to Messages', async () => {
    const harness = await RouterTestingHarness.create('/');
    expect(TestBed.inject(Router).url).toBe('/encrypt-decrypt');
    expect(text(harness)).toBe('Messages page');

    await harness.navigateByUrl('/no-such-page');
    expect(TestBed.inject(Router).url).toBe('/encrypt-decrypt');
  });

  it('says the feature is unavailable when its remote cannot be loaded, at any path under it', async () => {
    delete remotes['settingsConfig'];

    const harness = await RouterTestingHarness.create('/settings-config');
    expect(text(harness)).toBe(UNAVAILABLE);

    await harness.navigateByUrl('/settings-config/some/saved/link');
    expect(text(harness)).toBe(UNAVAILABLE);
    expect(logged).toHaveBeenCalledWith(`Failed to load remote 'settingsConfig'`, expect.any(Error));
  });

  it('keeps the other page working while one remote is down', async () => {
    delete remotes['settingsConfig'];

    const harness = await RouterTestingHarness.create('/settings-config');
    expect(text(harness)).toBe(UNAVAILABLE);

    await harness.navigateByUrl('/encrypt-decrypt');
    expect(text(harness)).toBe('Messages page');
  });
});
