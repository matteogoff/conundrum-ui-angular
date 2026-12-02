/** Request/response DTOs for the encrypt/decrypt endpoints. */

export interface EncodeRequest {
  input: string;
  /** Optional stored cipher setting to encode with; the server falls back to a preset. */
  cipherSettingId?: string;
}

export interface EncodeResponse {
  input: string;
  output: string;
  /** Final rotor positions keyed by `"{index}:{rotor name}"`. */
  positions: Record<string, string>;
}
