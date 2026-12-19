import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, shareReplay, throwError } from 'rxjs';

/**
 * The seam between the UI and whatever runs the ciphers. Bodies pass through untyped: the type's plug-in builds the
 * request and reads the response.
 */
export abstract class CipherGateway {
  /** A type's reference data. Loaded once, then shared. */
  abstract catalog(type: string): Observable<unknown>;
  /** Presses a batch of keys. */
  abstract keys(type: string, body: unknown): Observable<unknown>;
}

/** Runs the ciphers on the server. */
@Injectable()
export class HttpCipherGateway extends CipherGateway {
  private readonly http = inject(HttpClient);
  private readonly catalogs = new Map<string, Observable<unknown>>();

  override catalog(type: string): Observable<unknown> {
    let catalog = this.catalogs.get(type);
    if (!catalog) {
      catalog = this.http.get<unknown>(`${this.base(type)}/catalog`).pipe(
        catchError((error: unknown) => {
          this.catalogs.delete(type); // so the next caller tries again
          return throwError(() => error);
        }),
        shareReplay(1),
      );
      this.catalogs.set(type, catalog);
    }
    return catalog;
  }

  override keys(type: string, body: unknown): Observable<unknown> {
    return this.http.post<unknown>(`${this.base(type)}/keys`, body);
  }

  private base(type: string): string {
    return `/api/v2/ciphers/${encodeURIComponent(type)}`;
  }
}
