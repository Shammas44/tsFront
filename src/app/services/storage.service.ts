import { Inject, Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subscription, of } from 'rxjs';
import { LOCAL_STORAGE } from '../app.config';

@Injectable({
  providedIn: 'root',
})
export class StorageService
  extends Observable<Map<string, string>>
  implements OnDestroy
{
  private readonly _entireStorage$: BehaviorSubject<Map<string, string>> =
    new BehaviorSubject(this._allStorage());
  private _storageSubscription!: Subscription;

  constructor(@Inject(LOCAL_STORAGE) private _localStorage: Storage) {
    //#region
    super((subscriber) => {
      this._storageSubscription = this._entireStorage$.subscribe(subscriber);
    });
    //#endregion
  }

  ngOnDestroy() {
    //#region
    this._entireStorage$.complete();
    this._storageSubscription?.unsubscribe();
    //#endregion
  }

  addToStorage(itName: string, itValue: string): Observable<string | null> {
    //#region
    if (itName && itValue) this._localStorage.setItem(itName, itValue);
    const data = this._allStorage();
    this._entireStorage$.next(data);
    const string: string | undefined = JSON.stringify(data.get(itName));
    return of(string || null);
    //#endregion
  }

  removeFromStorage(itName: string) {
    //#region
    itName && this._localStorage.removeItem(itName);
    this._entireStorage$.next(this._allStorage());
    //#endregion
  }

  get<T = unknown>(key: string): T | null {
    //#region
    const data = this._localStorage.getItem(key);
    return data ? JSON.parse(data) : null;
    //#endregion
  }

  private _allStorage(): Map<string, string> {
    //#region
    const values = new Map();
    const keys = Object.keys(this._localStorage || []);
    let i = keys.length;
    while (i--) {
      values.set(keys[i], this._localStorage.getItem(keys[i]));
    }
    return values;
    //#endregion
  }
}
