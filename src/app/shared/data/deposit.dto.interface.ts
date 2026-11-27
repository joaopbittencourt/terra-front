import { BankAccount } from './bankaccount.model';
import { Contract } from './contract.interface';
import { healthInsurance } from './health-plan.interface';
import { CategoryRecebimentEnum } from '../enum/categoryRecebimentEnum';
import { PaymentMethodEnum } from '../enum/paymentMethodEnum';

export interface DepositDTO {
  id?: string;
  value: number;
  description: string;
  paymentMethodEnum: PaymentMethodEnum;
  categoryRecebimentEnum: CategoryRecebimentEnum;
  healthInsurance?: healthInsurance;
  bankAccount?: BankAccount;
  contract?: Contract;
  user?: string;
}