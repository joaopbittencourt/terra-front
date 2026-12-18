import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { provideHttpClient,withInterceptors } from '@angular/common/http';
import localePt from '@angular/common/locales/pt';
import { registerLocaleData } from '@angular/common';
import {
  AutoRefreshTokenService,
  createInterceptorCondition,
  INCLUDE_BEARER_TOKEN_INTERCEPTOR_CONFIG,
  IncludeBearerTokenCondition,
  includeBearerTokenInterceptor,
  provideKeycloak,
  UserActivityService,
} from 'keycloak-angular';
import { MAT_DATE_LOCALE } from '@angular/material/core';
import { environment } from '../environments/environment';
//import { debugBearerInterceptor } from './shared/interceptors/debug-bearer.interceptor';
//import { forceTokenInterceptor } from './shared/interceptors/force-token.interceptor';

// Envia o Bearer token SOMENTE para a API própria (URLs relativas /api/...),
// nunca para outros domínios.
const apiCondition = createInterceptorCondition<IncludeBearerTokenCondition>({
   urlPattern: /^\/api(\/.*)?$/i,
   httpMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
   bearerPrefix: 'Bearer'
});


registerLocaleData(localePt);

export const appConfig: ApplicationConfig = {
  providers: [
    // HTTP Client com Bearer Token Interceptor
    // Opção 1: includeBearerTokenInterceptor (recomendado) + debugBearerInterceptor
    provideHttpClient(withInterceptors([includeBearerTokenInterceptor])),
    
    // Opção 2 (ALTERNATIVA para debug): Descomente a linha abaixo se Opção 1 não funcionar
    // provideHttpClient(withInterceptors([forceTokenInterceptor, debugBearerInterceptor])),
    
    {
      provide: INCLUDE_BEARER_TOKEN_INTERCEPTOR_CONFIG,
      useValue: [apiCondition]
    },
    { 
      provide: MAT_DATE_LOCALE, 
      useValue: 'pt-BR' 
    },
    
    // Keycloak Configuration
    provideKeycloak({
      config: {
        realm: environment.keycloak.realm,
        url: environment.keycloak.url,
        clientId: environment.keycloak.clientId
      },
      initOptions: {
        onLoad: 'check-sso',
        pkceMethod: 'S256',
        silentCheckSsoRedirectUri: window.location.origin + '/silent-check-sso.html'
      }
    }),
    AutoRefreshTokenService,
    UserActivityService,
    
    // Zone Change Detection
    provideZoneChangeDetection({ eventCoalescing: true }),
    
    // Router
    provideRouter(routes)
    
  ]
};
