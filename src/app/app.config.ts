import { APP_INITIALIZER, InjectionToken } from '@angular/core';
import { HTTP_INTERCEPTORS, provideHttpClient } from '@angular/common/http';
import { AuthInterceptor } from './auth.interceptor';
import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import { provideAnimations } from '@angular/platform-browser/animations';
import Preset from './orif.preset';
import localeFr from '@angular/common/locales/fr';
import { registerLocaleData } from '@angular/common';
import { ApiService } from './services/api.service';
import { routes } from './app.routes';
import { MessageService } from 'primeng/api';

registerLocaleData(localeFr);

export function initAppFactory(api: ApiService): () => Promise<boolean> {
  return () => api.ready;
}

export const LOCAL_STORAGE = new InjectionToken<Storage>('Local Storage');

export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(),
    { provide: LOCAL_STORAGE, useValue: window.localStorage },
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideAnimations(),
    MessageService,
    providePrimeNG({
      theme: {
        preset: Preset,
      },
    }),
    {
      provide: APP_INITIALIZER,
      useFactory: initAppFactory,
      deps: [ApiService],
      multi: true,
    },
    // {
    //   provide: APP_INITIALIZER,
    //   useFactory: initMonitoringFactory,
    //   deps: [MonitoringService],
    //   multi: true,
    // },
    {
      provide: HTTP_INTERCEPTORS,
      useClass: AuthInterceptor,
      multi: true,
    },
  ],
};
