import { inject } from '@angular/core';
import { Router, CanActivate } from '@angular/router';
import { map, filter, catchError } from 'rxjs/operators';
import { AuthService } from './services/auth.service';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class AuthGuard implements CanActivate {
  api = inject(AuthService);
  router = inject(Router);

  canActivate(): Observable<boolean> {
    return this.api.isAuthenticated$().pipe(
      filter((isAuthenticated) => isAuthenticated != undefined),
      map((isAuthenticated) => {
        if (isAuthenticated) return true;
        else {
          this.router.navigateByUrl('/login');
          return false;
        }
      }),
      catchError(() => this.router.navigateByUrl('/login')),
    );
  }
}
