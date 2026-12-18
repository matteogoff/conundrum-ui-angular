import { InteractionType } from '@azure/msal-browser';
import { MsalGuard } from '@azure/msal-angular';
import { appRoutes } from './app.routes';
import { msalGuardConfigFactory, msalInterceptorConfigFactory } from './auth.config';
import { authSettings } from './auth.settings';

describe('auth config', () => {
  it('attaches the API scope to every /api call, matching strictly', () => {
    const config = msalInterceptorConfigFactory();

    expect([...config.protectedResourceMap]).toEqual([['/api/*', [authSettings.apiScope]]]);
    expect(config.strictMatching).toBe(true);
    expect(config.interactionType).toBe(InteractionType.Redirect);
  });

  it('signs in by redirect, asking for the API scope up front', () => {
    const config = msalGuardConfigFactory();

    expect(config.interactionType).toBe(InteractionType.Redirect);
    expect(config.authRequest).toEqual({ scopes: [authSettings.apiScope] });
  });

  it('accepts work, school and personal Microsoft accounts', () => {
    expect(authSettings.authority).toBe('https://login.microsoftonline.com/common');
  });

  it('guards every feature route', () => {
    const features = appRoutes.filter((route) => route.loadChildren);

    expect(features.map((route) => route.path)).toEqual(['encrypt-decrypt', 'settings-config']);
    expect(features.every((route) => route.canActivate?.includes(MsalGuard))).toBe(true);
  });
});
