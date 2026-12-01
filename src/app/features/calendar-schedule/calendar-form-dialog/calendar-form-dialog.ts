import { Component, Inject, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatCardModule } from '@angular/material/card';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';

import { ScheduleService } from '../../../shared/services/schedule.service';
import { Schedule } from '../../../shared/data/schedule.interface';
import { SessionIdEnum } from '../../../shared/data/session-id.enum';

interface DialogData {
  mode: 'create' | 'edit';
  schedule?: Schedule;
}

@Component({
  selector: 'app-calendar-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatCardModule,
    MatSlideToggleModule
  ],
  templateUrl: './calendar-form-dialog.html',
  styleUrl: './calendar-form-dialog.css'
})
export class CalendarFormDialogComponent {
  private readonly scheduleService = inject(ScheduleService);
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<CalendarFormDialogComponent>);

  @Inject(MAT_DIALOG_DATA) data: DialogData | undefined;

  form: FormGroup;
  isSubmitting = false;

  // SessionIdEnum options for time slots
  sessionIdOptions: { value: string; label: string }[] = this.generateSessionIdOptions();

  constructor() {
    this.form = this.fb.group({
      date: ['', Validators.required],
      sessionId: ['', Validators.required],
      contract: ['', Validators.required],
      patient: ['', Validators.required],
      therapist: ['', Validators.required],
      therapy: ['', Validators.required],
      status: [true, Validators.required]
    });

    if (this.data?.mode === 'edit' && this.data.schedule) {
      this.populateForm(this.data.schedule);
    }
  }

  private populateForm(schedule: Schedule): void {
    this.form.patchValue({
      date: new Date(schedule.date),
      sessionIdEnum: schedule.sessionIdEnum,
      contract: schedule.contract.id,
      patient: schedule.contract.patient.id,
      therapist: schedule.therapist.id,
      therapy: schedule.therapy.id,
      scheduleStatusEnum: schedule.scheduleStatusEnum
    });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      return;
    }

    this.isSubmitting = true;

    const formValue = this.form.value;
    const scheduleData: Partial<Schedule> = {
      date: new Date(formValue.date),
      sessionIdEnum: formValue.sessionIdEnum,
      scheduleStatusEnum: formValue.scheduleStatusEnum
      // Note: contract, patient, team, discipline would be mapped to their full objects
      // In a real scenario, you'd fetch these by ID from the backend
    };

    if (this.data?.mode === 'create') {
      this.scheduleService.create(scheduleData as Schedule).subscribe({
        next: () => {
          this.isSubmitting = false;
          this.dialogRef.close(true);
        },
        error: (err) => {
          console.error('Error creating schedule:', err);
          this.isSubmitting = false;
        }
      });
    } else if (this.data?.mode === 'edit' && this.data.schedule?.id) {
      this.scheduleService.update(this.data.schedule.id, scheduleData).subscribe({
        next: () => {
          this.isSubmitting = false;
          this.dialogRef.close(true);
        },
        error: (err) => {
          console.error('Error updating schedule:', err);
          this.isSubmitting = false;
        }
      });
    }
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  private generateSessionIdOptions(): { value: string; label: string }[] {
    const options: { value: string; label: string }[] = [];

    Object.keys(SessionIdEnum).forEach(key => {
      if (!isNaN(Number(SessionIdEnum[key as any]))) {
        const label = this.formatSessionIdLabel(key);
        options.push({
          value: key,
          label
        });
      }
    });

    return options;
  }

  private formatSessionIdLabel(sessionId: string): string {
    // Format like "SEG_0800" to "Segunda-feira 08:00"
    const dayMap: { [key: string]: string } = {
      'SEG': 'Segunda-feira',
      'TER': 'Terça-feira',
      'QUA': 'Quarta-feira',
      'QUI': 'Quinta-feira',
      'SEX': 'Sexta-feira',
      'SAB': 'Sábado'
    };

    const parts = sessionId.split('_');
    const day = dayMap[parts[0]] || parts[0];
    const time = parts[1] ? parts[1].substring(0, 2) + ':' + parts[1].substring(2) : '';

    return `${day} - ${time}`;
  }
}
