import { Injectable } from '@angular/core';
import { BehaviorSubject, catchError, from, map, Observable, of } from 'rxjs';
import { ApiService } from './api.service';
import { StorageService } from './storage.service';
import { Router } from '@angular/router';

type Role = 'admin' | 'user' | 'superadmin';

export type User = {
  exp: number;
  iat: number;
  role: Role;
  user: string;
};

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private userViewSubject = new BehaviorSubject<boolean>(false); // initial value
  userView$: Observable<boolean> = this.userViewSubject.asObservable();
  constructor(
    private _api: ApiService,
    private _storage: StorageService,
    private _router: Router,
  ) {}

  switchUserView(): void {
    //#region
    this.userViewSubject.next(!this.userViewSubject.value);
    //#endregion
  }

  login$(credentials: { username: string; password: string }) {
    //#region
    console.log(credentials)
    // const p = this._api.client?.login(null, credentials);
    // return from(p).pipe(
    //   map((res) => {
    //     this._api.saveToken(res.data.token);
    //     return res.data.token;
    //   }),
    // );
    //#endregion
  }

  isAuthenticated$() {
    //#region
    // return this.validateToken$().pipe(
    //   map(() => {
    //     return true;
    //   }), // If `validateToken$` succeeds, emit `true`
    //   catchError(() => of(false)), // If it fails, emit `false`
    // );
    //#endregion
  }

  getUser$(): Observable<User | undefined> {
    //#region
    return this._api
      .getToken$()
      .pipe(map((token) => (token ? this.decodeJwt(token) : undefined)));
    //#endregion
  }

  isAdmin$(): Observable<boolean> {
    //#region
    return this.getUser$().pipe(
      map((user) => {
        return user?.role == 'admin';
      }),
    );
    //#endregion
  }

  isSuperAdminAdmin$(): Observable<boolean> {
    //#region
    return this.getUser$().pipe(
      map((user) => {
        return user?.role == 'superadmin';
      }),
    );
    //#endregion
  }

  ping$() {
    //#region
    // const p = this._api?.ping();
    // return from(p);
    //#endregion
  }

  logOut() {
    //#region
    this._api.ereaseToken();
    this._router.navigateByUrl('/login');
    //#endregion
  }

  private decodeJwt(token: string): User {
    //#region
    const payloadBase64 = token.split('.')[1];
    const payloadJson = atob(payloadBase64);
    return JSON.parse(payloadJson);
    //#endregion
  }

  private validateToken$() {
    //#region
    // const p = this._api.client?.validateToken();
    // return from(p);
    //#endregion
  }
}
