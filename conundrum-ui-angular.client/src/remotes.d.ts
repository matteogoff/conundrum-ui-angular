// Type declarations for federated remotes loaded at runtime.
// The runtime modules are resolved by Module Federation; these stubs satisfy
// the TypeScript compiler for the host's dynamic `import('<remote>/Routes')`.
declare module 'encryptDecrypt/Routes' {
  export const remoteRoutes: import('@angular/router').Route[];
}

declare module 'settingsConfig/Routes' {
  export const remoteRoutes: import('@angular/router').Route[];
}
