import {
  BrowserCacheLocation,
  IPublicClientApplication,
  InteractionType,
  PublicClientApplication,
} from '@azure/msal-browser';
import { MsalGuardConfiguration, MsalInterceptorConfiguration } from '@azure/msal-angular';
import { REDIRECT_PATH } from './redirect-path';

/**
 * Entra ID sign-in settings. None of these are secret. Each deployed environment
 * has its own registrations (infra/stacks/2-identity): the Docker build swaps the
 * placeholders for them (SPA_CLIENT_ID / API_CLIENT_ID build args). The SPA
 * registration lists a `/redirect` URI per origin.
 */
export const authSettings = {
  /** The Conundrum SPA app registration's Application (client) ID. */
  clientId: 'REPLACE-WITH-SPA-CLIENT-ID',
  /** `common` = work, school and personal Microsoft accounts. */
  authority: 'https://login.microsoftonline.com/common',
  /** The scope the Conundrum API registration exposes (`api://<api-client-id>/Settings.ReadWrite`). */
  apiScope: 'api://REPLACE-WITH-API-CLIENT-ID/Settings.ReadWrite',
};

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
