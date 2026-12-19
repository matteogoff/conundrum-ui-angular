import { federationConfig } from '../../federation.shared.mjs';

export default federationConfig('settingsConfig', { './Routes': './apps/settings-config/src/app/remote-entry/entry.routes.ts' });
