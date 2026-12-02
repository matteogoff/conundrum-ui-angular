import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { EncodeRequest, EncodeResponse } from '../models/encode.models';
import { EnigmaMachineSetting } from '../models/enigma.models';

/**
 * Single client for the Conundrum .NET API. Shared by both remotes so request
 * shapes and the API surface stay consistent.
 *
 * Base path is relative ("/api"); the dev-server proxy and the production
 * wwwroot host both serve the API from the same origin.
 */
@Injectable({ providedIn: 'root' })
export class CipherApiService {
  private readonly http = inject(HttpClient);
  private readonly base = '/api';

  // --- Encrypt / Decrypt (Enigma is reciprocal: encode == decode) ---

  encode(request: EncodeRequest): Observable<EncodeResponse> {
    return this.http.post<EncodeResponse>(`${this.base}/encrypt`, request);
  }

  // --- Cipher settings (the "Ciphers" document collection) ---

  listSettings(): Observable<EnigmaMachineSetting[]> {
    return this.http.get<EnigmaMachineSetting[]>(`${this.base}/ciphersettings`);
  }

  getSetting(id: string): Observable<EnigmaMachineSetting> {
    return this.http.get<EnigmaMachineSetting>(
      `${this.base}/ciphersettings/${encodeURIComponent(id)}`,
    );
  }

  createSetting(
    setting: EnigmaMachineSetting,
  ): Observable<EnigmaMachineSetting> {
    return this.http.post<EnigmaMachineSetting>(
      `${this.base}/ciphersettings`,
      setting,
    );
  }

  updateSetting(
    setting: EnigmaMachineSetting & { id: string },
  ): Observable<EnigmaMachineSetting> {
    return this.http.put<EnigmaMachineSetting>(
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
