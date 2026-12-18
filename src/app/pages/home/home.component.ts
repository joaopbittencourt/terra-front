import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import Keycloak from 'keycloak-js';
import { AuthenticationService } from '../../services/authentication.service';
import { APP_ROLES } from '../../guard/auth.guard';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, MatButtonModule],
  template: `
    <main class="home-container">
      <section class="home-card" aria-labelledby="home-title">
        <h1 id="home-title">Bem-vindo ao Terra</h1>
        <p>Para acessar a aplicação é necessário efetuar login.</p>
        <button mat-raised-button color="primary" type="button" (click)="login()">Entrar</button>
      </section>
    </main>
  `,
  styles: [
    `
    .home-container {
      width: 100%;
      max-width: none;
      box-sizing: border-box;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: #0a0f1a;
      color: #fff;
      background-image: radial-gradient(ellipse at center, rgba(0,0,0,0.6), rgba(0,0,0,0.8)), url('/logo-foguete.png');
      background-position: center;
      background-size: cover;
      background-repeat: no-repeat;
      background-attachment: fixed;
    }

    .home-card {
      text-align: center;
      padding: 2rem;
      background: rgba(13, 9, 28, 0.55);
      border: 1px solid rgba(147, 51, 234, 0.3);
      border-radius: 16px;
      backdrop-filter: blur(15px);
      box-shadow: 0 8px 24px rgba(0,0,0,0.6);
      max-width: 420px;
      width: 90%;
    }

    h1 { margin: 0 0 1rem 0; font-size: 1.6rem; color: #e9d5ff; }
    p { margin: 0 0 1.5rem 0; }
    button { min-width: 200px; max-width: 100%; }
    `
  ]
})
export class HomeComponent implements OnInit {
  private readonly keycloak = inject(Keycloak);
  authenticationService = inject(AuthenticationService);
  constructor(private router: Router) {}

  login(): void {
    this.authenticationService.redirectToLoginPage();
  }

  ngOnInit(): void {
  
    if (this.authenticationService.isLoggedIn()) {
      // Já está autenticado: redireciona para o dashboard só se tiver algum papel da aplicação
      const target = this.authenticationService.hasRoles(APP_ROLES) ? '/dashboard' : '/acesso-negado';
      this.router.navigate([target]);
    }
  }
}
