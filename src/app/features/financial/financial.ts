import { AfterViewInit, Component, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { Observable, throwError } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { DepositDTO } from '../../shared/data/deposit.dto.interface';
import { FinancialFlow } from '../../shared/data/financialflow.model';
import { MovementInput } from '../../shared/data/movement-input.model';
import { MovementOutput } from '../../shared/data/movement-output.model';
import { PaymentDTO } from '../../shared/data/payment.dto.interface';
import { CategoryPaymentEnum } from '../../shared/enum/categoryPaymentEnum';
import { CategoryRecebimentEnum } from '../../shared/enum/categoryRecebimentEnum';
import { PaymentMethodEnum } from '../../shared/enum/paymentMethodEnum';
import { NotificationService } from '../../services/notification/notification';
import { FinancialFlowService } from '../../shared/services/financialflow.service';
import { MakePaymentService } from '../../shared/services/make.payment.service';
import { ReceiveDepositService } from '../../shared/services/receive-deposit.service';
import { MovementInputDialogComponent } from './movement-input-dialog/movement-input-dialog';
import { MovementOutputDialogComponent } from './movement-output-dialog/movement-output-dialog';

type FinancialRecord = FinancialFlow
  & Partial<Pick<MovementInput, 'categoryRecebimentEnum'>>
  & Partial<Pick<MovementOutput, 'categoryPaymentEnum'>>;

@Component({
  selector: 'app-financial',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    DatePipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    MatTableModule
  ],
  templateUrl: './financial.html',
  styleUrl: './financial.css'
})
export class FinancialComponent implements OnInit, AfterViewInit {

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  private readonly formBuilder = inject(FormBuilder);
  private readonly dialog = inject(MatDialog);
  private readonly financialFlowService = inject(FinancialFlowService);
  private readonly receiveDepositService = inject(ReceiveDepositService);
  private readonly makePaymentService = inject(MakePaymentService);
  private readonly notification = inject(NotificationService);

  readonly displayedColumns = ['date', 'description', 'type', 'category', 'paymentMethod', 'value'];
  readonly movements = new MatTableDataSource<FinancialRecord>([]);
  readonly filterForm = this.formBuilder.group({
    startDate: [this.localDateString(new Date(new Date().getFullYear(), new Date().getMonth(), 1)), Validators.required],
    endDate: [this.localDateString(new Date()), Validators.required]
  });
  loading = false;
  saving = false;
  loadError: string | null = null;

  ngOnInit(): void {
    this.loadMovements();
  }

  ngAfterViewInit(): void {
    this.movements.paginator = this.paginator;
  }

  loadMovements(): void {
    if (this.filterForm.invalid) {
      this.filterForm.markAllAsTouched();
      return;
    }

    const { startDate, endDate } = this.filterForm.getRawValue();
    const start = new Date(`${startDate}T00:00:00`);
    const end = new Date(`${endDate}T23:59:59.999`);
    if (start > end) {
      this.filterForm.controls.endDate.setErrors({ beforeStart: true });
      return;
    }

    this.financialFlowService.clearError();
    this.loadError = null;
    this.loading = true;
    let serviceError: string | null = null;
    const errorSubscription = this.financialFlowService.error$.subscribe(error => serviceError = error);
    this.financialFlowService.getMovement(start, end).subscribe({
      next: result => {
        const records = Array.isArray(result) ? result : result ? [result] : [];
        this.movements.data = records;
        this.movements.paginator?.firstPage();
        this.loadError = serviceError ? 'Não foi possível carregar as movimentações. Tente novamente.' : null;
        this.loading = false;
        errorSubscription.unsubscribe();
      },
      error: error => {
        this.loading = false;
        errorSubscription.unsubscribe();
        this.loadError = 'Não foi possível carregar as movimentações. Tente novamente.';
        this.notification.showError('Erro ao carregar movimentações: ' + (error?.message || error));
      }
    });
  }

  openInputDialog(): void {
    this.dialog.open<MovementInputDialogComponent, void, DepositDTO>(MovementInputDialogComponent, {
      width: '600px',
      maxWidth: '95vw'
    }).afterClosed().subscribe(payload => {
      if (payload) this.saveInput(payload);
    });
  }

  openOutputDialog(): void {
    this.dialog.open<MovementOutputDialogComponent, void, PaymentDTO>(MovementOutputDialogComponent, {
      width: '600px',
      maxWidth: '95vw'
    }).afterClosed().subscribe(payload => {
      if (payload) this.saveOutput(payload);
    });
  }

  movementType(movement: FinancialRecord): string {
    if (movement.categoryRecebimentEnum) return 'Entrada';
    if (movement.categoryPaymentEnum) return 'Saída';
    return 'Movimentação';
  }

  categoryLabel(movement: FinancialRecord): string {
    if (movement.categoryRecebimentEnum) {
      return {
        [CategoryRecebimentEnum.HEALTHINSURANCE]: 'Convênio',
        [CategoryRecebimentEnum.APORT]: 'Aporte',
        [CategoryRecebimentEnum.PARTICULAR]: 'Particular',
        [CategoryRecebimentEnum.LOAN]: 'Empréstimo'
      }[movement.categoryRecebimentEnum];
    }

    if (movement.categoryPaymentEnum) {
      return {
        [CategoryPaymentEnum.THERAPIST]: 'Terapeuta',
        [CategoryPaymentEnum.BUSINESSPARTNER]: 'Parceiro comercial',
        [CategoryPaymentEnum.LOAN]: 'Empréstimo',
        [CategoryPaymentEnum.CREDTIT]: 'Crédito',
        [CategoryPaymentEnum.LEGALDEPARTMENT]: 'Jurídico',
        [CategoryPaymentEnum.EDUCATION]: 'Educação',
        [CategoryPaymentEnum.WATHER]: 'Água',
        [CategoryPaymentEnum.ENERGY]: 'Energia',
        [CategoryPaymentEnum.CONTABLITY]: 'Contabilidade',
        [CategoryPaymentEnum.MOBILITY]: 'Mobilidade',
        [CategoryPaymentEnum.WITHDRAWAL]: 'Retirada'
      }[movement.categoryPaymentEnum];
    }

    return '—';
  }

  paymentMethodLabel(method: PaymentMethodEnum | undefined): string {
    if (!method) return '—';
    return {
      [PaymentMethodEnum.PIX]: 'Pix',
      [PaymentMethodEnum.CREDTIT]: 'Crédito',
      [PaymentMethodEnum.DEBTED]: 'Débito',
      [PaymentMethodEnum.MONEY]: 'Dinheiro'
    }[method] ?? String(method);
  }

  totalByType(type: 'input' | 'output'): number {
    return this.movements.data
      .filter(movement => type === 'input'
        ? Boolean(movement.categoryRecebimentEnum)
        : Boolean(movement.categoryPaymentEnum))
      .reduce((total, movement) => total + Number(movement.value || 0), 0);
  }

  get balance(): number {
    return this.totalByType('input') - this.totalByType('output');
  }

  private saveInput(payload: DepositDTO): void {
    let request: Observable<MovementInput>;
    switch (payload.categoryRecebimentEnum) {
      case CategoryRecebimentEnum.HEALTHINSURANCE:
        request = this.receiveDepositService.registerMovimentInputOfHealthinsurance(payload);
        break;
      case CategoryRecebimentEnum.APORT:
        request = this.receiveDepositService.registerMovimentInputOfAport(payload);
        break;
      case CategoryRecebimentEnum.PARTICULAR:
        request = this.receiveDepositService.registerMovimentInputOf(payload);
        break;
      case CategoryRecebimentEnum.LOAN:
        request = this.receiveDepositService.registerMovimentInputOfLoan(payload);
        break;
      default:
        request = throwError(() => new Error('Categoria de entrada inválida.'));
    }

    this.saving = true;
    request.pipe(finalize(() => this.saving = false)).subscribe({
      next: () => {
        this.notification.showSuccess('Entrada registrada com sucesso.');
        this.loadMovements();
      },
      error: error => this.notification.showError('Erro ao registrar entrada: ' + (error?.message || error))
    });
  }

  private saveOutput(payload: PaymentDTO): void {
    let request: Observable<MovementOutput>;
    switch (payload.categoryPaymentEnum) {
      case CategoryPaymentEnum.THERAPIST:
        request = this.makePaymentService.registerPaymentTeam(payload);
        break;
      case CategoryPaymentEnum.BUSINESSPARTNER:
        request = this.makePaymentService.registerPaymentBusinesspartner(payload);
        break;
      case CategoryPaymentEnum.LOAN:
        request = this.makePaymentService.registerPaymentLoan(payload);
        break;
      case CategoryPaymentEnum.CREDTIT:
        request = this.makePaymentService.registerPaymentCredit(payload);
        break;
      case CategoryPaymentEnum.LEGALDEPARTMENT:
        request = this.makePaymentService.registerPaymentLegaldepartment(payload);
        break;
      case CategoryPaymentEnum.EDUCATION:
        request = this.makePaymentService.registerPaymentEducation(payload);
        break;
      case CategoryPaymentEnum.WATHER:
        request = this.makePaymentService.registerPaymentWather(payload);
        break;
      case CategoryPaymentEnum.ENERGY:
        request = this.makePaymentService.registerPaymentEnergy(payload);
        break;
      case CategoryPaymentEnum.CONTABLITY:
        request = this.makePaymentService.registerPaymentContability(payload);
        break;
      case CategoryPaymentEnum.WITHDRAWAL:
        request = this.makePaymentService.registerPaymentWithdrawal(payload);
        break;
      default:
        request = throwError(() => new Error('Categoria de saída inválida.'));
    }

    this.saving = true;
    request.pipe(finalize(() => this.saving = false)).subscribe({
      next: () => {
        this.notification.showSuccess('Saída registrada com sucesso.');
        this.loadMovements();
      },
      error: error => this.notification.showError('Erro ao registrar saída: ' + (error?.message || error))
    });
  }

  private localDateString(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
