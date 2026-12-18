import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { catchError, switchMap, tap } from 'rxjs/operators';
import { getApiUrl, getApiUrlWithFilter, getApiUrlWithPath } from '../config/api.config';
import { NotificationService } from '../../services/notification/notification';
import { User } from '../data/user.model';

export type UserPayload = Omit<User, 'id' | 'lastModify'>;

export interface KeycloakUserData {
  sub: string;
  email: string;
  name?: string;
}

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private notification = inject(NotificationService);
  private apiUrl = getApiUrl('users'); // Parameterized remote API URL
  private apiUrlEmail = getApiUrlWithPath('users', 'email'); // Parameterized remote API URL
  private apiUrlId = getApiUrlWithPath('users', 'id');
  private apiUrlCreate = getApiUrl('usersCreate'); // Parameterized remote API URL



  private usersCache$ = new BehaviorSubject<User[]>([]);
  users$ = this.usersCache$.asObservable();
  
  private loadingSubject = new BehaviorSubject<boolean>(false);
  loading$ = this.loadingSubject.asObservable();
  
  private errorSubject = new BehaviorSubject<string | null>(null);
  error$ = this.errorSubject.asObservable();

  constructor(private http: HttpClient) {}

  /**
   * Load all users from API.
   * Chamado sob demanda (tela de usuários, restrita a ROLE_ADMIN) e não no
   * construtor, para não buscar a lista completa para qualquer usuário logado.
   */
  loadAllUsers(): void {
    this.loadingSubject.next(true);
    this.http.get<User[]>(this.apiUrl)
      .pipe(
        tap(data => {
          this.usersCache$.next(data);
          this.errorSubject.next(null);
          this.loadingSubject.next(false);
        }),
        catchError(error => {
          console.error('Error loading users:', error);
          this.notification.showError('Erro ao carregar usuários: ' + (error?.message || error));
          this.errorSubject.next('Error loading users from API');
          this.loadingSubject.next(false);
          return of([]);
        })
      )
      .subscribe();
  }

  /**
   * Get all users
   */
  getAll(): Observable<User[]> {
    return this.usersCache$.asObservable();
  }

  /**
   * Get user by ID
   */
  getById(id: number): Observable<User | undefined> {
    return this.http.get<User>(`${this.apiUrlId}/${id}`)
      .pipe(
        catchError(error => {
          console.error(`Error fetching user ${id}:`, error);
          this.notification.showError('Erro ao buscar usuário: ' + (error?.message || error));
          this.errorSubject.next(`Error fetching user: ${error.message}`);
          return throwError(() => error);
        })
      );
  }


  /**
   * Get user by email
   */
  getByEmail(email: string): Observable<User | undefined> {
    return this.http.get<User>(`${this.apiUrlEmail}/${encodeURIComponent(email)}`)
      .pipe(
        catchError(error => {
          console.error(`Error fetching user ${email}:`, error);
          this.notification.showError('Erro ao buscar usuário: ' + (error?.message || error));
          this.errorSubject.next(`Error fetching user: ${error.message}`);
          return throwError(() => error);
        })
      );
  }

  syncWithKeycloak(keycloakUser: KeycloakUserData): Observable<User> {
    return this.getByEmail(keycloakUser.email).pipe(
      switchMap(user => {
        if (!user?.id) {
          const error = new Error(`No application user found for ${keycloakUser.email}`);
          this.notification.showError('Não foi encontrado um usuário cadastrado para este e-mail.');
          return throwError(() => error);
        }

        return this.update(user.id, {
          keycloakId: keycloakUser.sub,
          email: keycloakUser.email,
          name: keycloakUser.name || user.name
        });
      })
    );
  }


  /**
   * Create new user
   */
  create(user: UserPayload): Observable<User> {
    this.loadingSubject.next(true);
    return this.http.post<User>(this.apiUrlCreate, user)
      .pipe(
        tap(newUser => {
          const currentUsers = this.usersCache$.value;
          const nextUsers = [...currentUsers];
          const index = nextUsers.findIndex(u => String(u.id) === String(newUser.id));

          if (index !== -1) {
            nextUsers[index] = { ...nextUsers[index], ...newUser };
          } else {
            nextUsers.push(newUser);
          }

          this.usersCache$.next(nextUsers);
          this.errorSubject.next(null);
          this.loadingSubject.next(false);
        }),
        catchError(error => {
          console.error('Error creating user:', error);
          this.notification.showError('Erro ao criar usuário: ' + (error?.message || error));
          this.errorSubject.next(`Error creating user: ${error.message}`);
          this.loadingSubject.next(false);
          return throwError(() => error);
        })
      );
  }

  /**
   * Update user
   */
  update(id: number, user: Partial<User>): Observable<User> {
    this.loadingSubject.next(true);
    return this.http.put<User>(`${this.apiUrl}/${id}`, user)
      .pipe(
        tap(updatedUser => {
          const currentUsers = this.usersCache$.value;
          const nextUsers = [...currentUsers];
          const index = nextUsers.findIndex(u => String(u.id) === String(id || updatedUser.id));

          if (index !== -1) {
            nextUsers[index] = { ...nextUsers[index], ...updatedUser };
          } else {
            nextUsers.push(updatedUser);
          }

          this.usersCache$.next(nextUsers);
          this.errorSubject.next(null);
          this.loadingSubject.next(false);
        }),
        catchError(error => {
          console.error(`Error updating user ${id}:`, error);
          this.notification.showError('Erro ao atualizar usuário: ' + (error?.message || error));
          this.errorSubject.next(`Error updating user: ${error.message}`);
          this.loadingSubject.next(false);
          return throwError(() => error);
        })
      );
  }

  /**
   * Delete user
   */
  delete(id: number): Observable<void> {
    this.loadingSubject.next(true);
    return this.http.delete<void>(`${this.apiUrl}/${id}`)
      .pipe(
        tap(() => {
          const currentUsers = this.usersCache$.value;
          this.usersCache$.next(currentUsers.filter(u => u.id !== id));
          this.errorSubject.next(null);
          this.loadingSubject.next(false);
        }),
        catchError(error => {
          console.error(`Error deleting user ${id}:`, error);
          this.notification.showError('Erro ao excluir usuário: ' + (error?.message || error));
          this.errorSubject.next(`Error deleting user: ${error.message}`);
          this.loadingSubject.next(false);
          return throwError(() => error);
        })
      );
  }

  /**
   * Get active users
   */
  getActive(): Observable<User[]> {
    return this.http.get<User[]>(getApiUrlWithFilter('users', 'status'))
      .pipe(
        catchError(error => {
          console.error('Error fetching active users:', error);
          this.notification.showError('Erro ao buscar usuários ativos: ' + (error?.message || error));
          this.errorSubject.next('Error fetching active users');
          return of([]);
        })
      );
  }


  /**
   * Refresh users cache manually
   */
  refreshUsers(): void {
    this.loadAllUsers();
  }

  /**
   * Limpar mensagem de erro
   */
  clearError(): void {
    this.errorSubject.next(null);
  }
}