import { AuthGuardData, createAuthGuard } from 'keycloak-angular';
import { ActivatedRouteSnapshot, CanActivateFn, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { inject } from '@angular/core';
import { AuthenticationService } from '../services/authentication.service';

/** Papéis que dão acesso à aplicação (e ao /dashboard). */
export const APP_ROLES = ['ROLE_ADMINASSISTANT', 'ROLE_RECEPTIONIST', 'ROLE_TERAPIST', 'ROLE_ADMIN'];

/**
 * Guard de rota baseado nos papéis (realm roles) do Keycloak.
 *
 * Importante: este guard apenas controla a navegação na interface. A autorização
 * real precisa ser validada pelo backend em cada endpoint.
 */
const isAccessAllowed = async (
  route: ActivatedRouteSnapshot,
  _: RouterStateSnapshot,
  authData: AuthGuardData
): Promise<boolean | UrlTree> => {
  const authenticationService = inject(AuthenticationService);
  const router = inject(Router);
  const { authenticated, grantedRoles } = authData;

  if (!authenticated) {
    await authenticationService.redirectToLoginPage();
    return false;
  }

  const userRoles = grantedRoles?.realmRoles ?? [];
  const requiredRoles: string[] = route.data?.['roles'] ?? [];

  // Rota sem papéis declarados: nega por padrão (fail closed).
  if (requiredRoles.length > 0 && requiredRoles.some(role => userRoles.includes(role))) {
    return true;
  }

  // Evita loop de redirecionamento: só manda para o dashboard quem tem acesso a ele.
  const canOpenDashboard = APP_ROLES.some(role => userRoles.includes(role));
  return canOpenDashboard
    ? router.parseUrl('/dashboard?error=accessDenied')
    : router.parseUrl('/acesso-negado');
};

export const canActivateAuthRole = createAuthGuard<CanActivateFn>(isAccessAllowed);
