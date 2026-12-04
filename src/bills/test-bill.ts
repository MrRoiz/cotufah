import { togglePaid } from "@/bills/bill-edits";
import { type Bill, billSchema } from "@/bills/contract";
import type { Currency } from "@/bills/money";
import { findPerson } from "@/bills/people";
import { getTransfers, type Transfer } from "@/bills/settlement";

/**
 * Test-only builder: write a bill with names instead of ids, so a test reads
 * like the night it describes. People get ids `p1`, `p2`… in order,
 * companions `c1`, `c2`… in the order they are written, expenses `e1`, `e2`…,
 * exactly as the app makes them.
 */
export type TestExpense = {
	name: string;
	/** Who put money down, by name: `{ Ana: 150_000, Beto: 50_000 }`. */
	paid: Record<string, number>;
	/** Who shares it, by name, companions too; everyone when left out. */
	among?: string[];
};

export const testBill = ({
	people,
	companions = {},
	expenses = [],
	currency = "COP",
}: {
	people: string[];
	/** Who pays for whom, by name: `{ Oscar: ["Laura"] }`. */
	companions?: Record<string, string[]>;
	expenses?: TestExpense[];
	currency?: Currency;
}): Bill => {
	const companionNames = Object.values(companions).flat();
	const everyone = [...people, ...companionNames];
	const idOf = (name: string): string => {
		const personIndex = people.indexOf(name);
		if (personIndex !== -1) {
			return `p${personIndex + 1}`;
		}
		const companionIndex = companionNames.indexOf(name);
		if (companionIndex !== -1) {
			return `c${companionIndex + 1}`;
		}
		throw new Error(`testBill: "${name}" is not one of ${everyone.join(", ")}`);
	};
	const companionsOf = (host: string) =>
		(companions[host] ?? []).map((name) => ({ id: idOf(name), name }));
	const unknownHost = Object.keys(companions).find(
		(host) => !people.includes(host),
	);
	if (unknownHost !== undefined) {
		throw new Error(`testBill: host "${unknownHost}" is not one of the people`);
	}

	const bill: Bill = {
		id: "test-bill",
		name: "Test",
		currency,
		createdAt: 0,
		people: people.map((name) => ({
			id: idOf(name),
			name,
			companions: companionsOf(name),
		})),
		expenses: expenses.map((expense, index) => ({
			id: `e${index + 1}`,
			name: expense.name,
			payments: Object.entries(expense.paid).map(([name, amount]) => ({
				personId: idOf(name),
				amount,
			})),
			participantIds: (
				expense.among ??
				people.flatMap((name) => [name, ...(companions[name] ?? [])])
			).map(idOf),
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
