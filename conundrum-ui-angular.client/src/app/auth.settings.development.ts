/**
 * Entra ID sign-in settings for development builds (`npm start`, served at
 * https://localhost:50700). Swapped in for auth.settings.ts by the
 * `fileReplacements` in project.json. The ids are the "Conundrum (dev, local)"
 * registrations from infra/stacks/local (`tf.ps1 -Environment dev -Stack local
 * -Command output`); they aren't secret. The local server's AzureAd:ClientId
 * (appsettings.Development.json) must be the same API registration.
 */
export const authSettings = {
  /** The local SPA app registration's Application (client) ID. */
  clientId: 'b43fe08c-7b21-4386-9ec3-eb3b3d20d32e',
  /** `common` = work, school and personal Microsoft accounts. */
  authority: 'https://login.microsoftonline.com/common',
  /** The scope the local API registration exposes. */
  apiScope: 'api://3aab2f75-6fcf-4b71-a251-89a45e134885/Settings.ReadWrite',
};
