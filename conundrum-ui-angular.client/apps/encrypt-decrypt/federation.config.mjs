import { federationConfig } from '../../federation.shared.mjs';

export default federationConfig('encryptDecrypt', { './Routes': './apps/encrypt-decrypt/src/app/remote-entry/entry.routes.ts' });
