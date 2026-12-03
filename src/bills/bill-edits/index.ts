import type { Bill, Expense, Person } from "@/bills/contract";
import { getPendingTransfers, getTransfers } from "@/bills/settlement";

/**
 * The rules for changing a bill, as pure functions: each takes a bill and
 * returns the next one. Screens save the result; nothing here touches storage.
 */

/** Short ids keep share links small: `p1`, `p2`… and `e1`, `e2`… */
const nextId = (prefix: string, taken: { id: string }[]): string => {
	const numbers = taken.map((item) => Number(item.id.slice(prefix.length)));
	const highest = Math.max(0, ...numbers.filter(Number.isFinite));
	return `${prefix}${highest + 1}`;
};

/**
 * A "paid" mark belongs to one exact transfer. When an edit changes the
 * transfers, the marks for the ones that no longer exist go with them.
 */
const keepCurrentPaidMarks = (bill: Bill): Bill => {
	const currentKeys = new Set(
		getTransfers(bill).map((transfer) => transfer.key),
	);
	return {
		...bill,
		paidTransfers: bill.paidTransfers.filter((key) => currentKeys.has(key)),
	};
};

export const renameBill = (bill: Bill, name: string): Bill => ({
	...bill,
	name,
});

/** Names are unique per bill, ignoring case: two "Ana" would be unreadable. */
export const isNameTaken = (bill: Bill, name: string): boolean => {
	const key = name.toLocaleLowerCase();
	return bill.people.some((person) => person.name.toLocaleLowerCase() === key);
};

export const addPerson = (bill: Bill, name: string): Bill => {
	const person: Person = { id: nextId("p", bill.people), name };
	return { ...bill, people: [...bill.people, person] };
};

/** Someone who paid or joined an expense has to leave it first. */
export const isInAnExpense = (bill: Bill, personId: string): boolean =>
	bill.expenses.some(
		(expense) =>
			expense.participantIds.includes(personId) ||
			expense.payments.some((payment) => payment.personId === personId),
	);

export const removePerson = (bill: Bill, personId: string): Bill => ({
	...bill,
	people: bill.people.filter((person) => person.id !== personId),
});

export const newExpenseId = (bill: Bill): string => nextId("e", bill.expenses);

/** Adds the expense, or replaces the one with the same id. */
export const saveExpense = (bill: Bill, expense: Expense): Bill => {
	const exists = bill.expenses.some((candidate) => candidate.id === expense.id);
	const expenses = exists
		? bill.expenses.map((candidate) =>
				candidate.id === expense.id ? expense : candidate,
			)
		: [...bill.expenses, expense];
	return keepCurrentPaidMarks({ ...bill, expenses });
};

export const removeExpense = (bill: Bill, expenseId: string): Bill =>
	keepCurrentPaidMarks({
		...bill,
		expenses: bill.expenses.filter((expense) => expense.id !== expenseId),
	});

/**
 * Marks or unmarks one transfer as paid. Paying the last pending one settles
 * the bill, which makes it read-only; unmarking any of them opens it again.
 */
export const togglePaid = ({
	bill,
	key,
	now,
}: {
	bill: Bill;
	key: string;
	now: number;
}): Bill => {
	const isPaid = bill.paidTransfers.includes(key);
	const paidTransfers = isPaid
		? bill.paidTransfers.filter((candidate) => candidate !== key)
		: [...bill.paidTransfers, key];
	const next = { ...bill, paidTransfers };

	const transfers = getTransfers(next);
	const isEveryonePaid =
		transfers.length > 0 && getPendingTransfers(next, transfers).length === 0;

	return { ...next, settledAt: isEveryonePaid ? now : undefined };
};

/** Editable again; the paid marks stay until an edit changes their transfers. */
export const reopenBill = (bill: Bill): Bill => ({
	...bill,
	settledAt: undefined,
});

/**
 * Takes back the newest paid mark (marks are kept in the order they were
 * made), which also reopens a settled bill.
 */
export const undoLastPaid = ({
	bill,
	now,
}: {
	bill: Bill;
	now: number;
}): Bill => {
	const lastKey = bill.paidTransfers.at(-1);
	if (lastKey === undefined) {
		return reopenBill(bill);
	}
	return togglePaid({ bill, key: lastKey, now });
};
