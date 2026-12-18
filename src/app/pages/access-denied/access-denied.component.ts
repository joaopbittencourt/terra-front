import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { AuthenticationService } from '../../services/authentication.service';

@Component({
  selector: 'app-access-denied',
  standalone: true,
  imports: [MatButtonModule, MatIconModule],
  template: `
    <section class="access-denied" aria-labelledby="access-denied-title">
      <mat-icon class="access-denied-icon" aria-hidden="true">lock</mat-icon>
      <h1 id="access-denied-title">Acesso negado</h1>
      <p>Seu usuário não tem permissão para acessar este recurso. Procure um administrador.</p>
      <button mat-raised-button color="primary" type="button" (click)="logout()">
        <mat-icon>logout</mat-icon>
        Sair
      </button>
    </section>
  `,
  styles: [
    `
    .access-denied {
      max-width: 480px;
      margin: 4rem auto;
      padding: 2rem;
      text-align: center;
      color: #e2e2ff;
      background: rgba(24, 19, 42, 0.45);
      border: 1px solid rgba(147, 51, 234, 0.3);
      border-radius: 16px;
      box-shadow: 0 10px 40px rgba(147, 51, 234, 0.15);
      backdrop-filter: blur(15px);
    }
    .access-denied-icon {
      width: 48px;
      height: 48px;
      font-size: 48px;
      color: #d8b3ff;
    }
    h1 { margin: 0.5rem 0 1rem; color: #e9d5ff; font-size: 1.75rem; }
    p { margin: 0 0 1.5rem; line-height: 1.5; }
    @media (max-width: 600px) {
      .access-denied { margin: 2rem 1rem; padding: 1.5rem; }
    }
    `
  ]
})
export class AccessDeniedComponent {
  private readonly auth = inject(AuthenticationService);

  logout(): void {
    this.auth.logout();
  }
}
