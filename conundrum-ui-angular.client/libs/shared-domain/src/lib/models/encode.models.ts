/** Request/response DTOs for the encrypt/decrypt endpoints. */

export interface EncodeRequest {
  input: string;
  /** Optional cipher setting to encode with; server falls back to a preset. */
  cipherSettingId?: string;
}

export interface EncodeResponse {
  input: string;
  output: string;
  /** Final rotor positions keyed by rotor name. */
  positions: Record<string, string>;
}
