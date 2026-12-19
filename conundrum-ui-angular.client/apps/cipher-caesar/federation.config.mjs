import { federationConfig } from '../../federation.shared.mjs';

export default federationConfig('cipherCaesar', { './Plugin': './apps/cipher-caesar/src/app/plugin.ts' });
