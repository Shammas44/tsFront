import { Injectable } from '@angular/core';
import { Observable, ReplaySubject } from 'rxjs';
import { map } from 'rxjs/operators';
// import { environment } from '../../environments/environment';
import { StorageService } from './storage.service';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';

type Role = 'admin' | 'user';

export type JwtPayload = {
  exp: number;
  iat: number;
  role: Role;
  user: string;
};

export type Command = {
  command: string;
  args: string[];
};

export const TOKEN_NAME = 'monitoring-token';
@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private apiUrl = 'http://localhost:8000';
  ready!: Promise<boolean>;
  #token$: ReplaySubject<string | undefined>;

  constructor(
    private _storage: StorageService,
    private _router: Router,
    private http: HttpClient
  ) {
    //#region
    this.#token$ = new ReplaySubject(1);
    const token = this._storage.get<{ token: string }>(TOKEN_NAME) || undefined;
    this.#token$.next(token?.token);

    this.ready = new Promise((res) => {
      return res(true);
    });
    //#endregion
  }

  command$(command: Command) {
    //#region
    return this.http.post<string>(`${this.apiUrl}/command`, command);
    //#endregion
  }

  ping$() {
    //#region
    return this.http.get<string>(`${this.apiUrl}/ping`);
    //#endregion
  }

  getToken$(): Observable<string | undefined> {
    //#region
    return this.#token$.pipe(map((token) => token));
    //#endregion
  }

  ereaseToken() {
    //#region
    this.#token$.next(undefined);
    this._storage.removeFromStorage(TOKEN_NAME);
    //#endregion
  }

  saveToken(token: string) {
    //#region
    this._storage.addToStorage(TOKEN_NAME, JSON.stringify({ token }));
    this.#token$.next(token);
    //#endregion
  }
}
