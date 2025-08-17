import { Routes } from '@angular/router';
// import { AuthGuard } from './auth.guard';
import { HomePageComponent } from './pages/home-page/home-page.component';
// import { LoginPageComponent } from './pages/login-page/login-page.component';
import { ErrorPageComponent } from './pages/error-page/error-page.component';

export const routes: Routes = [
  { path: '', redirectTo: 'app', pathMatch: 'full' },
  // { path: 'login', component: LoginPageComponent },
  {
    path: 'app',
    component: HomePageComponent,
    // canActivate: [AuthGuard],
  },
  {
    path: 'error',
    pathMatch: 'full',
    component: ErrorPageComponent,
    data: { type: 404 as number },
  },
  {
    path: '**',
    pathMatch: 'full',
    component: ErrorPageComponent,
    data: { type: 404 },
  },
];
