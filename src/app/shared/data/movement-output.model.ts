import { Contract } from './contract.interface';
import { FinancialFlow } from './financialflow.model';
import { CategoryPaymentEnum } from '../enum/categoryPaymentEnum';

export class MovementOutput extends FinancialFlow {
  id!: number;
  contract!: Contract;
  categoryPaymentEnum!: CategoryPaymentEnum;
  User?: any;
}
