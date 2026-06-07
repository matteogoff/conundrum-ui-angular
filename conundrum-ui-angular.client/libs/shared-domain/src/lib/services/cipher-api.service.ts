import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { EncodeRequest, EncodeResponse } from '../models/encode.models';
import { EnigmaMachineSetting } from '../models/enigma.models';
import {
  ActiveAssignmentQuery,
  CipherAssignment,
} from '../models/cipher-assignment';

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

  // --- Cipher settings (the reusable "Ciphers" collection) ---

  listSettings(ownerUserId?: string): Observable<EnigmaMachineSetting[]> {
    const url = ownerUserId
      ? `${this.base}/ciphersettings?ownerUserId=${encodeURIComponent(ownerUserId)}`
      : `${this.base}/ciphersettings`;
    return this.http.get<EnigmaMachineSetting[]>(url);
  }

  getSetting(id: string): Observable<EnigmaMachineSetting> {
    return this.http.get<EnigmaMachineSetting>(
      `${this.base}/ciphersettings/${id}`,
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
    setting: EnigmaMachineSetting,
  ): Observable<EnigmaMachineSetting> {
    return this.http.put<EnigmaMachineSetting>(
      `${this.base}/ciphersettings/${setting.id}`,
      setting,
    );
  }

  deleteSetting(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/ciphersettings/${id}`);
  }

  // --- Assignments (recipient + time-range) ---

  createAssignment(
    assignment: CipherAssignment,
  ): Observable<CipherAssignment> {
    return this.http.post<CipherAssignment>(
      `${this.base}/assignments`,
      assignment,
    );
  }

  activeAssignments(
    query: ActiveAssignmentQuery,
  ): Observable<CipherAssignment[]> {
    const params = new URLSearchParams({
      recipientUserId: query.recipientUserId,
    });
    if (query.at) {
      params.set('at', query.at);
    }
    return this.http.get<CipherAssignment[]>(
      `${this.base}/assignments?${params.toString()}`,
    );
  }
}
