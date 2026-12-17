import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { Schedule } from '../data/schedule.interface';
import { getApiUrl } from '../config/api.config';
import { NotificationService } from '../../services/notification/notification';
import { AuthenticationService } from '../../services/authentication.service';
import { ScheduleDTO } from '../data/schedule-dto.interface';
import { ScheduleReallocationDTO } from '../data/schedule-reallocationDTO.interface';

@Injectable({
  providedIn: 'root'
})
export class ScheduleService {
  private notification = inject(NotificationService);
  private readonly authenticationService = inject(AuthenticationService);
  private apiUrl = getApiUrl('schedules'); // Parameterized remote API URL
  private apiUrlActive = getApiUrl('schedulesActive');
  private apiUrlActiveByTerapist = getApiUrl('schedulesActiveByTerapist'); // Parameterized remote API URL for active schedules by therapist
  private apiUrlCreate = getApiUrl('scheduleCreate'); // Parameterized remote API URL for create/update

  private schedulesCache$ = new BehaviorSubject<Schedule[]>([]);
  schedules$ = this.schedulesCache$.asObservable();

  private schedulesDTOCache$ = new BehaviorSubject<ScheduleDTO[]>([]);
  schedulesDTO$ = this.schedulesDTOCache$.asObservable();


  private schedulesActiveCache$ = new BehaviorSubject<Schedule[]>([]);
  schedulesActive$ = this.schedulesActiveCache$.asObservable();

  private schedulesActiveByTerapistCache$ = new BehaviorSubject<Schedule[]>([]);
  schedulesActiveByTerapist$ = this.schedulesActiveByTerapistCache$.asObservable();


  private schedulesSuspendedByContractCache$ = new BehaviorSubject<Schedule[]>([]);
  schedulesSuspendedByContract$ = this.schedulesSuspendedByContractCache$.asObservable();

  private loadingSubject = new BehaviorSubject<boolean>(false);
  loading$ = this.loadingSubject.asObservable();

  private errorSubject = new BehaviorSubject<string | null>(null);
  error$ = this.errorSubject.asObservable();

  constructor(private http: HttpClient) {
    //this.loadAllSchedules();
    this.loadSchedulesForCurrentUser();
  }

  private loadSchedulesForCurrentUser(silent = false): void {
    if (this.authenticationService.hasRoles(['ROLE_TERAPIST'])) {
      this.loadActiveSchedulesByTerapist(silent);
      return;
    }

    this.loadActiveSchedules(silent);
  }

  /**
   * Load all schedules from API
   */
  private loadAllSchedules(): void {
    this.loadingSubject.next(true);
    this.http.get<Schedule[]>(this.apiUrl)
      .pipe(
        tap(data => {
          this.updateSchedulesCacheIfChanged(data);
          this.errorSubject.next(null);
          this.loadingSubject.next(false);
        }),
        catchError(error => {
          this.notification.showError('Erro ao buscar agendamentos: ' + (error?.message || error));
          console.error('Error loading schedules:', error);
          this.errorSubject.next('Error loading schedules from API');
          this.loadingSubject.next(false);
          return of([]);
        })
      )
      .subscribe();
  }

  private loadActiveSchedules(silent = false): void {
    if (!silent) {
      this.loadingSubject.next(true);
    }
    this.http.get<Schedule[]>(this.apiUrlActive)
      .pipe(
        tap(data => {
          this.updateSchedulesCacheIfChanged(data);
          this.errorSubject.next(null);
          if (!silent) {
            this.loadingSubject.next(false);
          }
        }),
        catchError(error => {
          console.error('Error loading schedules:', error);
          if (!silent) {
            this.notification.showError('Erro ao buscar agendamentos: ' + (error?.message || error));
          }
          this.errorSubject.next('Error loading schedules from API');
          if (!silent) {
            this.loadingSubject.next(false);
          }
          return of([]);
        })
      )
      .subscribe();
  }

  private loadActiveSchedulesByTerapist(silent = false): void {
    if (!silent) {
      this.loadingSubject.next(true);
    }
    this.http.get<Schedule[]>(this.apiUrlActiveByTerapist)
      .pipe(
        tap(data => {
          this.updateSchedulesCacheIfChanged(data);
          this.updateTherapistSchedulesCacheIfChanged(data);
          this.errorSubject.next(null);
          if (!silent) {
            this.loadingSubject.next(false);
          }
        }),
        catchError(error => {
          console.error('Error loading schedules:', error);
          if (!silent) {
            this.notification.showError('Erro ao buscar agendamentos: ' + (error?.message || error));
          }
          this.errorSubject.next('Error loading schedules from API');
          if (!silent) {
            this.loadingSubject.next(false);
          }
          return of([]);
        })
      )
      .subscribe();
  }

  public getAllActiveSchedulesByTerapist(therapistId: string): Observable<Schedule[]> {
    return this.http.get<Schedule[]>(`${this.apiUrlActiveByTerapist}/${therapistId}`)
  }

  public loadSuspendedSchedulesByContract(contractId: string):  Observable<any> {
    this.loadingSubject.next(true);
    return this.http.get<Schedule[]>(`${this.apiUrl}/contract/${contractId}/suspended`)
      .pipe(
        tap(data => {
          this.schedulesSuspendedByContractCache$.next(data);
          this.errorSubject.next(null);
          this.loadingSubject.next(false);
        }),
        catchError(error => {
          console.error('Error loading schedules:', error);
          this.notification.showError('Erro ao buscar agendamentos: ' + (error?.message || error));
          this.errorSubject.next('Error loading schedules from API');
          this.loadingSubject.next(false);
          return of([]);
        })
      )
  }

  getActiveSchedulesByTerapist(): Observable<Schedule[]> {
    this.loadActiveSchedulesByTerapist();
    return this.schedulesActiveByTerapist$;
  }

  getAllByContract(contractId: string): Observable<any> {
    this.loadingSubject.next(true);
    return this.http.get<Schedule[]>(`${this.apiUrl}/contract/${contractId}`)
      .pipe(
        tap(data => {
          this.updateSchedulesCacheIfChanged(data);
          this.errorSubject.next(null);
          this.loadingSubject.next(false);
        }),
        catchError(error => {
          console.error('Error loading schedules:', error);
          this.notification.showError('Erro ao buscar agendamentos: ' + (error?.message || error));
          this.errorSubject.next('Error loading schedules from API');
          this.loadingSubject.next(false);
          return of([]);
        })
      );
  }

  getAllByContractPeerTherapist(contractId: string): Observable<any> {
    this.loadingSubject.next(true);
    return this.http.get<ScheduleDTO[]>(`${this.apiUrl}/contract/${contractId}/peer-therapist`)
      .pipe(
        tap(data => {
          this.schedulesDTOCache$.next(data);
          this.errorSubject.next(null);
          this.loadingSubject.next(false);
        }),
        catchError(error => {
          console.error('Error loading schedules:', error);
          this.notification.showError('Erro ao buscar agendamentos por terapeuta: ' + (error?.message || error));
          this.errorSubject.next('Error loading schedules from API');
          this.loadingSubject.next(false);
          return of([]);
        })
      );
  }

  cancelScheduleSupensed(scheduleId: string): Observable<Schedule> {
    this.loadingSubject.next(true);
    return this.http.delete<Schedule>(`${this.apiUrl}/cancel/${scheduleId}`)
      .pipe(
        tap(() => {
          this.removeScheduleFromCaches(scheduleId);
          this.errorSubject.next(null);
          this.loadingSubject.next(false);
        }),
        catchError(error => {
          console.error('Error canceling schedule:', error);
          this.notification.showError('Erro ao cancelar agendamento: ' + (error?.message || error));
          this.errorSubject.next(`Error canceling schedule: ${error.message}`);
          this.loadingSubject.next(false);
          return throwError(() => error);
        })
      );
  } 

  reallocationSchedule(scheduleReallocationDTO: ScheduleReallocationDTO): Observable<Schedule> {
    this.loadingSubject.next(true);
    return this.http.post<Schedule>(`${this.apiUrl}/reallocate`, scheduleReallocationDTO)
      .pipe(
        tap(updatedSchedule => {
          const scheduleId = String(scheduleReallocationDTO.scheduleId);
          this.upsertScheduleInCaches(
            updatedSchedule.id ? updatedSchedule : { ...updatedSchedule, id: scheduleId }
          );
          this.removeScheduleFromSuspendedCache(scheduleId);
          this.errorSubject.next(null);
          this.loadingSubject.next(false);
        }),
        catchError(error => {
          console.error('Error reallocating schedule:', error);
          this.notification.showError('Erro ao realocar agendamento: ' + (error?.message || error));
          this.errorSubject.next(`Error reallocating schedule: ${error.message}`);
          this.loadingSubject.next(false);
          return throwError(() => error);
        })
      );
  } 

  /**
   * Get all schedules
   */
  getAll(): Observable<Schedule[]> {
    return this.schedulesCache$.asObservable();
  }

  /**
   * Get all schedules
   */
  getActiveSchedules(): Observable<Schedule[]> {
    return this.schedulesActiveCache$.asObservable();
  }

  /**
   * Get schedule by ID
   */
  getById(id: string): Observable<Schedule | undefined> {
    return this.http.get<Schedule>(`${this.apiUrl}/${id}`)
      .pipe(
        catchError(error => {
          console.error(`Error fetching schedule ${id}:`, error);
          this.notification.showError('Erro ao buscar agendamento: ' + (error?.message || error)); 
          this.errorSubject.next(`Error fetching schedule: ${error.message}`);
          return throwError(() => error);
        })
      );
  }

  /**
   * Get schedules by date range
   */
  getByDateRange(startDate: Date | string, endDate: Date | string): Observable<Schedule[]> {
    const schedules = this.schedulesCache$.value;
    const start = new Date(startDate);
    const end = new Date(endDate);

    const filtered = schedules.filter(schedule => {
      const scheduleDate = new Date(schedule.date);
      return scheduleDate >= start && scheduleDate <= end;
    });

    return of(filtered);
  }

  /**
   * Create new schedule
   */
  create(schedule: Schedule): Observable<Schedule> {
    this.loadingSubject.next(true);
    return this.http.post<Schedule>(this.apiUrlCreate, schedule)
      .pipe(
        tap(newSchedule => {
          this.upsertScheduleInCaches(newSchedule);
          this.errorSubject.next(null);
          this.loadingSubject.next(false);
        }),
        catchError(error => {
          console.error('Error creating schedule:', error);
          this.notification.showError('Erro ao criar agendamento: ' + (error?.message || error));
          this.errorSubject.next(`Error creating schedule: ${error.message}`);
          this.loadingSubject.next(false);
          return throwError(() => error);
        })
      );
  }

  setRegisterAppointment( contractId: string, payload: any): Observable<unknown> {
    return this.http.post(`${this.apiUrlCreate}/${contractId}`, payload).pipe(
      tap(() => this.refresh()),
      catchError(err => {
        console.error('Error registering appointment', err);
        this.notification.showError('Erro ao registrar consulta: ' + (err?.message || err));
        return throwError(() => err);
      })
     );
  }

  /**
   * Register a session (prontuário) for a schedule
   * Payload expected by backend: { sscheduleId, description }
   */
  registerSession(sscheduleId: string, description: string, date?: string): Observable<unknown> {
    const payload: any = { sscheduleId, description };
    if (date) {
      payload.date = date;
    }
    const url = getApiUrl('registerSession');
    this.loadingSubject.next(true);
    return this.http.post(url, payload).pipe(
      tap(() => {
        this.refresh();
        this.errorSubject.next(null);
        this.loadingSubject.next(false);
      }),
      catchError(err => {
        this.notification.showError('Erro ao registrar sessão: ' + (err?.message || err));
        console.error('Error registering session:', err);
        this.errorSubject.next('Error registering session');
        this.loadingSubject.next(false);
        return throwError(() => err);
      })
    );
  }

  /**
   * Update schedule
   */
  update(id: string, schedule: Partial<Schedule>): Observable<Schedule> {
    this.loadingSubject.next(true);
    return this.http.put<Schedule>(`${this.apiUrlCreate}/${id}`, schedule)
      .pipe(
        tap(updatedSchedule => {
          this.upsertScheduleInCaches(
            updatedSchedule.id ? updatedSchedule : { ...updatedSchedule, id }
          );
          this.errorSubject.next(null);
          this.loadingSubject.next(false);
        }),
        catchError(error => {
          this.notification.showError('Erro ao atualizar agendamento: ' + (error?.message || error));
          console.error(`Error updating schedule ${id}:`, error);
          this.errorSubject.next(`Error updating schedule: ${error.message}`);
          this.loadingSubject.next(false);
          return throwError(() => error);
        })
      );
  }

  /**
   * Delete schedule
   */
  delete(id: string): Observable<void> {
    this.loadingSubject.next(true);
    return this.http.delete<void>(`${this.apiUrl}/${id}`)
      .pipe(
        tap(() => {
          this.removeScheduleFromCaches(id);
          this.errorSubject.next(null);
          this.loadingSubject.next(false);
        }),
        catchError(error => {
          this.notification.showError('Erro ao deletar agendamento: ' + (error?.message || error));
          console.error(`Error deleting schedule ${id}:`, error);
          this.errorSubject.next(`Error deleting schedule: ${error.message}`);
          this.loadingSubject.next(false);
          return throwError(() => error);
        })
      );
  }

  /**
   * Refresh schedules from API
   */
  refresh(): void {
    this.loadSchedulesForCurrentUser();
  }

  refreshSilently(): void {
    this.loadSchedulesForCurrentUser(true);
  }

  private upsertScheduleInCaches(schedule: Schedule): void {
    this.upsertSchedule(this.schedulesCache$, schedule);
    this.upsertSchedule(this.schedulesActiveCache$, schedule);
    this.upsertSchedule(this.schedulesActiveByTerapistCache$, schedule);
  }

  private upsertSchedule(
    cache: BehaviorSubject<Schedule[]>,
    schedule: Schedule
  ): void {
    if (!schedule.id) {
      cache.next([...cache.value, schedule]);
      return;
    }

    const schedules = [...cache.value];
    const index = schedules.findIndex(item => String(item.id) === String(schedule.id));

    if (index > -1) {
      schedules[index] = { ...schedules[index], ...schedule };
    } else {
      schedules.push(schedule);
    }

    cache.next(schedules);
  }

  private removeScheduleFromCaches(scheduleId: string): void {
    this.removeSchedule(this.schedulesCache$, scheduleId);
    this.removeSchedule(this.schedulesActiveCache$, scheduleId);
    this.removeSchedule(this.schedulesActiveByTerapistCache$, scheduleId);
    this.removeScheduleFromSuspendedCache(scheduleId);
  }

  private removeSchedule(
    cache: BehaviorSubject<Schedule[]>,
    scheduleId: string
  ): void {
    cache.next(
      cache.value.filter(schedule => String(schedule.id) !== String(scheduleId))
    );
  }

  private removeScheduleFromSuspendedCache(scheduleId: string): void {
    this.removeSchedule(this.schedulesSuspendedByContractCache$, scheduleId);
  }

  private updateSchedulesCacheIfChanged(schedules: Schedule[]): void {
    if (this.scheduleSignature(this.schedulesCache$.value) !== this.scheduleSignature(schedules)) {
      this.schedulesCache$.next(schedules);
      this.schedulesActiveCache$.next(schedules.filter(schedule => schedule.scheduleStatusEnum === 'ACTIVE'));
    }
  }

  private updateTherapistSchedulesCacheIfChanged(schedules: Schedule[]): void {
    if (
      this.scheduleSignature(this.schedulesActiveByTerapistCache$.value) !==
      this.scheduleSignature(schedules)
    ) {
      this.schedulesActiveByTerapistCache$.next(schedules);
    }
  }

  private scheduleSignature(schedules: Schedule[]): string {
    return JSON.stringify(
      [...schedules].sort((first, second) =>
        String(first.id ?? '').localeCompare(String(second.id ?? ''))
      )
    );
  }
}
