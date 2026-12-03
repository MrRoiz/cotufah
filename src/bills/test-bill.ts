import { togglePaid } from "@/bills/bill-edits";
import { type Bill, billSchema } from "@/bills/contract";
import type { Currency } from "@/bills/money";
import { findPerson } from "@/bills/people";
import { getTransfers, type Transfer } from "@/bills/settlement";

/**
 * Test-only builder: write a bill with names instead of ids, so a test reads
 * like the night it describes. People get ids `p1`, `p2`… in order, expenses
 * `e1`, `e2`…, exactly as the app makes them.
 */
export type TestExpense = {
	name: string;
	/** Who put money down, by name: `{ Ana: 150_000, Beto: 50_000 }`. */
	paid: Record<string, number>;
	/** Who shares it, by name; everyone when left out. */
	among?: string[];
};

export const testBill = ({
	people,
	expenses = [],
	currency = "COP",
}: {
	people: string[];
	expenses?: TestExpense[];
	currency?: Currency;
}): Bill => {
	const idOf = (name: string): string => {
		const index = people.indexOf(name);
		if (index === -1) {
			throw new Error(`testBill: "${name}" is not one of ${people.join(", ")}`);
		}
		return `p${index + 1}`;
	};

	const bill: Bill = {
		id: "test-bill",
		name: "Test",
		currency,
		createdAt: 0,
		people: people.map((name) => ({ id: idOf(name), name })),
		expenses: expenses.map((expense, index) => ({
			id: `e${index + 1}`,
			name: expense.name,
			payments: Object.entries(expense.paid).map(([name, amount]) => ({
				personId: idOf(name),
				amount,
			})),
			participantIds: (expense.among ?? people).map(idOf),
		})),
		paidTransfers: [],
	};

	// A fixture the app could never store would test nothing real.
	return billSchema.parse(bill);
};

/** `"Caro → Ana 50000"`: transfers as a person would read them. */
export const describeTransfers = (
	bill: Bill,
	transfers: Transfer[],
): string[] =>
	transfers.map((transfer) => {
		const from = findPerson(bill, transfer.fromId).name;
		const to = findPerson(bill, transfer.toId).name;
		return `${from} → ${to} ${transfer.amount}`;
	});

/** Marks every transfer as paid, in order: the last one settles the bill. */
export const payEveryTransfer = (bill: Bill, now: number): Bill =>
	getTransfers(bill).reduce(
		(current, transfer) =>
			togglePaid({ bill: current, key: transfer.key, now }),
		bill,
	);
