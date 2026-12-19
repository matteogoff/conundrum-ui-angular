import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { EncodeRequest, EncodeResponse } from '../models/encode.models';
import { CipherSettingBase, PersistedCipher } from '../models/cipher-setting';

/**
 * Client for the parts of the Conundrum .NET API that are the same for every cipher
 * type. What differs per type goes through `CipherGateway` in @conundrum/cipher-kit.
 *
 * Base path is relative ("/api"); the dev-server proxy and the production
 * wwwroot host both serve the API from the same origin.
 */
@Injectable({ providedIn: 'root' })
export class CipherApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api';

  // --- Encrypt / Decrypt (the endpoint takes Enigma settings only; encode == decode) ---

  encode(request: EncodeRequest): Observable<EncodeResponse> {
    return this.http.post<EncodeResponse>(`${this.base}/encrypt`, request);
  }

  // --- Cipher settings (the "Ciphers" document collection) ---

  listSettings(): Observable<PersistedCipher[]> {
    return this.http.get<PersistedCipher[]>(`${this.base}/ciphersettings`);
  }

  getSetting(id: string): Observable<PersistedCipher> {
    return this.http.get<PersistedCipher>(
      `${this.base}/ciphersettings/${encodeURIComponent(id)}`,
    );
  }

  createSetting(setting: CipherSettingBase): Observable<PersistedCipher> {
    return this.http.post<PersistedCipher>(`${this.base}/ciphersettings`, setting);
  }

  updateSetting(setting: PersistedCipher): Observable<PersistedCipher> {
    return this.http.put<PersistedCipher>(
      `${this.base}/ciphersettings/${encodeURIComponent(setting.id)}`,
      setting,
    );
  }

  deleteSetting(id: string): Observable<void> {
    return this.http.delete<void>(
      `${this.base}/ciphersettings/${encodeURIComponent(id)}`,
    );
  }
}
