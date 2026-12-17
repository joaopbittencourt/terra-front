import { Component, DestroyRef, HostListener, OnInit, ViewChild, inject } from '@angular/core';
import { AuthenticationService } from './services/authentication.service';
import { NavigationEnd, RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { BreakpointObserver } from '@angular/cdk/layout';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule, MatSidenav } from '@angular/material/sidenav';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { HttpClientModule } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { ProfileDialogComponent } from './shared/profile-dialog/profile-dialog';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatSidenavModule,
    MatListModule,
    MatMenuModule,
    HttpClientModule,
    MatCardModule,
    CommonModule
  ],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class AppComponent implements OnInit {
  title = 'Terra';
  isMobile = false;
  @ViewChild('sidenav') sidenav!: MatSidenav;
  private auth = inject(AuthenticationService);
  private router = inject(Router);
  private dialog = inject(MatDialog);
  private breakpointObserver = inject(BreakpointObserver);
  private destroyRef = inject(DestroyRef);
  private lastTrailTime = 0;
  private readonly trailParticles = new Set<HTMLElement>();

  ngOnInit(): void {
    this.auth.syncUserAfterLogin();
    this.breakpointObserver
      .observe('(max-width: 959.98px)')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ matches }) => {
        this.isMobile = matches;
        if (!matches) this.sidenav?.close();
      });

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        if (this.isMobile) this.sidenav?.close();
      });
  }

  isLoggedIn(): boolean {
    return this.auth.isLoggedIn();
  }
  
  hasRoles(roles: string[]): boolean {
    return this.auth.hasRoles(roles);
  }

  toggleSidenav(): void {
    this.sidenav.toggle();
  }

  @HostListener('document:pointermove', ['$event'])
  createRocketTrail(event: PointerEvent): void {
    if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const now = performance.now();
    const distance = Math.hypot(event.movementX, event.movementY);
    if (distance < 1 || now - this.lastTrailTime < 28) return;
    this.lastTrailTime = now;

    if (this.trailParticles.size >= 20) {
      const oldestParticle = this.trailParticles.values().next().value;
      if (oldestParticle) {
        oldestParticle.remove();
        this.trailParticles.delete(oldestParticle);
      }
    }

    const offset = Math.min(12, distance * 0.3);
    const particle = document.createElement('span');
    particle.className = 'rocket-flame-trail';
    particle.setAttribute('aria-hidden', 'true');
    particle.style.left = `${event.clientX - (event.movementX / distance) * offset}px`;
    particle.style.top = `${event.clientY - (event.movementY / distance) * offset}px`;
    particle.style.setProperty(
      '--trail-angle',
      `${(Math.atan2(event.movementY, event.movementX) * 180) / Math.PI + 270}deg`
    );

    this.trailParticles.add(particle);
    document.body.appendChild(particle);
    window.setTimeout(() => {
      particle.remove();
      this.trailParticles.delete(particle);
    }, 420);
  }
  
  logout(): void {
    this.auth.logout();
    // Após logout, garante que volte para a home pública
    setTimeout(() => this.router.navigate(['/']), 200);
  }

  getUserName(): string {
    return this.auth.name || this.auth.userName || '';
  }

  openProfile(): void {
    this.dialog.open(ProfileDialogComponent, {
      width: '400px',
      maxWidth: 'calc(100vw - 32px)',
      data: { name: this.auth.name || this.auth.userName, email: this.auth.email }
    }).afterClosed().subscribe(result => {
      if (result === 'logout') this.logout();
    });
  }
}
