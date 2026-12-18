/**
 * Entra ID sign-in settings for a deployed build. None of these are secret. Each
 * environment has its own registrations (infra/stacks/2-identity): the Docker
 * build swaps the placeholders for them (SPA_CLIENT_ID / API_CLIENT_ID build
 * args). Development builds use auth.settings.development.ts instead (the
 * `fileReplacements` in project.json). The SPA registration lists a `/redirect`
 * URI per origin.
 */
export const authSettings = {
  /** The Conundrum SPA app registration's Application (client) ID. */
  clientId: 'REPLACE-WITH-SPA-CLIENT-ID',
  /** `common` = work, school and personal Microsoft accounts. */
  authority: 'https://login.microsoftonline.com/common',
  /** The scope the Conundrum API registration exposes (`api://<api-client-id>/Settings.ReadWrite`). */
  apiScope: 'api://REPLACE-WITH-API-CLIENT-ID/Settings.ReadWrite',
};
