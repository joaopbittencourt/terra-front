import { inject, Injectable, Injector } from '@angular/core';
import Keycloak from 'keycloak-js';
import { NotificationService } from './notification/notification';
import { UserService } from '../shared/services/user.service';
//import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AuthenticationService {
    private readonly keycloakService = inject(Keycloak);
    private readonly notificationsService = inject(NotificationService);
    private readonly injector = inject(Injector);
    private userSyncStarted = false;
  constructor() {}

  redirectToLoginPage(): Promise<void> {
    
    return this.keycloakService.login();
  }

  get userName(): string {
    return this.keycloakService.tokenParsed?.['preferred_username'] || ''    ;
  }

  get name(): string {
    return this.keycloakService.tokenParsed?.['name'] || ''    ;
  }

  get email(): string {
    return this.keycloakService.tokenParsed?.['email'] || '';
  }

  isLoggedIn(): boolean {
    return this.keycloakService.authenticated || false; 
  }

  syncUserAfterLogin(): void {
    if (this.userSyncStarted || !this.isLoggedIn()) return;

    const claims = this.keycloakService.tokenParsed;
    const sub = claims?.['sub'];
    const email = claims?.['email'];
    if (typeof sub !== 'string' || typeof email !== 'string' || !email.trim()) {
      this.notificationsService.showError('Não foi possível obter o ID e o e-mail do usuário no Keycloak.');
      return;
    }

    this.userSyncStarted = true;
    this.injector.get(UserService).syncWithKeycloak({
      sub,
      email,
      name: typeof claims!['name'] === 'string' ? claims!['name'] : undefined
    }).subscribe({
      error: error => console.error('Error synchronizing the logged-in user:', error)
    });
  }

  hasRoles(roles: string[]): boolean {
    const userRoles = this.keycloakService.tokenParsed?.['realm_access']?.['roles'] || [];
    return roles.some(role => userRoles.includes(role));
  }

  logout(): void {
    this.keycloakService.logout();
  }
}