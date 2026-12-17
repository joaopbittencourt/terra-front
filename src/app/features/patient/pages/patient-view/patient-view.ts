import { Component, OnInit, OnDestroy, inject } from '@angular/core';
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
import { ActivatedRoute, Router } from '@angular/router';

import { PatientService } from '../../../../shared/services/patient.service';
import { TherapyService } from '../../../../shared/services/therapy.service';
import { TherapistService } from '../../../../shared/services/therapist.service';
import { ContractService } from '../../../../shared/services/contract.service';
import { SessionIdEnum } from '../../../../shared/data/session-id.enum';
import { GuardiansService } from '../../../../shared/services/guardians.service';
import { ScheduleService } from '../../../../shared/services/schedule.service';
import { firstValueFrom, Subscription } from 'rxjs';
import { Schedule } from '../../../../shared/data/schedule.interface';
import { ScheduleStatusEnum } from '../../../../shared/enum/scheduleStatusEnum';
import { Therapist } from '../../../../shared/data/therapist.interface';
import { Therapy } from '../../../../shared/data/therapy.interface';
import {MatGridListModule} from '@angular/material/grid-list';
import { Session } from '../../../../shared/data/session.interface';
import { Patient } from '../../../../shared/data/patient.interface';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatRippleModule } from '@angular/material/core';
import { Contract } from '../../../../shared/data/contract.interface';
import { Guardian } from '../../../../shared/data/guardian.interface';
import { healthInsurance } from '../../../../shared/data/health-plan.interface';
import { MatCardModule } from "@angular/material/card";
import { PatientModel } from '../../../../shared/data/patient.model';
import { SessionService } from '../../../../shared/services/session.service';
import { SessionDTO } from '../../../../shared/data/session-dto.interface';
import { C } from '@angular/cdk/keycodes';
import { CpfPipe } from "../../../../shared/pipes/cpf-pipe";
import { PhoneNumberPipe } from '../../../../shared/pipes/phone-number-pipe';
import { NotificationService } from '../../../../services/notification/notification';
import { AuthenticationService } from '../../../../services/authentication.service';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { DepositDTO } from '../../../../shared/data/deposit.dto.interface';
import { ReceiveDepositService } from '../../../../shared/services/receive-deposit.service';
import { ParticularPaymentDialogComponent } from './particular-payment-dialog';
import { ScheduleReallocationDialogComponent } from '../schedule-reallocation-form/schedule-reallocation-form';

@Component({
  selector: 'app-patient-view',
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
    MatGridListModule,
    MatExpansionModule,
    MatRippleModule,
    // new
    MatCheckboxModule,
    MatDividerModule,
    MatCardModule,
    MatDialogModule,
    CpfPipe,
    PhoneNumberPipe
    
 
],
  templateUrl: './patient-view.html',
    
  styleUrls: ['./patient-view.css']
})
export class PatientViewComponent implements OnInit {
  private notification = inject(NotificationService);
  private readonly auth = inject(AuthenticationService);
  readonly canManagePatients = this.auth.hasRoles(['ROLE_ADMIN', 'ROLE_RECEPTIONIST', 'ROLE_ADMINASSISTANT']);

  therapies: any[] = [];
  therapists: any[] = [];

  sending = false;
  patientId: string = "";
  contractId: string | null = null;
  patientSessions: SessionDTO[] = [];
  patientSchedules: Schedule[] = [];
  patient: Patient | null = null;
  contract: Contract = new Object() as Contract;
  guardianList: Guardian[] = [];
  healthInsurance: healthInsurance | null = null;
  therapyList: Therapy[] = [];
  therapistList: Therapist[] = [];

  loadingSessions = false;
  loadingSchedules = false;
  private scheduleSub?: Subscription;
  private patientSub?: Subscription;
  private sessionSub?: Subscription;
  healthInsurances: any[] = [];
  loadinghealthInsurances = false;

  constructor(
    private fb: FormBuilder,
    private patientService: PatientService,
    private guardiansService: GuardiansService,
    private therapyService: TherapyService,
    private therapistService: TherapistService,
    private contractService: ContractService,
    private scheduleService: ScheduleService,
    private sessionService: SessionService,
    private receiveDepositService: ReceiveDepositService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private router: Router,
    private activeRoute: ActivatedRoute
  ) {
   
    
  }

  ngOnInit(): void {
    // try to load sessions for this patient/contract
    this.patientId = this.activeRoute.snapshot.paramMap.get('id')!;
    this.loadPatientSessions();
  }

  private loadPatientSessions(): void {
    // If we don't have a contractId but have patientId, try to retrieve contract
    if (this.patientId) {
      this.loadingSessions = true;
      this.patientSub?.unsubscribe();
      this.patientSub = this.patientService.getById(this.patientId).subscribe({
        next: (data: any) => {
          this.loadingSessions = false;
          this.patient = data || new Object();
          this.guardianList = data.guardians || [];
          this.contract = data.contract || null;

          this.healthInsurance = data.healthInsurance || null;
          this.loadContractActive(this.patientId);
        },
        error: (err) => {
            console.error('Error loading contracts for patient', err);
            this.loadingSessions = false;
            this.patientSessions = [];
            this.notification.showError('Erro ao carregar dados do paciente: ' + (err?.message || err));
        }
      });
    }
  }
  private loadPatientSchedulesByContract(contractId: string): void {
    this.loadingSchedules = true;
    this.scheduleSub?.unsubscribe();
    this.scheduleSub = this.scheduleService.getAllByContract(contractId).subscribe({
      next: (scheduleList: Schedule[]) => {
        this.patientSchedules = scheduleList.filter(
          schedule => schedule.scheduleStatusEnum !== ScheduleStatusEnum.CANCELLED
        );
        this.loadingSchedules = false;
      },
      error: (err) => {
        console.error('Error loading schedules for contract', err);
        this.loadingSchedules = false;
        this.patientSchedules = [];
        this.notification.showError('Erro ao carregar agendamentos do contrato: ' + (err?.message || err));
      }
    });
  }

  openScheduleReallocation(schedule: Schedule): void {
    if (!this.canManagePatients) return;

    if (!schedule.id || !schedule.therapy?.id) {
      this.notification.showError('Não foi possível identificar o agendamento ou a terapia.');
      return;
    }

    this.dialog.open<ScheduleReallocationDialogComponent, Schedule, boolean>(
      ScheduleReallocationDialogComponent,
      { width: '520px', maxWidth: '95vw', data: schedule }
    ).afterClosed().subscribe(reallocated => {
      if (!reallocated) return;
      this.notification.showSuccess('Agendamento realocado com sucesso.');
      if (this.contractId) {
        this.loadPatientSchedulesByContract(this.contractId);
      }
    });
  }

  cancelSchedule(schedule: Schedule): void {
    if (!this.canManagePatients || !schedule.id) return;
    if (!window.confirm('Deseja cancelar este agendamento?')) return;

    this.scheduleService.cancelScheduleSupensed(String(schedule.id)).subscribe({
      next: () => {
        this.notification.showSuccess('Agendamento cancelado com sucesso.');
        if (this.contractId) {
          this.loadPatientSchedulesByContract(this.contractId);
        }
      },
      error: error => console.error('Error canceling schedule:', error)
    });
  }

  getScheduleStatusLabel(schedule: Schedule): string {
    switch (schedule.scheduleStatusEnum) {
      case ScheduleStatusEnum.ACTIVE:
        return 'Ativo';
      case ScheduleStatusEnum.SUSPENDEDTHERAPHY:
        return 'Suspenso';
      case ScheduleStatusEnum.CANCELLED:
        return 'Cancelado';
      default:
        return 'Desconhecido';
    }
  }

  private loadContractActive(patientId: string): void {
    this.loadingSessions = true;
    this.contractService.getByPatient(patientId).subscribe({
      next: (data: any) => {
        this.loadingSessions = false;
        if (data.length > 0) {
          const c: Contract = data[0];
          this.contract = c;
          const contractId = c.id.toString();
          this.contractId = contractId;

          this.healthInsurance = this.contract.healthInsurance || null;

          this.fetchSessionsByContract(contractId);
          this.loadPatientSchedulesByContract(contractId);
        } else {
          this.patientSessions = [];
        }
      },
      error: (err) => {
        console.error('Error loading contracts for patient', err);
        this.loadingSessions = false;
        this.patientSessions = [];
        this.notification.showError('Erro ao carregar contrato do paciente: ' + (err?.message || err));
      }
    }); 
  }

  

  private fetchSessionsByContract(contractId: string): void {
    this.loadingSessions = true;
    this.sessionSub?.unsubscribe();
    this.sessionSub = this.sessionService.getAllByContract(contractId).subscribe({
      next: (sessionList: SessionDTO[]) => {
        this.therapyList = sessionList.filter((t: SessionDTO, index, arr) => arr.findIndex((item: SessionDTO) => item.therapy.id === t.therapy.id) === index).map((s: SessionDTO) => s.therapy);
        this.therapistList = sessionList.filter((t: SessionDTO, index, arr) => arr.findIndex((item: SessionDTO) => item.therapist.id === t.therapist.id) === index).map((s: SessionDTO) => s.therapist) || [];
        sessionList.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        this.patientSessions = sessionList;
        this.loadingSessions = false;
      },
      error: (err: any) => {
        console.error('Error loading schedules', err);
        this.loadingSessions = false;
        this.patientSessions = [];
        this.notification.showError('Erro ao carregar agendamentos: ' + (err?.message || err));
      }
    });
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

  ngOnDestroy(): void {
    this.scheduleSub?.unsubscribe();
    this.patientSub?.unsubscribe();
  }

  private markFormGroupTouched(formGroup: FormGroup) {
    Object.values(formGroup.controls).forEach(control => {
      control.markAsTouched();
    });
  }

  cancel() {
    this.router.navigate(['/patient']);
  }

  openParticularPayment(): void {
    if (!this.canManagePatients) return;

    if (!this.contract?.id) {
      this.notification.showError('Não há contrato ativo para registrar o pagamento.');
      return;
    }

    this.dialog.open<ParticularPaymentDialogComponent, Contract, DepositDTO>(
      ParticularPaymentDialogComponent,
      {
        width: '500px',
        maxWidth: '95vw',
        data: this.contract
      }
    ).afterClosed().subscribe(payload => {
      if (!payload) return;

      this.sending = true;
      this.receiveDepositService.registerMovimentInputOf(payload).subscribe({
        next: () => {
          this.sending = false;
          this.notification.showSuccess('Pagamento particular registrado com sucesso.');
        },
        error: error => {
          this.sending = false;
          this.notification.showError('Erro ao registrar pagamento: ' + (error?.message || error));
        }
      });
    });
  }
}
