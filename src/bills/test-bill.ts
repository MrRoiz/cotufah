import { togglePaid } from "@/bills/bill-edits";
import { type Bill, billSchema } from "@/bills/contract";
import type { Currency } from "@/bills/money";
import { findPerson } from "@/bills/people";
import { getSplit, getTransfers, type Transfer } from "@/bills/settlement";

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

/** Who puts more or has a limit, by name: `{ Caro: { cap: 60_000 } }`. */
export type TestAdjust = Record<string, { cap: number } | { extra: number }>;

export const testBill = ({
	people,
	companions = {},
	adjust = {},
	expenses = [],
	currency = "COP",
}: {
	people: string[];
	/** Who pays for whom, by name: `{ Oscar: ["Laura"] }`. */
	companions?: Record<string, string[]>;
	adjust?: TestAdjust;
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
	const unknownAdjust = Object.keys(adjust).find(
		(name) => !people.includes(name),
	);
	if (unknownAdjust !== undefined) {
		throw new Error(
			`testBill: "${unknownAdjust}" in adjust is not one of the people`,
		);
	}
	const adjustOf = (name: string) => {
		const entry = adjust[name];
		if (!entry) {
			return {};
		}
		return "cap" in entry
			? { adjust: { mode: "cap" as const, amount: entry.cap } }
			: { adjust: { mode: "extra" as const, amount: entry.extra } };
	};

	const bill: Bill = {
		id: "test-bill",
		name: "Test",
		currency,
		createdAt: 0,
		people: people.map((name) => ({
			id: idOf(name),
			name,
			companions: companionsOf(name),
			...adjustOf(name),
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

/**
 * Each person's part as a person would explain it, plus what is missing:
 * `"100000 = 90000 +10000 capOthers (Caro)"` reads "owes 100.000: the fair
 * 90.000, plus 10.000 for Caro's limit".
 */
export const describeSplit = (
	bill: Bill,
): { missing: number; people: Record<string, string> } => {
	const { balances, missing } = getSplit(bill);
	const nameOf = (personId: string) => findPerson(bill, personId).name;
	const people = Object.fromEntries(
		balances.map((balance) => {
			const reasons = balance.reasons.map((reason) => {
				const sign = reason.amount < 0 ? "-" : "+";
				const names =
					"personIds" in reason
						? ` (${reason.personIds.map(nameOf).join(", ")})`
						: "";
				return ` ${sign}${Math.abs(reason.amount)} ${reason.kind}${names}`;
			});
			return [
				nameOf(balance.personId),
				`${balance.share} = ${balance.fairShare}${reasons.join("")}`,
			];
		}),
	);
	return { missing, people };
};

/** Marks every transfer as paid, in order: the last one settles the bill. */
export const payEveryTransfer = (bill: Bill, now: number): Bill =>
	getTransfers(bill).reduce(
		(current, transfer) =>
			togglePaid({ bill: current, key: transfer.key, now }),
		bill,
	);
