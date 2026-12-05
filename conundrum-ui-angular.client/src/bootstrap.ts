import { bootstrapApplication } from '@angular/platform-browser';
import { REDIRECT_PATH } from './app/redirect-path';

async function bootstrap() {
  // Entra redirects back to /redirect: run only MSAL's bridge there, never the app.
  if (window.location.pathname.replace(/\/$/, '') === REDIRECT_PATH) {
    const { RedirectComponent } = await import('./app/redirect.component');
    return bootstrapApplication(RedirectComponent);
  }

  const [{ AppComponent }, { appConfig }] = await Promise.all([
    import('./app/app.component'),
    import('./app/app.config'),
  ]);
  return bootstrapApplication(AppComponent, appConfig);
}

bootstrap().catch((err) => console.error(err));
