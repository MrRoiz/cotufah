import {
	type Adjust,
	type Bill,
	type Companion,
	type Expense,
	MAX_AMOUNT,
	MAX_PEOPLE,
	type Person,
} from "@/bills/contract";
import { billParticipants } from "@/bills/people";
import {
	extraMax,
	getPendingTransfers,
	getSplit,
	getTransfers,
	type Transfer,
} from "@/bills/settlement";

/**
 * The rules for changing a bill, as pure functions: each takes a bill and
 * returns the next one. Screens save the result; nothing here touches storage.
 */

/** Short ids keep share links small: `p1`, `p2`…, `c1`, `c2`… and `e1`, `e2`… */
const nextId = (prefix: string, taken: { id: string }[]): string => {
	const numbers = taken.map((item) => Number(item.id.slice(prefix.length)));
	const highest = Math.max(0, ...numbers.filter(Number.isFinite));
	return `${prefix}${highest + 1}`;
};

/**
 * Once anyone has marked a payment, the split is frozen: no change to the
 * expenses, the people, their companions or what anyone puts in, so nobody
 * ends up having paid something other than what they owe. Names can still
 * change. Unmarking every payment opens it again.
 */
export const isFrozen = (bill: Bill): boolean =>
	bill.paidTransfers.length > 0 || bill.settledAt !== undefined;

/** Runs an edit that changes the split, or keeps the bill as it is. */
const unlessFrozen = (bill: Bill, edit: () => Bill): Bill =>
	isFrozen(bill) ? bill : edit();

export const renameBill = (bill: Bill, name: string): Bill => ({
	...bill,
	name,
});

/**
 * Names are unique per bill, companions included, ignoring case: two "Ana"
 * would be unreadable.
 */
export const isNameTaken = (bill: Bill, name: string): boolean => {
	const key = name.toLocaleLowerCase();
	return billParticipants(bill).some(
		(participant) => participant.name.toLocaleLowerCase() === key,
	);
};

/** People and companions together, the most a bill takes. */
export const isBillFull = (bill: Bill): boolean =>
	billParticipants(bill).length >= MAX_PEOPLE;

export const addPerson = (bill: Bill, name: string): Bill =>
	unlessFrozen(bill, () => {
		const person: Person = {
			id: nextId("p", bill.people),
			name,
			companions: [],
		};
		return { ...bill, people: [...bill.people, person] };
	});

export const renamePerson = ({
	bill,
	personId,
	name,
}: {
	bill: Bill;
	personId: string;
	name: string;
}): Bill => ({
	...bill,
	people: bill.people.map((person) =>
		person.id === personId ? { ...person, name } : person,
	),
});

/**
 * Someone the host pays for. Like a new person, they join the expenses
 * written from now on, not the ones already there.
 */
export const addCompanion = ({
	bill,
	hostId,
	name,
}: {
	bill: Bill;
	hostId: string;
	name: string;
}): Bill =>
	unlessFrozen(bill, () => {
		const companions = bill.people.flatMap((person) => person.companions);
		const companion: Companion = { id: nextId("c", companions), name };
		return {
			...bill,
			people: bill.people.map((person) =>
				person.id === hostId
					? { ...person, companions: [...person.companions, companion] }
					: person,
			),
		};
	});

/**
 * Who keeps someone in the bill: the name of the first of them or their
 * companions who paid or joined an expense, or `null` when they can leave.
 */
export const findInExpense = (
	bill: Bill,
	participantId: string,
): string | null => {
	const isInAnExpense = (id: string) =>
		bill.expenses.some(
			(expense) =>
				expense.participantIds.includes(id) ||
				expense.payments.some((payment) => payment.personId === id),
		);
	const blocking = billParticipants(bill).find(
		(participant) =>
			(participant.id === participantId ||
				participant.hostId === participantId) &&
			isInAnExpense(participant.id),
	);
	return blocking?.name ?? null;
};

/** Their companions, and what they put in, leave with them. */
export const removePerson = (bill: Bill, personId: string): Bill =>
	unlessFrozen(bill, () => ({
		...bill,
		people: bill.people.filter((person) => person.id !== personId),
	}));

export const removeCompanion = (bill: Bill, companionId: string): Bill =>
	unlessFrozen(bill, () => ({
		...bill,
		people: bill.people.map((person) => ({
			...person,
			companions: person.companions.filter(
				(companion) => companion.id !== companionId,
			),
		})),
	}));

/**
 * "Lo justo" (`undefined`), "Pone más" or "Tiene límite". A zero amount is
 * "Lo justo" too.
 */
export const setAdjust = ({
	bill,
	personId,
	adjust,
}: {
	bill: Bill;
	personId: string;
	adjust: Adjust | undefined;
}): Bill =>
	unlessFrozen(bill, () => ({
		...bill,
		people: bill.people.map((person) => {
			if (person.id !== personId) {
				return person;
			}
			const { adjust: _previous, ...rest } = person;
			return adjust && adjust.amount > 0 ? { ...rest, adjust } : rest;
		}),
	}));

/**
 * Why an adjust can't be saved yet, or `null` when it can. "Lo justo"
 * (`undefined`) always can; an amount still being typed is `null`.
 */
export const adjustProblem = ({
	bill,
	personId,
	adjust,
}: {
	bill: Bill;
	personId: string;
	adjust: { mode: Adjust["mode"]; amount: number | null } | undefined;
}): "needsAmount" | "overMax" | "short" | null => {
	if (!adjust) {
		return null;
	}
	const { mode, amount } = adjust;
	if (amount === null || amount <= 0 || amount > MAX_AMOUNT) {
		return "needsAmount";
	}
	if (mode === "extra") {
		return amount > extraMax(bill, personId) ? "overMax" : null;
	}
	// A limit that leaves more missing would hold up every payment; one that
	// makes a short bill less short is a step in the right direction.
	const next = setAdjust({ bill, personId, adjust: { mode, amount } });
	return getSplit(next).missing > getSplit(bill).missing ? "short" : null;
};

export const newExpenseId = (bill: Bill): string => nextId("e", bill.expenses);

/** Adds the expense, or replaces the one with the same id. */
export const saveExpense = (bill: Bill, expense: Expense): Bill =>
	unlessFrozen(bill, () => {
		const exists = bill.expenses.some(
			(candidate) => candidate.id === expense.id,
		);
		const expenses = exists
			? bill.expenses.map((candidate) =>
					candidate.id === expense.id ? expense : candidate,
				)
			: [...bill.expenses, expense];
		return { ...bill, expenses };
	});

export const removeExpense = (bill: Bill, expenseId: string): Bill =>
	unlessFrozen(bill, () => ({
		...bill,
		expenses: bill.expenses.filter((expense) => expense.id !== expenseId),
	}));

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

	return { ...next, settledAt: isEveryonePaid(next) ? now : undefined };
};

/**
 * Whether tapping "paid" on a transfer asks first. The first mark freezes the
 * split, so it says so; unmarking asks in case the money already moved, and
 * says when it would unfreeze the split. Every other mark is one tap.
 */
export type PaidCheck = "firstMark" | "unmark" | "unmarkLast";

export const paidCheck = ({
	bill,
	key,
}: {
	bill: Bill;
	key: string;
}): PaidCheck | null => {
	if (bill.paidTransfers.includes(key)) {
		return bill.paidTransfers.length === 1 ? "unmarkLast" : "unmark";
	}
	return isFrozen(bill) ? null : "firstMark";
};

const isEveryonePaid = (
	bill: Bill,
	transfers: Transfer[] = getTransfers(bill),
): boolean =>
	transfers.length > 0 && getPendingTransfers(bill, transfers).length === 0;

/**
 * Only the marks of transfers the bill still has, each once, and "settled"
 * only while every transfer is marked. For a bill that comes from elsewhere:
 * a mark for a transfer it doesn't have would freeze the split with nothing
 * on screen to unmark.
 */
export const keepCurrentMarks = (bill: Bill): Bill => {
	const transfers = getTransfers(bill);
	const keys = new Set(transfers.map((transfer) => transfer.key));
	const paidTransfers = [...new Set(bill.paidTransfers)].filter((key) =>
		keys.has(key),
	);
	const next = { ...bill, paidTransfers };
	return {
		...next,
		settledAt: isEveryonePaid(next, transfers) ? bill.settledAt : undefined,
	};
};

/**
 * Out of "settled"; the split stays frozen until its paid marks are taken
 * back too.
 */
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
