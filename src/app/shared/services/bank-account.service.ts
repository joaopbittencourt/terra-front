import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { getApiUrl } from '../config/api.config';
import { BankAccount } from '../data/bankaccount.model';

export type BankAccountPayload = Pick<
  BankAccount,
  'accountNumber' | 'accountHJolder' | 'bank' | 'code' | 'balance' | 'limitValue'
>;

@Injectable({
  providedIn: 'root'
})
export class BankAccountService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = getApiUrl('bankAccounts');

  getAll(): Observable<BankAccount[]> {
    return this.http.get<BankAccount[]>(this.apiUrl).pipe(
      catchError(error => {
        console.error('Error fetching bank accounts:', error);
        return throwError(() => error);
      })
    );
  }

  create(payload: BankAccountPayload): Observable<BankAccount> {
    return this.http.post<BankAccount>(this.apiUrl, payload).pipe(
      catchError(error => {
        console.error('Error creating bank account:', error);
        return throwError(() => error);
      })
    );
  }
}
