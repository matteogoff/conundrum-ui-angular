import {
  BrowserCacheLocation,
  IPublicClientApplication,
  InteractionType,
  PublicClientApplication,
} from '@azure/msal-browser';
import { MsalGuardConfiguration, MsalInterceptorConfiguration } from '@azure/msal-angular';
import { authSettings } from './auth.settings';
import { REDIRECT_PATH } from './redirect-path';

export function msalInstanceFactory(): IPublicClientApplication {
  return new PublicClientApplication({
    auth: {
      clientId: authSettings.clientId,
      authority: authSettings.authority,
      redirectUri: REDIRECT_PATH,
      postLogoutRedirectUri: REDIRECT_PATH,
    },
    // localStorage keeps the sign-in across tabs, and is what Playwright's saved state captures.
    cache: { cacheLocation: BrowserCacheLocation.LocalStorage },
    system: { allowPlatformBroker: false },
  });
}

/** Every route that calls the API signs the user in first (full-page redirect). */
export function msalGuardConfigFactory(): MsalGuardConfiguration {
  return {
    interactionType: InteractionType.Redirect,
    authRequest: { scopes: [authSettings.apiScope] },
  };
}

/** Attaches an access token to every same-origin `/api/...` call. */
export function msalInterceptorConfigFactory(): MsalInterceptorConfiguration {
  return {
    interactionType: InteractionType.Redirect,
    protectedResourceMap: new Map([['/api/*', [authSettings.apiScope]]]),
    strictMatching: true,
  };
}
