import { BankAccount } from './bankaccount.model';
import { PaymentMethodEnum } from '../enum/paymentMethodEnum';

export class FinancialFlow {
  value!: number;
  description!: string;
  bankAccount!: BankAccount;
  paymentMethodEnum!: PaymentMethodEnum;
  user!: string;
  createdAt!: Date;
  updatedAt!: Date;
}
