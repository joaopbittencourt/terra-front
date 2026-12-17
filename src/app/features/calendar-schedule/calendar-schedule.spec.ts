import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { BehaviorSubject, of } from 'rxjs';

import { CalendarScheduleComponent } from './calendar-schedule';
import { ScheduleService } from '../../shared/services/schedule.service';
import { TherapistService } from '../../shared/services/therapist.service';
import { PatientService } from '../../shared/services/patient.service';
import { TherapyService } from '../../shared/services/therapy.service';
import { NotificationService } from '../../services/notification/notification';
import { Schedule } from '../../shared/data/schedule.interface';
import { ScheduleStatusEnum } from '../../shared/enum/scheduleStatusEnum';

describe('CalendarScheduleComponent', () => {
  let component: CalendarScheduleComponent;
  let fixture: ComponentFixture<CalendarScheduleComponent>;
  let mockScheduleService: jasmine.SpyObj<ScheduleService>;
  let mockTherapistService: jasmine.SpyObj<TherapistService>;
  let mockPatientService: jasmine.SpyObj<PatientService>;
  let mockTherapyService: jasmine.SpyObj<TherapyService>;
  let mockDialog: jasmine.SpyObj<MatDialog>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;
  let schedulesSubject: BehaviorSubject<Schedule[]>;
  let loadingSubject: BehaviorSubject<boolean>;

  beforeEach(async () => {
    loadingSubject = new BehaviorSubject<boolean>(false);
    mockScheduleService = jasmine.createSpyObj('ScheduleService', [
      'getAll',
      'refresh',
      'refreshSilently',
      'delete',
      'cancelScheduleSupensed'
    ], {
      loading$: loadingSubject,
      error$: of(null),
      schedules$: of([])
    });
    schedulesSubject = new BehaviorSubject<Schedule[]>([]);
    mockScheduleService.getAll.and.returnValue(schedulesSubject);

    mockTherapistService = jasmine.createSpyObj('TherapistService', ['getAll']);
    mockPatientService = jasmine.createSpyObj('PatientService', ['getAll']);
    mockTherapistService.getAll.and.returnValue(of([]));
    mockPatientService.getAll.and.returnValue(of([]));
    mockTherapyService = jasmine.createSpyObj('TherapyService', ['getAll']);
    mockTherapyService.getAll.and.returnValue(of([]));
    mockDialog = jasmine.createSpyObj('MatDialog', ['open']);
    mockNotificationService = jasmine.createSpyObj<NotificationService>(
      'NotificationService',
      ['showInfo', 'showSuccess', 'showError']
    );

    await TestBed.configureTestingModule({
      imports: [CalendarScheduleComponent, ReactiveFormsModule],
      providers: [
        { provide: ScheduleService, useValue: mockScheduleService },
        { provide: TherapistService, useValue: mockTherapistService },
        { provide: PatientService, useValue: mockPatientService },
        { provide: TherapyService, useValue: mockTherapyService },
        { provide: MatDialog, useValue: mockDialog },
        { provide: NotificationService, useValue: mockNotificationService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CalendarScheduleComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show an alert when a new schedule appears in the cache', () => {
    loadingSubject.next(true);
    schedulesSubject.next([{ id: 'schedule-1' } as Schedule]);
    loadingSubject.next(false);
    mockNotificationService.showInfo.calls.reset();

    schedulesSubject.next([
      { id: 'schedule-1' } as Schedule,
      { id: 'schedule-2' } as Schedule
    ]);

    expect(mockNotificationService.showInfo).toHaveBeenCalledWith(
      'Novo agendamento recebido no calendário.'
    );
  });

  it('should toggle view mode between week and month', () => {
    component.setViewMode('week');
    expect(component.viewMode$.value).toBe('week');
    component.toggleViewMode();
    expect(component.viewMode$.value).toBe('month');
    component.toggleViewMode();
    expect(component.viewMode$.value).toBe('week');
  });

  it('should select the daily view', () => {
    component.setViewMode('day');

    expect(component.viewMode$.value).toBe('day');
  });

  it('should use the daily view by default', () => {
    expect(component.viewMode$.value).toBe('day');
  });

  it('should filter schedules by therapist, patient, therapy, and status', () => {
    const schedules = [
      {
        id: 'matching',
        therapist: { id: 'therapist-1' },
        contract: { patient: { id: 'patient-1' } },
        therapy: { id: 'therapy-1' },
        scheduleStatusEnum: ScheduleStatusEnum.ACTIVE
      },
      {
        id: 'wrong-therapist',
        therapist: { id: 'therapist-2' },
        contract: { patient: { id: 'patient-1' } },
        therapy: { id: 'therapy-1' },
        scheduleStatusEnum: ScheduleStatusEnum.ACTIVE
      },
      {
        id: 'wrong-patient',
        therapist: { id: 'therapist-1' },
        contract: { patient: { id: 'patient-2' } },
        therapy: { id: 'therapy-1' },
        scheduleStatusEnum: ScheduleStatusEnum.ACTIVE
      },
      {
        id: 'wrong-therapy',
        therapist: { id: 'therapist-1' },
        contract: { patient: { id: 'patient-1' } },
        therapy: { id: 'therapy-2' },
        scheduleStatusEnum: ScheduleStatusEnum.ACTIVE
      },
      {
        id: 'wrong-status',
        therapist: { id: 'therapist-1' },
        contract: { patient: { id: 'patient-1' } },
        therapy: { id: 'therapy-1' },
        scheduleStatusEnum: ScheduleStatusEnum.CANCELLED
      }
    ] as Schedule[];
    let filteredSchedules: Schedule[] = [];
    const subscription = component.filteredSchedules$.subscribe(value => {
      filteredSchedules = value;
    });

    schedulesSubject.next(schedules);
    component.filterForm.setValue({
      therapist: 'therapist-1',
      patient: 'patient-1',
      therapy: 'therapy-1',
      scheduleStatusEnum: ScheduleStatusEnum.ACTIVE
    });

    expect(filteredSchedules.map(schedule => schedule.id)).toEqual(['matching']);
    subscription.unsubscribe();
  });

  it('should always show schedule details in the daily view', () => {
    const date = new Date();
    const weekday = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'][date.getDay()];
    component.selectDate(date);
    schedulesSubject.next([{
      id: 'schedule-1',
      date,
      sessionIdEnum: `${weekday}_0800`,
      scheduleStatusEnum: ScheduleStatusEnum.ACTIVE,
      contract: { patient: { firstName: 'Joao', lastName: 'Silva' } },
      therapist: { name: 'Erica' },
      therapy: { name: 'Terapia Ocupacional' }
    } as Schedule]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.card-expand-button')).toBeNull();
    expect(fixture.nativeElement.querySelector('.therapist')?.textContent).toContain('Erica');
    expect(fixture.nativeElement.querySelector('.discipline')?.textContent)
      .toContain('Terapia Ocupacional');
  });

  it('should preserve daily card elements when refreshed schedules keep the same IDs', () => {
    const date = new Date();
    const weekday = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'][date.getDay()];
    const createSchedule = (): Schedule => ({
      id: 'schedule-stable',
      date,
      sessionIdEnum: `${weekday}_0800` as Schedule['sessionIdEnum'],
      scheduleStatusEnum: ScheduleStatusEnum.ACTIVE,
      contract: { patient: { firstName: 'Joao', lastName: 'Silva' } },
      therapist: { name: 'Erica' },
      therapy: { name: 'Terapia Ocupacional' }
    } as Schedule);

    component.selectDate(date);
    schedulesSubject.next([createSchedule()]);
    fixture.detectChanges();
    const originalCard = fixture.nativeElement.querySelector('.daily-schedule-card');

    schedulesSubject.next([createSchedule()]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.daily-schedule-card')).toBe(originalCard);
  });

  it('should group schedules for the selected weekday by time', () => {
    const selectedDate = new Date(2026, 3, 1);
    const schedules: any[] = [
      { date: new Date(2026, 3, 8), sessionIdEnum: 'QUA_0800' },
      { date: new Date(2026, 3, 15), sessionIdEnum: 'QUA_0800' },
      { date: new Date(2026, 3, 22), sessionIdEnum: 'QUA_0830' },
      { date: new Date(2026, 3, 1), sessionIdEnum: 'QUI_0800' }
    ];

    const slots = component.getDailyTimeSlots(selectedDate, schedules);

    expect(slots.map(slot => slot.time)).toEqual(['08:00', '08:30']);
    expect(slots[0].schedules.length).toBe(2);
    expect(slots[1].schedules.length).toBe(1);
  });

  it('should display recurring schedules on matching weekdays in the month view', () => {
    component.selectDate(new Date(2026, 3, 15));
    const schedules: any[] = [
      { date: new Date(2026, 3, 8), sessionIdEnum: 'QUA_0800' },
      { date: new Date(2026, 3, 15), sessionIdEnum: 'TER_0900' }
    ];

    const aprilFirst = component.getMonthDays(schedules)
      .find(day => day.isCurrentMonth && day.day === 1);

    expect(aprilFirst?.schedules.length).toBe(1);
    expect(String(aprilFirst?.schedules[0].sessionIdEnum)).toBe('QUA_0800');
  });

  it('should navigate one day at a time in the daily view', () => {
    component.setViewMode('day');
    component.selectDate(new Date(2026, 3, 1));

    component.goToNextNavigation();
    expect(component.selectedDate$.value).toEqual(new Date(2026, 3, 2));

    component.goToPreviousNavigation();
    expect(component.selectedDate$.value).toEqual(new Date(2026, 3, 1));
  });

  it('should navigate to previous week', () => {
    const initialDate = component.selectedDate$.value;
    component.previousWeek();
    const newDate = component.selectedDate$.value;
    expect(newDate.getTime()).toBeLessThan(initialDate.getTime());
  });

  it('should navigate to next week', () => {
    const initialDate = component.selectedDate$.value;
    component.nextWeek();
    const newDate = component.selectedDate$.value;
    expect(newDate.getTime()).toBeGreaterThan(initialDate.getTime());
  });

  it('should open create dialog', () => {
    mockDialog.open.and.returnValue({
      afterClosed: () => of(true)
    } as any);

    component.openCreateDialog();
    expect(mockDialog.open).toHaveBeenCalledWith(jasmine.any(Function), {
      width: '600px',
      data: { mode: 'create' }
    });
  });

  it('should open reallocation dialog for suspended schedules', () => {
    mockDialog.open.and.returnValue({
      afterClosed: () => of(false)
    } as any);

    const schedule = {
      id: 'schedule-1',
      scheduleStatusEnum: ScheduleStatusEnum.SUSPENDEDTHERAPHY,
      therapy: { id: 'therapy-1' }
    } as Schedule;

    component.openRegisterDialog(schedule);

    expect(mockDialog.open).toHaveBeenCalled();
  });

  it('should pass the selected occurrence date when opening a schedule card', () => {
    mockDialog.open.and.returnValue({
      afterClosed: () => of(false)
    } as any);
    const schedule = {
      id: 'schedule-1',
      scheduleStatusEnum: ScheduleStatusEnum.ACTIVE
    } as Schedule;
    const occurrenceDate = new Date(2026, 11, 24);

    component.openRegisterDialog(schedule, occurrenceDate);

    expect(mockDialog.open).toHaveBeenCalledWith(jasmine.any(Function), {
      width: '600px',
      maxWidth: '95vw',
      data: { mode: 'register', schedule, occurrenceDate }
    });
  });

  it('should open the dialog from card content but not from its delete button', () => {
    mockDialog.open.and.returnValue({
      afterClosed: () => of(false)
    } as any);
    spyOn(window, 'confirm').and.returnValue(false);

    const date = new Date();
    const weekday = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'][date.getDay()];
    component.selectDate(date);
    schedulesSubject.next([{
      id: 'schedule-click',
      date,
      sessionIdEnum: `${weekday}_0800`,
      scheduleStatusEnum: ScheduleStatusEnum.ACTIVE,
      contract: { patient: { firstName: 'Joao', lastName: 'Silva' } },
      therapist: { name: 'Erica' },
      therapy: { name: 'Terapia Ocupacional' }
    } as Schedule]);
    fixture.detectChanges();

    const patientTitle = fixture.nativeElement.querySelector('.card-patient-title') as HTMLElement;
    patientTitle.click();
    expect(mockDialog.open).toHaveBeenCalled();

    mockDialog.open.calls.reset();
    const deleteButton = fixture.nativeElement.querySelector('.cancel-schedule-icon') as HTMLButtonElement;
    deleteButton.click();

    expect(window.confirm).toHaveBeenCalled();
    expect(mockDialog.open).not.toHaveBeenCalled();
  });

  it('should delete schedule on confirmation', () => {
    mockScheduleService.delete.and.returnValue(of(void 0));
    spyOn(window, 'confirm').and.returnValue(true);

    const schedule: any = { id: '1', date: new Date(), status: true };
    component.deleteSchedule(schedule);

    expect(mockScheduleService.delete).toHaveBeenCalledWith('1');
  });

  it('should not delete schedule without confirmation', () => {
    spyOn(window, 'confirm').and.returnValue(false);

    const schedule: any = { id: '1', date: new Date(), status: true };
    component.deleteSchedule(schedule);

    expect(mockScheduleService.delete).not.toHaveBeenCalled();
  });

  it('should cancel a schedule after confirmation', () => {
    mockScheduleService.cancelScheduleSupensed.and.returnValue(of({} as Schedule));
    spyOn(window, 'confirm').and.returnValue(true);

    component.cancelSchedule({
      id: 'schedule-1',
      scheduleStatusEnum: ScheduleStatusEnum.ACTIVE
    } as Schedule);

    expect(mockScheduleService.cancelScheduleSupensed).toHaveBeenCalledOnceWith('schedule-1');
  });

  it('should generate time slots from 7:00 to 19:30', () => {
    const slots = component.timeSlots;
    expect(slots.length).toBeGreaterThan(0);
    expect(slots[0]).toBe('07:00');
    expect(slots[slots.length - 1]).toBe('19:30');
  });

  it('should format date correctly', () => {
    const date = new Date('2026-04-01');
    const formatted = component.formatDate(date);
    expect(formatted).toContain('01');
    expect(formatted).toContain('2026');
  });

  it('should convert session enum names to readable time', () => {
    expect(component.formatTime('SEG_0800')).toBe('08:00');
  });

  it('should return the patient name for the card title', () => {
    const schedule = {
      contract: {
        patient: {
          firstName: 'Joao',
          lastName: 'Silva'
        }
      }
    } as Schedule;

    expect(component.getPatientName(schedule)).toBe('Joao Silva');
  });
});
