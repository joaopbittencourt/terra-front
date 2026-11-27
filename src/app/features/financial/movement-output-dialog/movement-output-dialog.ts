import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { PaymentDTO } from '../../../shared/data/payment.dto.interface';
import { BankAccount } from '../../../shared/data/bankaccount.model';
import { CategoryPaymentEnum } from '../../../shared/enum/categoryPaymentEnum';
import { PaymentMethodEnum } from '../../../shared/enum/paymentMethodEnum';
import { NotificationService } from '../../../services/notification/notification';
import { BankAccountService } from '../../../shared/services/bank-account.service';

const COMPANY_CASH = 'COMPANY_CASH';

@Component({
  selector: 'app-movement-output-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule
  ],
  templateUrl: './movement-output-dialog.html',
  styleUrl: './movement-output-dialog.css'
})
export class MovementOutputDialogComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<MovementOutputDialogComponent>);
  private readonly bankAccountService = inject(BankAccountService);
  private readonly notification = inject(NotificationService);

  readonly form = this.formBuilder.group({
    value: [null as number | null, [Validators.required, Validators.min(0.01)]],
    description: ['', [Validators.required, Validators.pattern(/\S/)]],
    paymentMethodEnum: [PaymentMethodEnum.PIX, Validators.required],
    categoryPaymentEnum: [CategoryPaymentEnum.BUSINESSPARTNER, Validators.required],
    bankAccountId: [COMPANY_CASH, Validators.required],
    therapistMonthlyClosingId: ['']
  });

  readonly paymentMethods = [
    { value: PaymentMethodEnum.PIX, label: 'Pix' },
    { value: PaymentMethodEnum.CREDTIT, label: 'Crédito' },
    { value: PaymentMethodEnum.DEBTED, label: 'Débito' },
    { value: PaymentMethodEnum.MONEY, label: 'Dinheiro' }
  ];

  readonly categories = [
    { value: CategoryPaymentEnum.THERAPIST, label: 'Terapeuta' },
    { value: CategoryPaymentEnum.BUSINESSPARTNER, label: 'Parceiro comercial' },
    { value: CategoryPaymentEnum.LOAN, label: 'Empréstimo' },
    { value: CategoryPaymentEnum.CREDTIT, label: 'Crédito' },
    { value: CategoryPaymentEnum.LEGALDEPARTMENT, label: 'Jurídico' },
    { value: CategoryPaymentEnum.EDUCATION, label: 'Educação' },
    { value: CategoryPaymentEnum.WATHER, label: 'Água' },
    { value: CategoryPaymentEnum.ENERGY, label: 'Energia' },
    { value: CategoryPaymentEnum.CONTABLITY, label: 'Contabilidade' },
    { value: CategoryPaymentEnum.WITHDRAWAL, label: 'Retirada' }
  ];

  bankAccounts: BankAccount[] = [];

  ngOnInit(): void {
    this.bankAccountService.getAll().subscribe({
      next: accounts => this.bankAccounts = accounts ?? [],
      error: error => this.notification.showError(
        'Erro ao carregar contas bancárias: ' + (error?.message || error)
      )
    });
  }

  accountId(account: BankAccount): string {
    return String(account.id);
  }

  constructor() {
    this.form.controls.categoryPaymentEnum.valueChanges.subscribe(category => {
      const closingId = this.form.controls.therapistMonthlyClosingId;
      if (category === CategoryPaymentEnum.THERAPIST) {
        closingId.addValidators(Validators.required);
      } else {
        closingId.clearValidators();
        closingId.setValue('');
      }
      closingId.updateValueAndValidity();
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const formValue = this.form.getRawValue();
    const isTherapistPayment = formValue.categoryPaymentEnum === CategoryPaymentEnum.THERAPIST;
    const bankAccount = formValue.bankAccountId === COMPANY_CASH
      ? undefined
      : this.bankAccounts.find(account => String(account.id) === formValue.bankAccountId);

    if (formValue.bankAccountId !== COMPANY_CASH && !bankAccount) {
      this.form.controls.bankAccountId.setErrors({ unavailable: true });
      return;
    }

    const payload: PaymentDTO = {
      value: formValue.value!,
      description: formValue.description!.trim(),
      paymentMethodEnum: formValue.paymentMethodEnum!,
      categoryPaymentEnum: formValue.categoryPaymentEnum!,
      ...(bankAccount ? { bankAccount } : {}),
      ...(isTherapistPayment
        ? { therapistMonthlyClosing: { id: formValue.therapistMonthlyClosingId!.trim() } }
        : {})
    };

    this.dialogRef.close(payload);
  }

  cancel(): void {
    this.dialogRef.close();
  }
}
