/**
 * Where Entra sends the browser back to after sign-in and sign-out. It serves
 * MSAL's redirect bridge (see bootstrap.ts), which hands the response to the page
 * that started sign-in. Kept apart from auth.config.ts so the bridge page doesn't
 * load the rest of MSAL. The SPA registration lists this path for every origin.
 */
export const REDIRECT_PATH = '/redirect';
