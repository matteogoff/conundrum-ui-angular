import { initFederation } from '@angular-architects/native-federation';

// The manifest maps remote names to their remoteEntry.json URLs; swap it per environment.
initFederation('federation.manifest.json', {
  hostRemoteEntry: { url: './remoteEntry.json' },
})
  .catch((err) => console.error(err))
  .then(() => import('./bootstrap'))
  .catch((err) => console.error(err));
