import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormArray } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDividerModule } from '@angular/material/divider';
import { MatStepperModule } from '@angular/material/stepper';
import { MatRippleModule } from '@angular/material/core';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';

import { PatientService } from '../../../../shared/services/patient.service';
import { TherapyService } from '../../../../shared/services/therapy.service';
import { TherapistService } from '../../../../shared/services/therapist.service';
import { ContractService } from '../../../../shared/services/contract.service';
import { SessionIdEnum } from '../../../../shared/data/session-id.enum';
import { GuardiansService } from '../../../../shared/services/guardians.service';
import { ScheduleService } from '../../../../shared/services/schedule.service';
import { HealthPlanService } from '../../../../shared/services/health-plan.service';
import { firstValueFrom } from 'rxjs';
import { Therapist } from '../../../../shared/data/therapist.interface';
import { ModalityService } from '../../../../shared/services/modality.service';
import { NotificationService } from '../../../../services/notification/notification';
import { Contract } from '../../../../shared/data/contract.interface';
import { Patient } from '../../../../shared/data/patient.interface';
import { Schedule } from '../../../../shared/data/schedule.interface';
import { ScheduleDTO } from '../../../../shared/data/schedule-dto.interface';
import { I } from '@angular/cdk/keycodes';
import { ScheduleReallocationDialogComponent } from '../schedule-reallocation-form/schedule-reallocation-form';

interface ScheduleAvailabilityRecord {
  id?: unknown;
  sessionIdEnum?: unknown;
  sessionIdEnumList?: unknown;
  therapist?: { id?: unknown };
  therapistId?: unknown;
  therapy?: { id?: unknown };
  therapyId?: unknown;
  contract?: { id?: unknown; patient?: { id?: unknown } };
  contractId?: unknown;
  patientId?: unknown;
}

@Component({
  selector: 'app-patient-stepper',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatSnackBarModule,
    MatProgressSpinnerModule,
    MatStepperModule,
    // new
    MatCheckboxModule,
    MatDividerModule,
    MatRippleModule,
    MatDialogModule
  ],
  templateUrl: './patient-stepper.html',
  styleUrl: './patient-stepper.css'
})
export class PatientStepperComponent implements OnInit {
  private notification = inject(NotificationService);
  basicInfo: FormGroup;
  agreementInfo: FormGroup = new FormGroup({});
  placeholder1: FormGroup;
  placeholder2: FormGroup;
  therapyInfo: FormGroup;

  contract:Contract | null = null;
  patient:Patient | null = null;
  schedules: ScheduleDTO[] = [];
  inactiveSchedules: Schedule[] = [];
  loadingInactiveSchedules = false;

  therapies: any[] = [];
  therapists: any[] = [];
  readonly sessionDays = [
    { key: 'SEG', label: 'Seg' },
    { key: 'TER', label: 'Ter' },
    { key: 'QUA', label: 'Qua' },
    { key: 'QUI', label: 'Qui' },
    { key: 'SEX', label: 'Sex' },
    { key: 'SAB', label: 'Sáb' }
  ];
  private readonly occupiedSessionsByTherapist = new Map<string, Set<string>>();
  private readonly currentPatientSessionsByAssignment = new Map<string, Set<string>>();
  private readonly loadingTherapistAvailability = new Set<string>();
  private readonly failedTherapistAvailability = new Set<string>();

  sending = false;
  patientId: string | null = null;
  contractId: string | null = null;
  healthPlans: any[] = [];
  modalityList: any[] = [];
  loadingHealthPlans = false;
  loadingModalitiyList = false;

  constructor(
    private fb: FormBuilder,
    private patientService: PatientService,
    private guardiansService: GuardiansService,
    private healthPlanService: HealthPlanService,
    private therapyService: TherapyService,
    private therapistService: TherapistService,
    private contractService: ContractService,
    private modalistyService: ModalityService,
    private scheduleService: ScheduleService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private router: Router,
    private activatedRoute: ActivatedRoute
  ) {
    this.basicInfo = this.fb.group({
      firstName: ['', [Validators.required]],
      cpf: ['', [Validators.required]],
      phoneNumber: ['', [Validators.required]],
      email: ['', [Validators.required, Validators.email]],
      guardians: this.fb.array([ this.createGuardianGroup() ]),
      cep: ['', [Validators.pattern(/^\d{5}-\d{3}$/)]] // Brazilian CEP format
    });
    // trim assignments when multiple therapies become disallowed
    this.agreementInfo.valueChanges.subscribe(() => {
      if (!this.allowMultipleTherapies() && this.assignments.length > 1) {
        // keep the first assignment only
        while (this.assignments.length > 1) this.assignments.removeAt(this.assignments.length - 1);
      }
    });

    this.agreementInfo = this.fb.group({
      hasHealthPlan: [true],
      healthPlanId: [''],
      modalityId: ['']
    });

    this.placeholder1 = this.fb.group({});
    this.placeholder2 = this.fb.group({});

    this.therapyInfo = this.fb.group({
      assignments: this.fb.array([])
    });
  }

  private createGuardianGroup(): FormGroup {
    return this.fb.group({
      id: [''],
      cpf: ['', [Validators.required]],
      name: ['', [Validators.required]],
      phoneNumber: [''],
      exists: [false],
      loading: [false]
    });
  }

  get guardians(): FormArray {
    return this.basicInfo.get('guardians') as FormArray;
  }

  addGuardian() {
    if (this.guardians.length >= 2) return;
    this.guardians.push(this.createGuardianGroup());
  }

  removeGuardian(index: number) {
    if (this.guardians.length <= 1) return;
    this.guardians.removeAt(index);
  }

  ngOnInit(): void {

    this.patientId = this.activatedRoute.snapshot.paramMap.get('patientId');

    this.loadHealthPlans();
    this.loadTherapiesAndTherapists();
    this.loadModalitiyList();

    if(!!this.patientId)
      this.loadInfoPatient(); 
    
    
    // adjust validators when switching between health plan / particular
    this.agreementInfo.get('hasHealthPlan')?.valueChanges.subscribe((hasPlan: boolean) => {
      const hpControl = this.agreementInfo.get('healthPlanId');
      const modControl = this.agreementInfo.get('modality');
      if (hasPlan) {
        hpControl?.setValidators([Validators.required]);
        modControl?.clearValidators();
        modControl?.setValue('');
      } else {
        modControl?.setValidators([Validators.required]);
        hpControl?.clearValidators();
        hpControl?.setValue('');
      }
      hpControl?.updateValueAndValidity();
      modControl?.updateValueAndValidity();
    });
    if (!this.patientId) {
      this.addAssignment();
    }
  }
  loadInfoPatient() {

    this.contractService.getByPatient(this.patientId || '').subscribe({
      next: (data:Contract[]) => {
        this.contract = data?.[0] ?? null;
        if (!this.contract) {
          this.notification.showError('Nenhum contrato ativo encontrado para este paciente.');
          this.ensureAssignmentExists();
          return;
        }
        this.contractId = this.contract.id.toString();
        this.patient =  this.contract.patient || this.patient;
        if (this.patient) {
          this.basicInfo.patchValue({
            firstName: this.patient.firstName || '',
            cpf: this.patient.document ? this.formatCpf(this.patient.document) : '',
            phoneNumber: this.patient.phoneNumber ? this.formatTelephone(this.patient.phoneNumber) : '',
            email: this.patient.email || ''
          });
          this.basicInfo.get('cpf')?.touched; // trigger validation
          if (this.patient.guardians && this.patient.guardians.length > 0) {
            this.guardians.clear();
            this.patient.guardians.forEach((g: any) => {
              const group = this.createGuardianGroup();
              group.patchValue({
                id: g.id || g._id || '',
                cpf: g.cpf ? this.formatCpf(g.cpf.toString()) : '',
                name: g.name || '',
                phoneNumber: g.phoneNumber ? this.formatTelephone(g.phoneNumber) : '',
                exists: true
              });
              group.get('name')?.disable({ emitEvent: false });
              group.get('name')?.clearValidators();
              this.guardians.push(group);   
            });
          }
        }
          this.agreementInfo.patchValue({
            hasHealthPlan: !!this.contract.healthInsurance,
            healthPlanId: this.contract.healthInsurance?.id || '',
            modalityId: this.contract.modality?.id || '',
            therapists: this.therapists
          });
        
      },
      error: (err) => {
        console.error('Error loading contract info', err);
        this.notification.showError('Erro ao carregar informações de contrato: ' + (err?.message || err));
         this.loadPatient();
      },
      complete: () => { 

        if (this.contractId) {    
          this.loadSchedules(this.contractId);
          this.loadInactiveSchedules(this.contractId);
        }else{
         
        }
      }
    });
  }
  loadPatient() {
    this.patientService.getById(this.patientId || '').subscribe({
      next: (data: Patient) => {
        this.patient = data;  
          if (this.patient) {
          this.basicInfo.patchValue({
            firstName: this.patient.firstName || '',
            cpf: this.patient.document ? this.formatCpf(this.patient.document) : '',
            phoneNumber: this.patient.phoneNumber ? this.formatTelephone(this.patient.phoneNumber) : '',
            email: this.patient.email || ''
          });
          this.basicInfo.get('cpf')?.touched; // trigger validation
          if (this.patient.guardians && this.patient.guardians.length > 0) {
            this.guardians.clear();
            this.patient.guardians.forEach((g: any) => {
              const group = this.createGuardianGroup();
              group.patchValue({
                id: g.id || g._id || '',
                cpf: g.cpf ? this.formatCpf(g.cpf.toString()) : '',
                name: g.name || '',
                phoneNumber: g.phoneNumber ? this.formatTelephone(g.phoneNumber) : '',
                exists: true
              });
              group.get('name')?.disable({ emitEvent: false });
              group.get('name')?.clearValidators();
              this.guardians.push(group);   
            });
          }
        }
      },    
      error: (err) => {
        console.error('Error loading patient info', err);
        this.notification.showError('Erro ao carregar informações do paciente: ' + (err?.message || err));
      }
    });
  }
  loadSchedules(contractId: string) {  
   
    this.scheduleService.getAllByContractPeerTherapist(contractId).subscribe({        
      next: (data:ScheduleDTO[]) => { 
        this.schedules = data || []; 
        this.schedules.forEach((s: ScheduleDTO) => {
          let index = -1;
            this.assignments?.getRawValue().forEach((a: any, i: number) => {
              if (a.therapyId === s.therapyId && a.therapistId === s.therapistId) {
                index = i;
              }
            });

            if(index !== -1) {

              const assign = this.assignments.at(index) as FormGroup;
              const sessions = this.getSelectedSessions(assign);
              const incomingSessions = s.sessionIdEnumList
                .map(session => this.normalizeSessionId(session))
                .filter((session): session is string => session !== null);
              this.setSelectedSessions(assign, [...sessions, ...incomingSessions]);
              
            }else{
              const assignment = this.fb.group({
                therapyId: [s.therapyId, [Validators.required]],
                therapistId: [s.therapistId, [Validators.required]],
                sessions: this.fb.array(s.sessionIdEnumList.map(session => this.fb.control(
                  this.normalizeSessionId(session) ?? String(session)
                )))
              });
              this.assignments.push(assignment);
              this.bindAssignmentChanges(assignment);
            }
          
        });

        this.assignments.controls.forEach((assignment, index) => {
          if (assignment.get('therapistId')?.value) {
            this.loadAvailableSessions(index);
          }
        });
        this.ensureAssignmentExists();
  
      },
      error: (err) => {
        console.error('Error loading schedules', err);
        this.notification.showError('Erro ao carregar agendamentos: ' + (err?.message || err));
        this.ensureAssignmentExists();
      }
    });
  }

  private loadInactiveSchedules(contractId: string): void {
    this.loadingInactiveSchedules = true;
    this.scheduleService.loadSuspendedSchedulesByContract(contractId).subscribe({
      next: (scheduleList: Schedule[]) => {
        this.inactiveSchedules = scheduleList;
        this.loadingInactiveSchedules = false;
      },
      error: (err) => {
        console.error('Error loading suspended schedules', err);
        this.inactiveSchedules = [];
        this.loadingInactiveSchedules = false;
        this.notification.showError('Erro ao carregar agendamentos inativos: ' + (err?.message || err));
      }
    });
  }

  openScheduleReallocation(schedule: Schedule): void {
    if (!schedule.id || !schedule.therapy?.id) {
      this.notification.showError('Não foi possível identificar o agendamento ou a terapia.');
      return;
    }

    this.dialog.open<ScheduleReallocationDialogComponent, Schedule, boolean>(
      ScheduleReallocationDialogComponent,
      { width: '520px', maxWidth: '95vw', data: schedule }
    ).afterClosed().subscribe(reallocated => {
      if (!reallocated) return;
      this.inactiveSchedules = this.inactiveSchedules.filter(
        item => String(item.id) !== String(schedule.id)
      );
      this.notification.showSuccess('Agendamento realocado com sucesso.');
    });
  }

  LoadInfo() {
    throw new Error('Method not implemented.');
  }

  private loadTherapiesAndTherapists() {
    this.therapyService.getAll().subscribe((data: any) => { this.therapies = data || []; });
    this.therapistService.getAll().subscribe((data: Therapist[]) => {
      const seenIds = new Set<string>();
      this.therapists = (data || []).filter(therapist => {
        if (therapist.id == null) return true;

        const id = String(therapist.id);
        if (seenIds.has(id)) return false;
        seenIds.add(id);
        return true;
      });
    });
  }

  private createAssignmentGroup(): FormGroup {
    return this.fb.group({
      therapyId: ['', [Validators.required]],
      therapistId: ['', [Validators.required]],
      sessions: this.fb.array([])
    });
  }

  get assignments(): FormArray {
    return this.therapyInfo.get('assignments') as FormArray;
  }
//t.therapies && t.therapies.map(ther => ther.id).indexOf(assignments.at(i).get('therapyId')?.value) === -1"
  getDisableTherapyOption(therapist: Therapist, assignIdx: number): boolean {
    return therapist.therapies?.map((ther:any) => ther.id).indexOf(assignIdx) === -1
  } 

  addAssignment(formGroup?: FormGroup) {
    const group = formGroup ?? this.createAssignmentGroup();
    this.assignments.push(group);
    this.bindAssignmentChanges(group);
  }

  private bindAssignmentChanges(group: FormGroup): void {
    group.get('therapyId')?.valueChanges.subscribe(() => {
      group.get('therapistId')?.setValue('');
      this.setSelectedSessions(group, []);
    });
    group.get('therapistId')?.valueChanges.subscribe(() => {
      this.setSelectedSessions(group, []);
      const assignmentIndex = this.assignments.controls.indexOf(group);
      if (assignmentIndex > -1) this.loadAvailableSessions(assignmentIndex);
    });
  }

  removeAssignment(index: number) {
    this.assignments.removeAt(index);
    this.ensureAssignmentExists();
  }

  private ensureAssignmentExists(): void {
    if (this.assignments.length === 0) {
      this.addAssignment();
    }
  }

  toggleSession(assignIdx: number, sessionId: string) {
    if (!this.therapistAllowsSession(assignIdx, sessionId)) return;
    const assign = this.assignments.at(assignIdx) as FormGroup;
    const sessions = this.getSelectedSessions(assign);
    const found = sessions.indexOf(sessionId);
    if (found === -1) sessions.push(sessionId);
    else sessions.splice(found, 1);
    this.setSelectedSessions(assign, sessions);
  }

  isSessionSelected(assignIdx: number, sessionId: string): boolean {
    const assign = this.assignments.at(assignIdx) as FormGroup;
    return this.getSelectedSessions(assign).includes(sessionId);
  }

  therapistAllowsSession(assignIdx: number, sessionId: string): boolean {
    const assign = this.assignments.at(assignIdx) as FormGroup;
    const therapistId = assign.get('therapistId')?.value;
    if (!therapistId) return false;
    const th = this.therapists.find(t => String(t.id) === String(therapistId));
    if (!th) return false;
    if (!this.getTherapistSessions(th).includes(sessionId)) return false;
    if (this.failedTherapistAvailability.has(String(therapistId))) return false;

    const therapistKey = String(therapistId);
    const therapyId = assign.get('therapyId')?.value;
    const assignmentKey = this.availabilityKey(therapistKey, String(therapyId));
    return this.currentPatientSessionsByAssignment.get(assignmentKey)?.has(sessionId) === true ||
      this.occupiedSessionsByTherapist.get(therapistKey)?.has(sessionId) !== true;
  }

  getAvailableSessions(assignIdx: number): string[] {
    const assign = this.assignments.at(assignIdx) as FormGroup;
    const therapistId = assign.get('therapistId')?.value;
    if (!therapistId) return [];
    if (this.loadingTherapistAvailability.has(String(therapistId))) return [];
    const therapist = this.therapists.find(item => String(item.id) === String(therapistId));
    if (!therapist) return [];

    return this.getTherapistSessions(therapist).filter(session =>
      this.therapistAllowsSession(assignIdx, session)
    );
  }

  getAvailableSessionRows(assignIdx: number): Array<Record<string, string | null>> {
    const sessionsByDay = new Map<string, string[]>(
      this.sessionDays.map(day => [day.key, []])
    );

    this.getAvailableSessions(assignIdx).forEach(session => {
      const [day] = session.split('_');
      const sessions = sessionsByDay.get(day);
      if (sessions) sessions.push(session);
    });

    sessionsByDay.forEach(sessions => sessions.sort((first, second) => first.localeCompare(second)));
    const rowCount = Math.max(0, ...[...sessionsByDay.values()].map(sessions => sessions.length));

    return Array.from({ length: rowCount }, (_, rowIndex) =>
      Object.fromEntries(
        this.sessionDays.map(day => [day.key, sessionsByDay.get(day.key)?.[rowIndex] ?? null])
      )
    );
  }

  isTherapistAvailabilityLoading(assignIdx: number): boolean {
    const therapistId = this.assignments.at(assignIdx).get('therapistId')?.value;
    return Boolean(therapistId && this.loadingTherapistAvailability.has(String(therapistId)));
  }

  hasTherapistAvailabilityError(assignIdx: number): boolean {
    const therapistId = this.assignments.at(assignIdx).get('therapistId')?.value;
    return Boolean(therapistId && this.failedTherapistAvailability.has(String(therapistId)));
  }

  private loadAvailableSessions(assignIdx: number): void {
    const assignment = this.assignments.at(assignIdx) as FormGroup;
    const therapistId = assignment.get('therapistId')?.value;
    if (!therapistId) return;

    const therapistKey = String(therapistId);
    if (this.loadingTherapistAvailability.has(therapistKey)) return;

    this.loadingTherapistAvailability.add(therapistKey);
    this.failedTherapistAvailability.delete(therapistKey);
    this.occupiedSessionsByTherapist.delete(therapistKey);
    for (const key of this.currentPatientSessionsByAssignment.keys()) {
      if (key.startsWith(`${therapistKey}::`)) {
        this.currentPatientSessionsByAssignment.delete(key);
      }
    }
    this.scheduleService.getAllActiveSchedulesByTerapist(therapistKey).subscribe({
      next: response => {
        const schedules = this.extractScheduleRecords(response);
        if (!schedules) {
          this.markAvailabilityRequestFailed(therapistKey);
          return;
        }

        const occupiedSessions = new Set<string>();
        const currentPatientSessions = this.getExistingPatientSessions(therapistKey);
        let invalidScheduleData = false;

        schedules.forEach(schedule => {
          const sessions = this.getScheduleSessions(schedule);
          if (sessions.length === 0) {
            invalidScheduleData = true;
            return;
          }

          const scheduleTherapistId = this.getScheduleTherapistId(schedule);
          const scheduleTherapyId = this.getScheduleTherapyId(schedule);
          sessions.forEach(session => {
            const existingPatientSession = currentPatientSessions
              .get(this.availabilityKey(therapistKey, scheduleTherapyId ?? ''));
            if (
              this.isCurrentPatientSchedule(schedule) ||
              existingPatientSession?.has(session)
            ) {
              if (scheduleTherapyId) {
                const assignmentKey = this.availabilityKey(therapistKey, scheduleTherapyId);
                const ownSessions = currentPatientSessions.get(assignmentKey) ?? new Set<string>();
                ownSessions.add(session);
                currentPatientSessions.set(assignmentKey, ownSessions);
                this.addCurrentPatientSession(
                  scheduleTherapistId ?? therapistKey,
                  scheduleTherapyId,
                  session
                );
              }
            } else {
              occupiedSessions.add(session);
            }
          });
        });

        if (invalidScheduleData) {
          this.markAvailabilityRequestFailed(therapistKey);
          return;
        }

        this.occupiedSessionsByTherapist.set(therapistKey, occupiedSessions);
        this.removeOccupiedSelections(
          therapistKey,
          occupiedSessions,
          currentPatientSessions
        );
        this.loadingTherapistAvailability.delete(therapistKey);
      },
      error: error => {
        this.loadingTherapistAvailability.delete(therapistKey);
        this.failedTherapistAvailability.add(therapistKey);
        this.notification.showError(
          'Erro ao verificar horários disponíveis: ' + (error?.message || error)
        );
      }
    });
  }

  private extractScheduleRecords(response: unknown): ScheduleAvailabilityRecord[] | null {
    if (Array.isArray(response)) {
      return this.isScheduleRecordList(response)
        ? response as ScheduleAvailabilityRecord[]
        : null;
    }

    if (!response || typeof response !== 'object') return null;
    const body = response as {
      data?: unknown;
      schedules?: unknown;
      content?: unknown;
    };

    if (Array.isArray(body.data)) {
      return this.isScheduleRecordList(body.data) ? body.data as ScheduleAvailabilityRecord[] : null;
    }
    if (Array.isArray(body.schedules)) {
      return this.isScheduleRecordList(body.schedules)
        ? body.schedules as ScheduleAvailabilityRecord[]
        : null;
    }
    if (Array.isArray(body.content)) {
      return this.isScheduleRecordList(body.content)
        ? body.content as ScheduleAvailabilityRecord[]
        : null;
    }
    return null;
  }

  private isScheduleRecordList(value: unknown[]): boolean {
    return value.every(record => record !== null && typeof record === 'object');
  }

  private getScheduleSessions(schedule: ScheduleAvailabilityRecord): string[] {
    const sessionList = schedule.sessionIdEnumList;
    const values = Array.isArray(sessionList)
      ? sessionList
      : typeof sessionList === 'string'
        ? sessionList.split(/[;,]/)
        : schedule.sessionIdEnum !== undefined
          ? [schedule.sessionIdEnum]
          : [];

    return [...new Set(
      values
        .map(session => this.normalizeSessionId(session))
        .filter((session): session is string => session !== null)
    )];
  }

  private getScheduleTherapistId(schedule: ScheduleAvailabilityRecord): string | null {
    const therapistId = schedule.therapist?.id ?? schedule.therapistId;
    return therapistId === undefined || therapistId === null ? null : String(therapistId);
  }

  private getScheduleTherapyId(schedule: ScheduleAvailabilityRecord): string | null {
    const therapyId = schedule.therapy?.id ?? schedule.therapyId;
    return therapyId === undefined || therapyId === null ? null : String(therapyId);
  }

  private getExistingPatientSessions(therapistId: string): Map<string, Set<string>> {
    const sessionsByAssignment = new Map<string, Set<string>>();

    this.schedules.forEach(schedule => {
      if (String(schedule.therapistId) !== therapistId) return;

      const key = this.availabilityKey(therapistId, String(schedule.therapyId));
      const sessions = sessionsByAssignment.get(key) ?? new Set<string>();
      (schedule.sessionIdEnumList ?? [])
        .map(session => this.normalizeSessionId(session))
        .filter((session): session is string => session !== null)
        .forEach(session => sessions.add(session));
      sessionsByAssignment.set(key, sessions);
    });

    sessionsByAssignment.forEach((sessions, key) => {
      const currentSessions = this.currentPatientSessionsByAssignment.get(key) ?? new Set<string>();
      sessions.forEach(session => currentSessions.add(session));
      this.currentPatientSessionsByAssignment.set(key, currentSessions);
    });

    return sessionsByAssignment;
  }

  private availabilityKey(therapistId: string, therapyId: string): string {
    return `${therapistId}::${therapyId}`;
  }

  private markAvailabilityRequestFailed(therapistId: string): void {
    this.loadingTherapistAvailability.delete(therapistId);
    this.failedTherapistAvailability.add(therapistId);
    this.notification.showError(
      'Não foi possível interpretar os agendamentos ativos deste terapeuta.'
    );
  }

  private removeOccupiedSelections(
    therapistId: string,
    occupiedSessions: Set<string>,
    currentPatientSessions: Map<string, Set<string>>
  ): void {
    this.assignments.controls.forEach(control => {
      const assignment = control as FormGroup;
      if (String(assignment.get('therapistId')?.value) !== therapistId) return;

      const therapyId = String(assignment.get('therapyId')?.value);
      const ownSessions = currentPatientSessions.get(this.availabilityKey(therapistId, therapyId));
      const sessions = this.getSelectedSessions(assignment);
      const availableSessions = sessions.filter(session =>
        !occupiedSessions.has(session) || ownSessions?.has(session)
      );

      if (availableSessions.length !== sessions.length) {
        this.setSelectedSessions(assignment, availableSessions);
      }
    });
  }

  private addCurrentPatientSession(
    therapistId: string,
    therapyId: string,
    sessionId: string
  ): void {
    this.assignments.controls.forEach(control => {
      const assignment = control as FormGroup;
      if (
        String(assignment.get('therapistId')?.value) !== therapistId ||
        String(assignment.get('therapyId')?.value) !== therapyId
      ) return;

      const sessions = this.getSelectedSessions(assignment);
      if (!sessions.includes(sessionId)) {
        sessions.push(sessionId);
        this.setSelectedSessions(assignment, sessions);
      }
    });
  }

  private isCurrentPatientSchedule(schedule: ScheduleAvailabilityRecord): boolean {
    const schedulePatientId = schedule.contract?.patient?.id ?? schedule.patientId;
    const scheduleContractId = schedule.contract?.id ?? schedule.contractId;

    return Boolean(
      (this.patientId && schedulePatientId && String(schedulePatientId) === String(this.patientId)) ||
      (this.contractId && scheduleContractId && String(scheduleContractId) === String(this.contractId))
    );
  }

  private getTherapistSessions(therapist: Therapist): string[] {
    const therapistWithSessions = therapist as Therapist & { sessions?: unknown };
    const configuredSessions = therapistWithSessions.sessions ??
      therapist.sessionsId ??
      therapist.session ??
      [];
    const sessions = typeof configuredSessions === 'string'
      ? configuredSessions.split(',')
      : Array.isArray(configuredSessions)
        ? configuredSessions
        : [];

    return [...new Set(
      sessions
        .map(session => this.normalizeSessionId(session))
        .filter((session): session is string => session !== null)
    )];
  }

  private normalizeSessionId(session: unknown): string | null {
    if (typeof session === 'number' || (typeof session === 'string' && /^\d+$/.test(session))) {
      const enumName = SessionIdEnum[Number(session)];
      return typeof enumName === 'string' ? enumName : null;
    }

    const sessionName = String(session ?? '').trim();
    return this.getSessionList().includes(sessionName) ? sessionName : null;
  }

  private getSelectedSessions(assignment: FormGroup): string[] {
    const value = assignment.get('sessions')?.value;
    const sessions = Array.isArray(value) ? value : [];
    return [...new Set(
      sessions
        .map((session: unknown) => this.normalizeSessionId(session))
        .filter((session: string | null): session is string => session !== null)
    )];
  }

  private setSelectedSessions(assignment: FormGroup, sessions: string[]): void {
    assignment.setControl(
      'sessions',
      this.fb.array([...new Set(sessions)].map(session => this.fb.control(session)))
    );
  }

  async saveTherapyInfo(step: any) {
    if (this.therapyInfo.invalid) {
      this.markFormGroupTouched(this.therapyInfo);
      return; 
    }

    if (!this.patientId) {
      this.snackBar.open('Patient not created yet. Complete basic info first.', 'Fechar', { duration: 3000 });
      return;
    }

    if (!this.contractId) {
      this.snackBar.open('Contract not created yet. Complete agreement info first.', 'Fechar', { duration: 3000 });
      return;
    }
    const payload: any =  this.assignments.value.map((a: any) => ({
        therapy: a.therapyId,
        therapist: a.therapistId,
        sessionList: a.sessions.join(";")
      }));
      
    this.sending = true;
    try {
      await firstValueFrom(this.scheduleService.setRegisterAppointment(this.contractId, payload));
      step.next();
    } catch (err: any) {
      console.error('Error saving therapy info', err);
      const msg = err?.error?.message || err?.message || 'Erro ao salvar';
      this.notification.showError('Erro ao salvar informações de terapia: ' + msg);
    } finally {
      this.sending = false;
    }
      
  }

  getSessionList(): string[] {
    return Object.keys(SessionIdEnum).filter(k => isNaN(Number(k)));
  }

  getSessionTime(sessionId: SessionIdEnum | string): string {
    const sessionKey = typeof sessionId === 'number'
      ? SessionIdEnum[sessionId]
      : /^\d+$/.test(sessionId)
        ? SessionIdEnum[Number(sessionId)]
        : sessionId;
    const time = sessionKey?.split('_').pop();

    return time && /^\d{4}$/.test(time)
      ? `${time.slice(0, 2)}:${time.slice(2)}`
      : '';
  }

  getAssignmentSessions(assignIdx: number): string[] {
    const assignment = this.assignments.at(assignIdx);
    return assignment instanceof FormGroup ? this.getSelectedSessions(assignment) : [];
  }

  getSessionLabel(sessionId: string): string {
    const [day] = sessionId.split('_');
    const dayLabels: Record<string, string> = {
      SEG: 'Segunda-feira',
      TER: 'Terça-feira',
      QUA: 'Quarta-feira',
      QUI: 'Quinta-feira',
      SEX: 'Sexta-feira',
      SAB: 'Sábado'
    };
    const time = this.getSessionTime(sessionId);
    return time ? `${dayLabels[day] ?? day}, ${time}` : sessionId;
  }

  getTherapyName(therapyId: unknown): string {
    return this.therapies.find(therapy => String(therapy.id) === String(therapyId))?.name
      ?? 'Terapia não informada';
  }

  getTherapistName(therapistId: unknown): string {
    return this.therapists.find(therapist => String(therapist.id) === String(therapistId))?.name
      ?? 'Terapeuta não informado';
  }

  getHealthPlanName(healthPlanId: unknown): string {
    return this.healthPlans.find(plan => String(plan.id) === String(healthPlanId))?.name
      ?? 'Plano não informado';
  }

  getModalityName(modalityId: unknown): string {
    return this.modalityList.find(modality =>
      String(modality.id) === String(modalityId) || modality.name === modalityId
    )?.name ?? 'Modalidade não informada';
  }

  allowMultipleTherapies(): boolean {
    const hasPlan = this.agreementInfo.get('hasHealthPlan')?.value;
    const modalityId = this.agreementInfo.get('modalityId')?.value;
    return !!hasPlan || modalityId === 'Multidisciplinar';
  }

  private loadHealthPlans() {
    this.loadingHealthPlans = true;
    this.healthPlanService.getAll().subscribe({
      next: (data: any) => { this.healthPlans = data || []; this.loadingHealthPlans = false; },
      error: (err) => { console.error('Error loading health plans', err); this.loadingHealthPlans = false; this.notification.showError('Erro ao carregar planos de saúde: ' + (err?.message || err)); }
    });
  }

  private loadModalitiyList() {
    this.loadingModalitiyList = true;
    this.modalistyService.getAll().subscribe({
      next: (data: any) => { this.modalityList = data || []; this.loadingModalitiyList = false; },
      error: (err) => { console.error('Error loading modalities', err); this.loadingModalitiyList = false; this.notification.showError('Erro ao carregar modalidades: ' + (err?.message || err)); }
    });   
  }

  formatCpfInput(event: Event) {
    const input = event.target as HTMLInputElement;
    const onlyDigits = input.value.replace(/\D/g, '').slice(0,11);
    const formatted = this.formatCpf(onlyDigits);
    this.basicInfo.get('cpf')?.setValue(formatted, { emitEvent: false });
  }
  
  formatCpf(cpf: string): string {

    let formatted = cpf.length == 10? 0+cpf :  cpf;

    if (cpf.length > 9) {
      formatted = formatted.replace(/(\d{3})(\d{3})(\d{3})(\d{0,2})/, '$1.$2.$3-$4');
    } else if (cpf.length > 6) {
      formatted = formatted.replace(/(\d{3})(\d{3})(\d{0,3})/, '$1.$2.$3');
    } else if (cpf.length > 3) {
      formatted = formatted.replace(/(\d{3})(\d{0,3})/, '$1.$2');
    }

    return formatted;
  }

  formatCpfInputGuardian(index: number, event: Event) {
    const input = event.target as HTMLInputElement;
    if(input.value.length < 11)
      return;
    const onlyDigits = input.value.replace(/\D/g, '').slice(0,11);
    const formatted = this.formatCpf(onlyDigits);
    const control = this.guardians.at(index);
    control.get('cpf')?.setValue(formatted, { emitEvent: false });
    if (this.validateCPF(formatted)) {
      this.checkGuardianByCpf(index);
    }
  }

  formatCepInput(event: Event) {
    const input = event.target as HTMLInputElement;
    const onlyDigits = input.value.replace(/\D/g, '').slice(0,8);
    let formatted = onlyDigits;
    if (onlyDigits.length > 5) {
      formatted = onlyDigits.replace(/(\d{5})(\d{0,3})/, '$1-$2');
    }
    this.basicInfo.get('cep')?.setValue(formatted, { emitEvent: false });
  }

  formatTelephoneInput(event: Event) {
    const input = event.target as HTMLInputElement;
    const onlyDigits = input.value.replace(/\D/g, '').slice(0,11);
    let formatted = this.formatTelephone(onlyDigits);
    this.basicInfo.get('phoneNumber')?.setValue(formatted, { emitEvent: false });
  }

  formatTelephone(telephone: string): string {
    const onlyDigits = telephone.replace(/\D/g, '').slice(0,11);
    let formatted = onlyDigits;    
    if (onlyDigits.length > 10) {
      formatted = onlyDigits.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3');
    }   
    else if (onlyDigits.length > 5) {
      formatted = onlyDigits.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
    } else if (onlyDigits.length > 2) {
      formatted = onlyDigits.replace(/(\d{2})(\d{0,5})/, '($1) $2');
    }
    return formatted;
  }

  async checkGuardianByCpf(index: number) {
    const control = this.guardians.at(index);
    const cpfRaw = control.get('cpf')?.value || '';
    const cpfDigits = (cpfRaw || '').replace(/\D/g, '');
    if (!this.validateCPF(cpfRaw)) {
      control.get('cpf')?.setErrors({ invalidCpf: true });
      return;
    }
    control.get('loading')?.setValue(true);
    try {
      // First try the guardians endpoint
      const guardianResult: any = await firstValueFrom(this.guardiansService.getByCpf(cpfDigits));
      if (guardianResult) {
        control.get('name')?.setValue(guardianResult.name || '');
        control.get('id')?.setValue(guardianResult.id || guardianResult._id || '');
        control.get('name')?.disable({ emitEvent: false });
        control.get('exists')?.setValue(true);
        control.get('name')?.clearValidators();
      } else {
      //  // fallback to patient lookup
      //  const patientResult: any = await firstValueFrom(this.patientService.getByDocument(cpfDigits));
      //  if (patientResult) {
      //    const fullName = (patientResult.firstName ? patientResult.firstName : '') + (patientResult.lastName ? (' ' + patientResult.lastName) : '');
      //    control.get('name')?.setValue(fullName || patientResult.name || '');
      //    control.get('name')?.disable({ emitEvent: false });
      //    control.get('exists')?.setValue(true);
      //    control.get('name')?.clearValidators();
      //  } else {
      //    control.get('exists')?.setValue(false);
      //    control.get('name')?.enable({ emitEvent: false });
      //    control.get('name')?.setValidators([Validators.required]);
      //    control.get('name')?.updateValueAndValidity();
      //  }
      }
    } catch (err) {
      console.error('Error checking guardian by CPF', err);
      control.get('exists')?.setValue(false);
      control.get('name')?.enable({ emitEvent: false });
      control.get('name')?.setValidators([Validators.required]);
      control.get('name')?.updateValueAndValidity();
    } finally {
      control.get('loading')?.setValue(false);
    }
  }

  async onGuardianNameBlur(index: number) {
    const control = this.guardians.at(index);
    const name = control.get('name')?.value || '';
    const cpfRaw = control.get('cpf')?.value || '';
    const cpfDigits = (cpfRaw || '').replace(/\D/g, '');
    if (!name || !this.validateCPF(cpfRaw)) return;
    control.get('loading')?.setValue(true);
    try {
      const existingId = control.get('id')?.value;
      let result: any;
      if (existingId) {
        result = await firstValueFrom(this.guardiansService.update(existingId, { name, cpf: cpfDigits, phoneNumber: control.get('phoneNumber')?.value }));
      } else {
        result = await firstValueFrom(this.guardiansService.save({ name, cpf: cpfDigits, phoneNumber: control.get('phoneNumber')?.value } as any));
      }
      if (result) {
        // ensure form control reflects saved guardian
        control.patchValue({
          id: result.id || result._id || control.get('id')?.value,
          cpf: result.cpf || cpfDigits || control.get('cpf')?.value,
          name: result.name || name,
          phoneNumber: result.phoneNumber || control.get('phoneNumber')?.value,
          exists: true
        }, { emitEvent: false });
        control.get('name')?.disable({ emitEvent: false });
        control.get('name')?.clearValidators();
      }
    } catch (err) {
      console.error('Error saving guardian', err);
      this.snackBar.open('Erro ao salvar responsável', 'Fechar', { duration: 3000 });
    } finally {
      control.get('loading')?.setValue(false);
    }
  }

  private validateCPF(cpfRaw: string): boolean {
    const cpf = (cpfRaw || '').replace(/\D/g, '');
    if (!cpf || cpf.length !== 11) return false;
    if (/^(\d)\1+$/.test(cpf)) return false;
    const digits = cpf.split('').map(d => parseInt(d, 10));
    const calc = (len: number) => {
      let sum = 0;
      for (let i = 0; i < len; i++) {
        sum += digits[i] * (len + 1 - i);
      }
      const res = (sum * 10) % 11;
      return res === 10 ? 0 : res;
    };
    const v1 = calc(9);
    const v2 = calc(10);
    return v1 === digits[9] && v2 === digits[10];
  }

  async saveBasicInfo(step: any) {
    if (this.basicInfo.invalid) {
      this.markFormGroupTouched(this.basicInfo);
      return;
    }

    const cpfValue = this.basicInfo.get('cpf')?.value || '';
    if (!this.validateCPF(cpfValue)) {
      this.basicInfo.get('cpf')?.setErrors({ invalidCpf: true });
      this.snackBar.open('CPF inválido', 'Fechar', { duration: 3000 });
      return;
    }

    const payload: any = {
      id: this.patientId || "",
      firstName: this.basicInfo.value.firstName,
      document: (this.basicInfo.value.cpf || '').replace(/\D/g, ''),
      phoneNumber: this.basicInfo.value.phoneNumber,
      email: this.basicInfo.value.email,
      guardians: (this.basicInfo.value.guardians || []).map((r: any) => ({
        id: r.id || r._id || undefined,
        cpf: (r.cpf || '').toString().replace(/\D/g, ''),
        name: r.name,
        phoneNumber: r.phoneNumber || undefined
      })),
     // cep: this.basicInfo.value.cep
    };

    this.sending = true;
    try {
      //if (!this.patientId) {
      if (true) {
        const created: any = await firstValueFrom(this.patientService.create(payload));
        if (created && (created as any).id) {
          this.patientId = (created as any).id;
        }
      } else {
       // await firstValueFrom(this.patientService.update(this.patientId, payload));
      }
      this.notification.showSuccess('Informações básicas salvas com sucesso');
      step.next();
    } catch (err: any) {
      console.error('Error saving basic info', err);
      const msg = err?.error?.message || err?.message || 'Erro ao salvar';
      this.notification.showError('Erro ao salvar informações básicas: ' + msg);
    } finally {
      this.sending = false;
    }
  }

  async saveAgreementInfo(step: any) {
    if (this.agreementInfo.invalid) {
      this.markFormGroupTouched(this.agreementInfo);
      return;
    }

    const values = this.agreementInfo.value;

    const payload: any = {};
    if (values.hasHealthPlan) {
      payload.planCode = values.healthPlanId;
    } else {
      payload.modality = values.modalityId;
    }

    if (!this.patientId) {
      this.snackBar.open('Patient not created yet. Complete basic info first.', 'Fechar', { duration: 3000 });
      return;
    }

    this.sending = true;
    try {
      const result: any = await firstValueFrom( values.hasHealthPlan ? this.contractService.setPlan(this.patientId, payload) : this.contractService.setModality(this.patientId, payload));
      if (result) {
        this.contractId = result.id || result._id || result.contractId || this.contractId;
      }
      if (this.contractId) {
        this.loadInactiveSchedules(this.contractId);
      }
      this.notification.showSuccess('Informação de contrato salva com sucesso');
      step.next();
    } catch (err: any) {
      console.error('Error saving agreement info', err);
      const msg = err?.error?.message || err?.message || 'Erro ao salvar';
      this.notification.showError('Erro ao salvar informação de contrato: ' + msg);
    } finally {
      this.sending = false;
    }
  }

  private markFormGroupTouched(formGroup: FormGroup) {
    Object.values(formGroup.controls).forEach(control => {
      control.markAsTouched();
    });
  }

  cancel() {
    this.router.navigate(['/patient']);
  }
}
