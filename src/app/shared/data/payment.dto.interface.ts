import { BankAccount } from './bankaccount.model';
import { Contract } from './contract.interface';
import { TherapistMonthlyClosing } from './therapist-monthly-closing.model';
import { CategoryPaymentEnum } from '../enum/categoryPaymentEnum';
import { PaymentMethodEnum } from '../enum/paymentMethodEnum';

export interface PaymentDTO {
  id?: string;
  value: number;
  description: string;
  paymentMethodEnum: PaymentMethodEnum;
  categoryPaymentEnum: CategoryPaymentEnum;
  therapistMonthlyClosing?: Partial<TherapistMonthlyClosing>;
  bankAccount?: BankAccount;
  contract?: Contract;
  user?: string;
}