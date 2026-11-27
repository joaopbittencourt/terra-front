import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { BankAccountPayload } from '../../../shared/services/bank-account.service';

@Component({
  selector: 'app-bank-account-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule
  ],
  templateUrl: './bank-account-form-dialog.html',
  styleUrl: './bank-account-form-dialog.css'
})
export class BankAccountFormDialogComponent {
  private readonly formBuilder = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<BankAccountFormDialogComponent>);

  readonly form = this.formBuilder.nonNullable.group({
    bank: ['', [Validators.required, Validators.pattern(/\S/)]],
    code: ['', [Validators.required, Validators.pattern(/\S/)]],
    accountNumber: ['', [Validators.required, Validators.pattern(/\S/)]],
    accountHJolder: ['', [Validators.required, Validators.pattern(/\S/)]],
    balance: [0, [Validators.required, Validators.min(0)]],
    limit: [0, [Validators.required, Validators.min(0)]]
  });

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const values = this.form.getRawValue();
    const payload: BankAccountPayload = {
      ...values,
      bank: values.bank.trim(),
      code: values.code.trim(),
      accountNumber: values.accountNumber.trim(),
      accountHJolder: values.accountHJolder.trim()
    };

    this.dialogRef.close(payload);
  }

  cancel(): void {
    this.dialogRef.close();
  }
}
