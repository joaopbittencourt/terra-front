import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Contract } from '../../../../shared/data/contract.interface';
import { DepositDTO } from '../../../../shared/data/deposit.dto.interface';
import { CategoryRecebimentEnum } from '../../../../shared/enum/categoryRecebimentEnum';
import { PaymentMethodEnum } from '../../../../shared/enum/paymentMethodEnum';
import { BankAccount } from '../../../../shared/data/bankaccount.model';
import { BankAccountService } from '../../../../shared/services/bank-account.service';
import { NotificationService } from '../../../../services/notification/notification';

const COMPANY_CASH = 'COMPANY_CASH';

@Component({
  selector: 'app-particular-payment-dialog',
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
  template: `
    <h2 mat-dialog-title>Registrar pagamento particular</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="payment-form">
        <mat-form-field appearance="outline">
          <mat-label>Valor</mat-label>
          <input matInput type="number" min="0.01" step="0.01" formControlName="value">
          <span matTextPrefix>R$&nbsp;</span>
          @if (form.controls.value.hasError('required') || form.controls.value.hasError('min')) {
            <mat-error>Informe um valor maior que zero.</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Descrição</mat-label>
          <input matInput formControlName="description" maxlength="250">
          @if (form.controls.description.invalid && form.controls.description.touched) {
            <mat-error>Informe uma descrição.</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Forma de pagamento</mat-label>
          <mat-select formControlName="paymentMethodEnum">
            @for (method of paymentMethods; track method.value) {
              <mat-option [value]="method.value">{{ method.label }}</mat-option>
            }
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline">
          <mat-label>Conta que recebeu o pagamento</mat-label>
          <mat-select formControlName="bankAccountId">
            <mat-option value="" disabled>Selecione uma conta</mat-option>
            <mat-option [value]="companyCash">Caixa da empresa</mat-option>
            @for (account of bankAccounts; track account.id) {
              <mat-option [value]="accountId(account)">
                {{ account.bank }} — {{ account.accountNumber }}
              </mat-option>
            }
          </mat-select>
          @if (form.controls.bankAccountId.hasError('unavailable')) {
            <mat-error>A conta bancária selecionada não está disponível.</mat-error>
          } @else if (form.controls.bankAccountId.hasError('required') && form.controls.bankAccountId.touched) {
            <mat-error>Selecione a conta que recebeu o pagamento.</mat-error>
          }
        </mat-form-field>
        </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button type="button" (click)="cancel()">Cancelar</button>
        <button mat-raised-button color="primary" type="submit">Registrar pagamento</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: [`
    .payment-form {
      display: grid;
      gap: 8px;
      min-width: min(420px, calc(100vw - 80px));
      padding-top: 8px;
    }

    mat-form-field {
      width: 100%;
    }

    @media (max-width: 600px) {
      .payment-form {
        min-width: 0;
      }
    }
  `]
})
export class ParticularPaymentDialogComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<ParticularPaymentDialogComponent>);
  private readonly contract = inject<Contract>(MAT_DIALOG_DATA);
  private readonly bankAccountService = inject(BankAccountService);
  private readonly notification = inject(NotificationService);

  readonly companyCash = COMPANY_CASH;

  readonly form = this.formBuilder.group({
    value: [null as number | null, [Validators.required, Validators.min(0.01)]],
    description: ['', [Validators.required, Validators.pattern(/\S/)]],
    paymentMethodEnum: [PaymentMethodEnum.PIX, Validators.required],
    bankAccountId: ['', Validators.required]
  });

  bankAccounts: BankAccount[] = [];

  readonly paymentMethods = [
    { value: PaymentMethodEnum.PIX, label: 'Pix' },
    { value: PaymentMethodEnum.CREDTIT, label: 'Crédito' },
    { value: PaymentMethodEnum.DEBTED, label: 'Débito' },
    { value: PaymentMethodEnum.MONEY, label: 'Dinheiro' }
  ];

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

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const formValue = this.form.getRawValue();
    const bankAccount = formValue.bankAccountId === COMPANY_CASH
      ? undefined
      : this.bankAccounts.find(account => String(account.id) === formValue.bankAccountId);

    if (formValue.bankAccountId !== COMPANY_CASH && !bankAccount) {
      this.form.controls.bankAccountId.setErrors({ unavailable: true });
      return;
    }

    const payload: DepositDTO = {
      value: formValue.value!,
      description: formValue.description!.trim(),
      paymentMethodEnum: formValue.paymentMethodEnum!,
      categoryRecebimentEnum: CategoryRecebimentEnum.PARTICULAR,
      ...(bankAccount ? { bankAccount } : {}),
      contract: this.contract
    };

    this.dialogRef.close(payload);
  }

  cancel(): void {
    this.dialogRef.close();
  }
}
