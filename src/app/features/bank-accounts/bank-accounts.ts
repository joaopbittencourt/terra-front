import { AfterViewInit, Component, OnInit, ViewChild, inject } from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { BankAccount } from '../../shared/data/bankaccount.model';
import { NotificationService } from '../../services/notification/notification';
import { BankAccountService, BankAccountPayload } from '../../shared/services/bank-account.service';
import { BankAccountFormDialogComponent } from './bank-account-form-dialog/bank-account-form-dialog';

@Component({
  selector: 'app-bank-accounts',
  standalone: true,
  imports: [
    CommonModule,
    CurrencyPipe,
    MatButtonModule,
    MatDialogModule,
    MatIconModule,
    MatPaginatorModule,
    MatTableModule
  ],
  templateUrl: './bank-accounts.html',
  styleUrl: './bank-accounts.css'
})
export class BankAccountsComponent implements OnInit, AfterViewInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  private readonly dialog = inject(MatDialog);
  private readonly bankAccountService = inject(BankAccountService);
  private readonly notification = inject(NotificationService);

  readonly displayedColumns = ['bank', 'code', 'accountNumber', 'accountHolder', 'balance', 'limit'];
  readonly accounts = new MatTableDataSource<BankAccount>([]);
  loading = false;

  ngOnInit(): void {
    this.loadAccounts();
  }

  ngAfterViewInit(): void {
    this.accounts.paginator = this.paginator;
  }

  loadAccounts(): void {
    this.loading = true;
    this.bankAccountService.getAll().subscribe({
      next: accounts => {
        this.accounts.data = accounts ?? [];
        this.loading = false;
      },
      error: error => {
        this.loading = false;
        this.notification.showError('Erro ao carregar contas bancárias: ' + (error?.message || error));
      }
    });
  }

  openForm(): void {
    this.dialog.open<BankAccountFormDialogComponent, void, BankAccountPayload>(
      BankAccountFormDialogComponent,
      {
        width: '640px',
        maxWidth: '95vw'
      }
    ).afterClosed().subscribe(payload => {
      if (!payload) return;

      this.bankAccountService.create(payload).subscribe({
        next: account => {
          if (account) {
            this.accounts.data = [...this.accounts.data, account];
          } else {
            this.loadAccounts();
          }
          this.notification.showSuccess('Conta bancária cadastrada com sucesso.');
        },
        error: error => this.notification.showError(
          'Erro ao cadastrar conta bancária: ' + (error?.message || error)
        )
      });
    });
  }
}
