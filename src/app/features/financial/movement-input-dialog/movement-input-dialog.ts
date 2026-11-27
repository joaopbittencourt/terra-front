import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { DepositDTO } from '../../../shared/data/deposit.dto.interface';
import { BankAccount } from '../../../shared/data/bankaccount.model';
import { healthInsurance } from '../../../shared/data/health-plan.interface';
import { CategoryRecebimentEnum } from '../../../shared/enum/categoryRecebimentEnum';
import { PaymentMethodEnum } from '../../../shared/enum/paymentMethodEnum';
import { NotificationService } from '../../../services/notification/notification';
import { BankAccountService } from '../../../shared/services/bank-account.service';
import { HealthPlanService } from '../../../shared/services/health-plan.service';

const COMPANY_CASH = 'COMPANY_CASH';

@Component({
  selector: 'app-movement-input-dialog',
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
  templateUrl: './movement-input-dialog.html',
  styleUrl: './movement-input-dialog.css'
})
export class MovementInputDialogComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<MovementInputDialogComponent>);
  private readonly healthPlanService = inject(HealthPlanService);
  private readonly bankAccountService = inject(BankAccountService);
  private readonly notification = inject(NotificationService);

  readonly form = this.formBuilder.group({
    value: [null as number | null, [Validators.required, Validators.min(0.01)]],
    description: ['', [Validators.required, Validators.pattern(/\S/)]],
    paymentMethodEnum: [PaymentMethodEnum.PIX, Validators.required],
    categoryRecebimentEnum: [CategoryRecebimentEnum.PARTICULAR, Validators.required],
    bankAccountId: [COMPANY_CASH, Validators.required],
    healthInsuranceId: ['']
  });

  readonly paymentMethods = [
    { value: PaymentMethodEnum.PIX, label: 'Pix' },
    { value: PaymentMethodEnum.CREDTIT, label: 'Crédito' },
    { value: PaymentMethodEnum.DEBTED, label: 'Débito' },
    { value: PaymentMethodEnum.MONEY, label: 'Dinheiro' }
  ];

  readonly categories = [
    { value: CategoryRecebimentEnum.HEALTHINSURANCE, label: 'Convênio' },
    { value: CategoryRecebimentEnum.APORT, label: 'Aporte' },
    { value: CategoryRecebimentEnum.PARTICULAR, label: 'Particular' },
    { value: CategoryRecebimentEnum.LOAN, label: 'Empréstimo' }
  ];

  healthPlans: healthInsurance[] = [];
  bankAccounts: BankAccount[] = [];

  accountId(account: BankAccount): string {
    return String(account.id);
  }

  ngOnInit(): void {
    this.bankAccountService.getAll().subscribe({
      next: accounts => this.bankAccounts = accounts ?? [],
      error: error => this.notification.showError(
        'Erro ao carregar contas bancárias: ' + (error?.message || error)
      )
    });

    this.healthPlanService.getAll().subscribe({
      next: plans => this.healthPlans = plans ?? [],
      error: () => this.healthPlans = []
    });

    this.form.controls.categoryRecebimentEnum.valueChanges.subscribe(category => {
      const healthInsurance = this.form.controls.healthInsuranceId;
      if (category === CategoryRecebimentEnum.HEALTHINSURANCE) {
        healthInsurance.addValidators(Validators.required);
      } else {
        healthInsurance.clearValidators();
        healthInsurance.setValue('');
      }
      healthInsurance.updateValueAndValidity();
    });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const formValue = this.form.getRawValue();
    const category = formValue.categoryRecebimentEnum;
    const bankAccount = formValue.bankAccountId === COMPANY_CASH
      ? undefined
      : this.bankAccounts.find(account => String(account.id) === formValue.bankAccountId);
    const selectedPlan = category === CategoryRecebimentEnum.HEALTHINSURANCE
      ? this.healthPlans.find(plan => plan.id === formValue.healthInsuranceId)
      : undefined;

    if (formValue.bankAccountId !== COMPANY_CASH && !bankAccount) {
      this.form.controls.bankAccountId.setErrors({ unavailable: true });
      return;
    }

    if (category === CategoryRecebimentEnum.HEALTHINSURANCE && !selectedPlan) {
      this.form.controls.healthInsuranceId.setErrors({ unavailable: true });
      return;
    }

    const payload: DepositDTO = {
      value: formValue.value!,
      description: formValue.description!.trim(),
      paymentMethodEnum: formValue.paymentMethodEnum!,
      categoryRecebimentEnum: category!,
      ...(bankAccount ? { bankAccount } : {}),
      ...(selectedPlan ? { healthInsurance: selectedPlan } : {})
    };

    this.dialogRef.close(payload);
  }

  cancel(): void {
    this.dialogRef.close();
  }
}
