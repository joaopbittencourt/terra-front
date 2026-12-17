import { Component, Inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatRadioModule } from '@angular/material/radio';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { SessionIdEnum } from '../../../../shared/data/session-id.enum';
import { ScheduleReallocationDTO } from '../../../../shared/data/schedule-reallocationDTO.interface';
import { Schedule } from '../../../../shared/data/schedule.interface';
import { Therapist } from '../../../../shared/data/therapist.interface';
import { ScheduleService } from '../../../../shared/services/schedule.service';
import { TherapistService } from '../../../../shared/services/therapist.service';

@Component({
  selector: 'app-schedule-reallocation-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatSelectModule,
    MatRadioModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './schedule-reallocation-form.html',
  styleUrl: './schedule-reallocation-form.css'
})
export class ScheduleReallocationDialogComponent implements OnInit {
  readonly therapistControl = new FormControl<string | null>(null, Validators.required);
  readonly sessionControl = new FormControl<SessionIdEnum | null>(null, Validators.required);

  therapists: Therapist[] = [];
  availableSessions: SessionIdEnum[] = [];
  schedulesOccupad: Schedule[] = [];
  loadingTherapists = false;
  saving = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) readonly schedule: Schedule,
    private readonly dialogRef: MatDialogRef<ScheduleReallocationDialogComponent, boolean>,
    private readonly therapistService: TherapistService,
    private readonly scheduleService: ScheduleService
  ) {}

  get formInvalid(): boolean {
    return this.therapistControl.invalid || this.sessionControl.invalid;
  }

  getTherapistId(therapist: Therapist): string {
    return String(therapist.id);
  }

  isCurrentTherapist(therapist: Therapist): boolean {
    return String(therapist.id) === String(this.schedule.therapist?.id);
  }

  ngOnInit(): void {
    const therapyId = this.schedule.therapy?.id;
    if (!therapyId) return;

    this.loadingTherapists = true;
    this.therapistService.getByTherapy(String(therapyId)).subscribe({
      next: therapists => {
        this.therapists = therapists.filter(therapist => Boolean(therapist.id));
        this.loadingTherapists = false;
      },
      error: () => {
        this.loadingTherapists = false;
      }
    });
  }

  selectTherapist(therapistId: string): void {
    this.sessionControl.reset();
    const therapist = this.therapists.find(item => String(item.id) === therapistId);
    this.scheduleService.getAllActiveSchedulesByTerapist(therapistId).subscribe({
      next: (schedules: Schedule[]) => {
        this.schedulesOccupad = schedules;
        this.availableSessions = therapist
          ? this.removeSessionOcupied(this.schedulesOccupad, this.normalizeSessions(therapist.session?.split(',') ?? []))
          : [];
      }
    });
    
  }

  getSessionLabel(session: SessionIdEnum): string {
    const sessionName = SessionIdEnum[session];
    const [day, time] = sessionName.split('_');
    const dayLabels: Record<string, string> = {
      SEG: 'Segunda-feira',
      TER: 'Terça-feira',
      QUA: 'Quarta-feira',
      QUI: 'Quinta-feira',
      SEX: 'Sexta-feira',
      SAB: 'Sábado'
    };

    return `${dayLabels[day] ?? day}, ${time.slice(0, 2)}:${time.slice(2)}`;
  }

  reallocate(): void {
    const therapistId = this.therapistControl.value;
    const sessionId = this.sessionControl.value;
    const selectedTherapist = this.therapists.find(
      therapist => String(therapist.id) === therapistId
    );

    if (
      this.formInvalid ||
      !this.schedule.id ||
      !this.schedule.therapy?.id ||
      !therapistId ||
      sessionId === null ||
      !selectedTherapist ||
      !this.availableSessions.includes(sessionId)
    ) return;

    const payload: ScheduleReallocationDTO = {
      scheduleId: String(this.schedule.id),
      therapyId: String(this.schedule.therapy.id),
      therapistId: String(selectedTherapist.id),
      sessionIdEnum: SessionIdEnum[sessionId]
    };

    this.saving = true;
    this.scheduleService.reallocationSchedule(payload).subscribe({
      next: () => {
        this.saving = false;
        this.dialogRef.close(true);
      },
      error: () => {
        this.saving = false;
      }
    });
  }

  close(): void {
    this.dialogRef.close(false);
  }

  private removeSessionOcupied(schedules: Schedule[], sessions: SessionIdEnum[]): SessionIdEnum[] {
    return sessions.filter(session =>
      !schedules.some(schedule =>
        this.normalizeSession(schedule.sessionIdEnum) === session
      )
    );
  }

  private normalizeSessions(sessions: Array<SessionIdEnum | string>): SessionIdEnum[] {
    return [...new Set(
      sessions
        .map(session => this.normalizeSession(session))
        .filter((session): session is SessionIdEnum => session !== null)
    )];
  }

  private normalizeSession(session: SessionIdEnum | string): SessionIdEnum | null {
    if (typeof session === 'number') {
      return SessionIdEnum[session] !== undefined ? session : null;
    }

    if (typeof session === 'string') {
      const numericSession = Number(session);
      if (Number.isInteger(numericSession) && SessionIdEnum[numericSession] !== undefined) {
        return numericSession;
      }

      const enumValue = SessionIdEnum[session as keyof typeof SessionIdEnum];
      return typeof enumValue === 'number' ? enumValue : null;
    }

    return null;
  }
}
