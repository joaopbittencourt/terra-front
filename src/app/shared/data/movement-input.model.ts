import { Contract } from './contract.interface';
import { FinancialFlow } from './financialflow.model';
import { healthInsurance } from './health-plan.interface';
import { CategoryRecebimentEnum } from '../enum/categoryRecebimentEnum';

export class MovementInput extends FinancialFlow {
  id!: number;
  contract!: Contract;
  categoryRecebimentEnum!: CategoryRecebimentEnum;
  healthInsurance!: healthInsurance;
}
