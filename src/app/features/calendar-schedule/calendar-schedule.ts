import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatMenuModule } from '@angular/material/menu';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { BehaviorSubject, Observable, Subscription, combineLatest, interval } from 'rxjs';
import { map, startWith } from 'rxjs/operators';
import { CalendarFormDialogComponent } from './calendar-form-dialog/calendar-form-dialog';
import { Schedule } from '../../shared/data/schedule.interface';
import { ScheduleService } from '../../shared/services/schedule.service';
import { TherapistService } from '../../shared/services/therapist.service';
import { PatientService } from '../../shared/services/patient.service';
import { TherapyService } from '../../shared/services/therapy.service';
import { NotificationService } from '../../services/notification/notification';
import { ScheduleReallocationDialogComponent } from '../patient/pages/schedule-reallocation-form/schedule-reallocation-form';

import { SessionIdEnum } from '../../shared/data/session-id.enum';
import { ScheduleStatusEnum } from '../../shared/enum/scheduleStatusEnum';
import { Therapist } from '../../shared/data/therapist.interface';
import { PatientModel } from '../../shared/data/patient.model';
import { Therapy } from '../../shared/data/therapy.interface';

interface ScheduleFilter {
  therapist: string;
  patient: string;
  therapy: string;
  scheduleStatusEnum: string;
}

@Component({
  selector: 'app-calendar-schedule',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCardModule,
    MatMenuModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './calendar-schedule.html',
  styleUrl: './calendar-schedule.css'
})
export class CalendarScheduleComponent implements OnInit, OnDestroy {
  private readonly scheduleService = inject(ScheduleService);
  private readonly therapistService = inject(TherapistService);
  private readonly patientService = inject(PatientService);
  private readonly therapyService = inject(TherapyService);
  private readonly dialog = inject(MatDialog);
  private readonly fb = inject(FormBuilder);
  private readonly notification = inject(NotificationService);

  viewMode$ = new BehaviorSubject<'day' | 'week' | 'month'>('day');
  selectedDate$ = new BehaviorSubject<Date>(new Date());

  schedules$: Observable<Schedule[]>;
  filteredSchedules$: Observable<Schedule[]>;
  therapists$: Observable<Therapist[]>;
  patients$: Observable<PatientModel[]>;
  therapies$: Observable<Therapy[]>;

  loading$: Observable<boolean>;
  error$: Observable<string | null>;

  filterForm: FormGroup;
  private refreshSubscription?: Subscription;
  private scheduleSubscription?: Subscription;
  private loadingSubscription?: Subscription;
  private knownScheduleIds = new Set<string>();
  private initialLoadPending = true;
  private loadingObserved = false;
  private lastSchedules: Schedule[] = [];
  private readonly handleWindowFocus = () => this.scheduleService.refreshSilently();

  // For weekview - time slots
  timeSlots = this.generateTimeSlots();
  weekDays: { date: Date; dayName: string; dayNumber: number }[] = [];

  constructor() {
    this.schedules$ = this.scheduleService.getAll();
    this.therapists$ = this.therapistService.getAll();
    this.patients$ = this.patientService.getAll();
    this.therapies$ = this.therapyService.getAll();
    this.loading$ = this.scheduleService.loading$;
    this.error$ = this.scheduleService.error$;

    this.filterForm = this.fb.group({
      therapist: [''],
      patient: [''],
      therapy: [''],
      scheduleStatusEnum: ['']
    });

    // Initialize filtered schedules with filter changes
    this.filteredSchedules$ = combineLatest([
      this.schedules$,
      this.filterForm.valueChanges.pipe(startWith(this.filterForm.value))
    ]).pipe(
      map(([schedules, filters]) => this.applyFilters(schedules, filters))
    );
  }

  ngOnInit(): void {
    this.updateWeekDays();
    this.loadingSubscription = this.loading$.subscribe(loading => {
      if (loading) {
        this.loadingObserved = true;
        return;
      }

      if (this.loadingObserved && this.initialLoadPending) {
        this.initialLoadPending = false;
        this.knownScheduleIds = this.getScheduleIds(this.lastSchedules);
      }
    });
    this.scheduleSubscription = this.schedules$.subscribe(schedules => {
      this.notifyNewSchedules(schedules);
    });
    this.scheduleService.refresh();
    this.refreshSubscription = interval(15_000).subscribe(() => {
      if (document.visibilityState === 'visible') {
        this.scheduleService.refreshSilently();
      }
    });
    window.addEventListener('focus', this.handleWindowFocus);
  }

  ngOnDestroy(): void {
    this.refreshSubscription?.unsubscribe();
    this.scheduleSubscription?.unsubscribe();
    this.loadingSubscription?.unsubscribe();
    window.removeEventListener('focus', this.handleWindowFocus);
  }

  private notifyNewSchedules(schedules: Schedule[]): void {
    this.lastSchedules = schedules;

    if (this.initialLoadPending) {
      this.knownScheduleIds = this.getScheduleIds(schedules);
      return;
    }

    const currentIds = this.getScheduleIds(schedules);
    const newSchedules = [...currentIds].filter(id => !this.knownScheduleIds.has(id));
    this.knownScheduleIds = currentIds;

    if (newSchedules.length === 1) {
      this.notification.showInfo('Novo agendamento recebido no calendário.');
    } else if (newSchedules.length > 1) {
      this.notification.showInfo(
        `${newSchedules.length} novos agendamentos foram adicionados ao calendário.`
      );
    }
  }

  private getScheduleIds(schedules: Schedule[]): Set<string> {
    return new Set(
      schedules
        .map(schedule => schedule.id)
        .filter((id): id is string => Boolean(id))
        .map(id => String(id))
    );
  }

  toggleViewMode(): void {
    const current = this.viewMode$.value;
    this.viewMode$.next(current === 'week' ? 'month' : 'week');
  }

  setViewMode(mode: 'day' | 'week' | 'month'): void {
    this.viewMode$.next(mode);
  }

  previousWeek(): void {
    const current = this.selectedDate$.value;
    const previous = new Date(current);
    previous.setDate(previous.getDate() - 7);
    this.selectedDate$.next(previous);
    this.updateWeekDays();
  }

  nextWeek(): void {
    const current = this.selectedDate$.value;
    const next = new Date(current);
    next.setDate(next.getDate() + 7);
    this.selectedDate$.next(next);
    this.updateWeekDays();
  }

  previousMonth(): void {
    const current = this.selectedDate$.value;
    const previous = new Date(current);
    previous.setMonth(previous.getMonth() - 1);
    this.selectedDate$.next(previous);
  }

  nextMonth(): void {
    const current = this.selectedDate$.value;
    const next = new Date(current);
    next.setMonth(next.getMonth() + 1);
    this.selectedDate$.next(next);
  }

  selectDate(date: Date | null): void {
    if (date) {
      this.selectedDate$.next(date);
      this.updateWeekDays();
    }
  }

  goToPreviousNavigation(): void {
    const mode = this.viewMode$.value;
    const previous = new Date(this.selectedDate$.value);
    if (mode === 'day') previous.setDate(previous.getDate() - 1);
    else if (mode === 'week') previous.setDate(previous.getDate() - 7);
    else previous.setMonth(previous.getMonth() - 1);
    this.selectDate(previous);
  }

  goToNextNavigation(): void {
    const mode = this.viewMode$.value;
    const next = new Date(this.selectedDate$.value);
    if (mode === 'day') next.setDate(next.getDate() + 1);
    else if (mode === 'week') next.setDate(next.getDate() + 7);
    else next.setMonth(next.getMonth() + 1);
    this.selectDate(next);
  }

  openRegisterDialog(schedule: Schedule, occurrenceDate?: Date): void {
    if (this.classSuspended(schedule)) {
      this.openReallocationDialog(schedule);
      return;
    }

    const dialogRef = this.dialog.open(CalendarFormDialogComponent, {
      width: '600px',
      maxWidth: '95vw',
      data: { mode: 'register', schedule, occurrenceDate }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.scheduleService.refresh();
      }
    });
  }

  openReallocationDialog(schedule: Schedule): void {
    if (!schedule.id || !schedule.therapy?.id) {
      this.notification.showError('Não foi possível identificar o agendamento ou a terapia.');
      return;
    }

    const dialogRef = this.dialog.open<
      ScheduleReallocationDialogComponent,
      Schedule,
      boolean
    >(ScheduleReallocationDialogComponent, {
      width: '520px',
      maxWidth: '95%',
      data: schedule
    });

    dialogRef.afterClosed().subscribe(reallocated => {
      if (!reallocated) return;
      this.notification.showSuccess('Agendamento realocado com sucesso.');
      this.scheduleService.refreshSilently();
    });
  }

  cancelSchedule(schedule: Schedule): void {
    if (!schedule.id || this.classCancelled(schedule)) return;
    if (!window.confirm('Deseja cancelar este agendamento?')) return;

    this.scheduleService.cancelScheduleSupensed(String(schedule.id)).subscribe({
      next: () => this.notification.showSuccess('Agendamento cancelado com sucesso.'),
      error: error => console.error('Error canceling schedule:', error)
    });
  }

  openCreateDialog(): void {
    const dialogRef = this.dialog.open(CalendarFormDialogComponent, {
      width: '600px',
      data: { mode: 'create' }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.scheduleService.refresh();
      }
    });
  }

  openEditDialog(schedule: Schedule): void {
    const dialogRef = this.dialog.open(CalendarFormDialogComponent, {
      width: '600px',
      data: { mode: 'edit', schedule }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.scheduleService.refresh();
      }
    });
  }

  deleteSchedule(schedule: Schedule): void {
    if (confirm(`Deseja deletar o agendamento de ${this.formatDate(schedule.date)}?`)) {
      if (schedule.id) {
        this.scheduleService.delete(schedule.id).subscribe({
          next: () => {
          },
          error: (err) => {
            console.error('Error deleting schedule:', err);
          }
        });
      }
    }
  }

  getSchedulesForDay(date: Date, schedules: Schedule[]): Schedule[] {
    return schedules.filter(schedule => {
      const scheduleDate = new Date(schedule.date);
      return this.isSameDay(scheduleDate, date);
    });
  }

  getDailyTimeSlots(date: Date, schedules: Schedule[]): { time: string; schedules: Schedule[] }[] {
    const dailySchedules = schedules.filter(schedule => this.isWeekday(date, schedule.sessionIdEnum));
    const groupedSchedules = new Map<string, Schedule[]>();

    dailySchedules.forEach(schedule => {
      const time = this.mountHourStringFromSessionId(schedule.sessionIdEnum);
      const slotSchedules = groupedSchedules.get(time) ?? [];
      slotSchedules.push(schedule);
      groupedSchedules.set(time, slotSchedules);
    });

    return Array.from(groupedSchedules, ([time, slotSchedules]) => ({
      time,
      schedules: slotSchedules
    })).sort((first, second) => first.time.localeCompare(second.time));
  }

  trackTimeSlot(_index: number, slot: { time: string; schedules: Schedule[] }): string {
    return slot.time;
  }

  trackSchedule(index: number, schedule: Schedule): string {
    return schedule.id
      ? String(schedule.id)
      : `${schedule.date}-${schedule.sessionIdEnum}-${index}`;
  }

  getMonthDays(schedules: Schedule[]): { date: Date; day: number; isCurrentMonth: boolean; schedules: Schedule[] }[] {
    const current = this.selectedDate$.value;
    const year = current.getFullYear();
    const month = current.getMonth();

    const firstDay = new Date(year, month, 1);
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - ((firstDay.getDay() + 6) % 7));

    const days = [];

    for (let i = 0; i < 42; i++) {
      const date = new Date(startDate);
      date.setDate(date.getDate() + i);

      days.push({
        date,
        day: date.getDate(),
        isCurrentMonth: date.getMonth() === month,
        schedules: schedules.filter(schedule => this.isWeekday(date, schedule.sessionIdEnum))
      });
    }

    return days;
  }

  getTimeSlotSchedules(date: Date, slot: string, schedules: Schedule[]): Schedule[] {
  
    return schedules.filter((schedule: Schedule) => {
    
      return this.isWeekday(date, schedule.sessionIdEnum) && this.mountHourStringFromSessionId(schedule.sessionIdEnum) === slot;
      //return this.isSameDay(scheduleDate, date) && this.mountHourStringFromSessionId(schedule.sessionIdEnum) === slot;
    });
  }

  private mountHourStringFromSessionId(sessionIdEnum: SessionIdEnum): string {
    const timePart = this.getSessionTimePart(sessionIdEnum);
    if (!timePart) return '';
    const hour = timePart.slice(0, 2);
    const minute = timePart.slice(2, 4);
    return `${hour}:${minute}`;
  }

  private applyFilters(schedules: Schedule[], filters: ScheduleFilter): Schedule[] {
    return schedules.filter(schedule => {
      if (filters.therapist && String(schedule.therapist?.id ?? '') !== filters.therapist) {
        return false;
      }
      if (filters.patient && String(schedule.contract?.patient?.id ?? '') !== filters.patient) {
        return false;
      }
      if (filters.therapy && String(schedule.therapy?.id ?? '') !== filters.therapy) {
        return false;
      }
      if (
        filters.scheduleStatusEnum &&
        schedule.scheduleStatusEnum !== filters.scheduleStatusEnum
      ) {
        return false;
      }
      return true;
    });
  }

  private updateWeekDays(): void {
    const current = new Date(this.selectedDate$.value);
    const dayOfWeek = current.getDay();
    const diff = current.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // Start from Monday
    const monday = new Date(current.setDate(diff));

    this.weekDays = [];
    const dayNames = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

    for (let i = 0; i < 7; i++) {
      const date = new Date(monday);
      date.setDate(date.getDate() + i);

      this.weekDays.push({
        date,
        dayName: dayNames[i],
        dayNumber: date.getDate()
      });
    }
  }

  private generateTimeSlots(): string[] {
    const slots: string[] = [];
    const startHour = 7;
    const endHour = 20;

    for (let hour = startHour; hour < endHour; hour++) {
      slots.push(`${hour.toString().padStart(2, '0')}:00`);
      slots.push(`${hour.toString().padStart(2, '0')}:30`);
    }

    return slots;
  }

  private isSameDay(date1: Date, date2: Date): boolean {
    return date1.getFullYear() === date2.getFullYear() &&
           date1.getMonth() === date2.getMonth() &&
           date1.getDate() === date2.getDate();
  }

  private isWeekday(date: Date, sessionIdEnum: SessionIdEnum): boolean {
    const day = date.getDay();
    const dayNames = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
    return dayNames.indexOf(sessionIdEnum.toString().split('_')[0]) === day;
  }

  formatDate(date: Date | string): string {
    const d = new Date(date);
    return d.toLocaleDateString('pt-BR');
  }

  formatWeekday(date: Date | string): string {
    return new Date(date).toLocaleDateString('pt-BR', { weekday: 'long' });
  }

  formatTime(sessionId: SessionIdEnum | string | number): string {
    const timePart = this.getSessionTimePart(sessionId);
    if (!timePart) return '';

    const hour = timePart.slice(0, 2);
    const minute = timePart.slice(2, 4);
    return `${hour}:${minute}`;
  }

  private getSessionTimePart(sessionId: SessionIdEnum | string | number): string | null {
    let sessionName = '';

    if (typeof sessionId === 'number') {
      sessionName = SessionIdEnum[sessionId] ?? '';
    } else if (/^\d+$/.test(String(sessionId))) {
      const numericId = Number(sessionId);
      sessionName = SessionIdEnum[numericId] ?? '';
    } else {
      sessionName = String(sessionId);
    }

    const [, timePart] = sessionName.split('_');
    return /^\d{4}$/.test(timePart ?? '') ? timePart : null;
  }

  getNameScheduleStatus(schedule: Schedule): string { 
    switch (schedule.scheduleStatusEnum) {
      case ScheduleStatusEnum.ACTIVE:
        return 'Ativo';
      case ScheduleStatusEnum.CANCELLED:
        return 'Cancelado';
      case ScheduleStatusEnum.SUSPENDEDTHERAPHY:
        return 'Suspenso';
      default:
        return 'Desconhecido';
    }
  }

  classCancelled(schedule: Schedule): boolean {
    return schedule.scheduleStatusEnum === ScheduleStatusEnum.CANCELLED;
  } 
  classActive(schedule: Schedule): boolean {
    return schedule.scheduleStatusEnum == ScheduleStatusEnum.ACTIVE;
  } 
  classSuspended(schedule: Schedule): boolean {
    return schedule.scheduleStatusEnum === ScheduleStatusEnum.SUSPENDEDTHERAPHY;
  }

  getPatientName(schedule: Schedule): string {
    const patient = schedule.contract?.patient;
    if (!patient) return 'Paciente não informado';

    return [patient.firstName, patient.lastName].filter(Boolean).join(' ');
  }

}
