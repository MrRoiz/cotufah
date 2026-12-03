import type { Bill, Expense } from "@/bills/contract";

export type Balance = {
	personId: string;
	/** Everything this person put down. */
	paid: number;
	/** Their part of the expenses they joined. */
	share: number;
	/** `paid - share`: positive gets money back, negative owes it. */
	balance: number;
};

export type Transfer = {
	fromId: string;
	toId: string;
	amount: number;
	/** Stable while the transfer is the same, so a "paid" mark can follow it. */
	key: string;
};

export const expenseTotal = (expense: Expense): number =>
	expense.payments.reduce((sum, payment) => sum + payment.amount, 0);

export const billTotal = (bill: Bill): number =>
	bill.expenses.reduce((sum, expense) => sum + expenseTotal(expense), 0);

/**
 * Splits an amount in equal integer parts. The units left over go one each to
 * the first participants, so the parts always add up to the amount and the
 * same bill always splits the same way.
 */
export const splitAmount = (amount: number, count: number): number[] => {
	const base = Math.floor(amount / count);
	const remainder = amount - base * count;
	return Array.from({ length: count }, (_, index) =>
		index < remainder ? base + 1 : base,
	);
};

/** Each expense split among its own participants, in the bill's people order. */
export const getBalances = (bill: Bill): Balance[] => {
	const balances = new Map<string, Balance>(
		bill.people.map((person) => [
			person.id,
			{ personId: person.id, paid: 0, share: 0, balance: 0 },
		]),
	);

	for (const expense of bill.expenses) {
		for (const payment of expense.payments) {
			const payer = balances.get(payment.personId);
			if (payer) {
				payer.paid += payment.amount;
			}
		}

		const participants = bill.people.filter((person) =>
			expense.participantIds.includes(person.id),
		);
		const shares = splitAmount(expenseTotal(expense), participants.length);
		participants.forEach((person, index) => {
			const participant = balances.get(person.id);
			if (participant) {
				participant.share += shares[index] ?? 0;
			}
		});
	}

	return [...balances.values()].map((entry) => ({
		...entry,
		balance: entry.paid - entry.share,
	}));
};

export const transferKey = ({
	fromId,
	toId,
	amount,
}: Omit<Transfer, "key">): string => `${fromId}>${toId}:${amount}`;

/**
 * Greedy settling: the biggest debtor pays the biggest creditor until one of
 * them is even, then the next. Ties keep the bill's people order, so the same
 * balances always give the same transfers. It needs at most one transfer
 * fewer than the people involved.
 */
const settleDebts = (balances: Balance[]): Transfer[] => {
	const byAmount = (first: { amount: number }, second: { amount: number }) =>
		second.amount - first.amount;
	const creditors = balances
		.filter((entry) => entry.balance > 0)
		.map((entry) => ({ id: entry.personId, amount: entry.balance }))
		.sort(byAmount);
	const debtors = balances
		.filter((entry) => entry.balance < 0)
		.map((entry) => ({ id: entry.personId, amount: -entry.balance }))
		.sort(byAmount);

	const transfers: Transfer[] = [];
	let creditorIndex = 0;
	let debtorIndex = 0;

	while (creditorIndex < creditors.length && debtorIndex < debtors.length) {
		const creditor = creditors[creditorIndex];
		const debtor = debtors[debtorIndex];
		if (!creditor || !debtor) {
			break;
		}

		const amount = Math.min(creditor.amount, debtor.amount);
		const transfer = { fromId: debtor.id, toId: creditor.id, amount };
		transfers.push({ ...transfer, key: transferKey(transfer) });

		creditor.amount -= amount;
		debtor.amount -= amount;
		if (creditor.amount === 0) {
			creditorIndex += 1;
		}
		if (debtor.amount === 0) {
			debtorIndex += 1;
		}
	}

	return transfers;
};

export const getTransfers = (bill: Bill): Transfer[] =>
	settleDebts(getBalances(bill));

/** Transfers nobody has marked as paid yet; none left settles the bill. */
export const getPendingTransfers = (
	bill: Bill,
	transfers: Transfer[] = getTransfers(bill),
): Transfer[] =>
	transfers.filter((transfer) => !bill.paidTransfers.includes(transfer.key));
