export class BankAccount {
	id!: number;
	accountNumber!: string;
	accountHJolder!: string;
	bank!: string;
	code!: string;
	balance!: number;
	limitValue?: number;
	createAt!: Date;
	updateAt?: Date;
}
