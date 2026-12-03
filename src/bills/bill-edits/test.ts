import { describe, expect, it } from "vitest";

import {
	addPerson,
	isInAnExpense,
	isNameTaken,
	newExpenseId,
	removeExpense,
	reopenBill,
	saveExpense,
	togglePaid,
	undoLastPaid,
} from "@/bills/bill-edits";
import type { Bill } from "@/bills/contract";
import { getTransfers } from "@/bills/settlement";
import {
	describeTransfers,
	payEveryTransfer,
	testBill,
} from "@/bills/test-bill";

const NOW = 1_700_000_000_000;

/**
 * Two separate debts, so each can be paid or edited on its own:
 * Beto → Ana 50000 (lunch) and Dani → Caro 30000 (taxi).
 */
const twoDebts = (): Bill =>
	testBill({
		people: ["Ana", "Beto", "Caro", "Dani"],
		expenses: [
			{ name: "Almuerzo", paid: { Ana: 100_000 }, among: ["Ana", "Beto"] },
			{ name: "Taxi", paid: { Caro: 60_000 }, among: ["Caro", "Dani"] },
		],
	});

const keyOf = (bill: Bill, description: string): string => {
	const transfers = getTransfers(bill);
	const index = describeTransfers(bill, transfers).indexOf(description);
	const transfer = transfers[index];
	if (!transfer) {
		throw new Error(`no transfer "${description}"`);
	}
	return transfer.key;
};

const payAll = (bill: Bill): Bill => payEveryTransfer(bill, NOW);

describe("paid marks and settling", () => {
	it("settles only when the last transfer is marked", () => {
		const bill = twoDebts();
		const once = togglePaid({
			bill,
			key: keyOf(bill, "Beto → Ana 50000"),
			now: NOW,
		});
		expect(once.settledAt).toBeUndefined();

		const twice = togglePaid({
			bill: once,
			key: keyOf(bill, "Dani → Caro 30000"),
			now: NOW,
		});
		expect(twice.settledAt).toBe(NOW);
	});

	it("unmarking any transfer opens a settled bill again", () => {
		const settled = payAll(twoDebts());
		const reopened = togglePaid({
			bill: settled,
			key: keyOf(settled, "Beto → Ana 50000"),
			now: NOW,
		});

		expect(reopened.settledAt).toBeUndefined();
		expect(reopened.paidTransfers).toHaveLength(1);
	});

	it("a bill where nobody owes anything never settles by itself", () => {
		const even = testBill({
			people: ["Ana", "Beto"],
			expenses: [{ name: "Vaca", paid: { Ana: 10_000, Beto: 10_000 } }],
		});
		const marked = togglePaid({ bill: even, key: "p1>p2:1", now: NOW });

		expect(marked.settledAt).toBeUndefined();
	});

	it("undo takes back the newest mark, even after a reload", () => {
		const bill = twoDebts();
		const lunch = keyOf(bill, "Beto → Ana 50000");
		const taxi = keyOf(bill, "Dani → Caro 30000");
		const settled = togglePaid({
			bill: togglePaid({ bill, key: taxi, now: NOW }),
			key: lunch,
			now: NOW,
		});

		const undone = undoLastPaid({ bill: settled, now: NOW });
		expect(undone.paidTransfers).toEqual([taxi]);
		expect(undone.settledAt).toBeUndefined();
	});

	it("undo with no marks left just reopens", () => {
		const bill = { ...twoDebts(), settledAt: NOW };
		expect(undoLastPaid({ bill, now: NOW }).settledAt).toBeUndefined();
	});

	it("reopen keeps the marks; the next toggle decides again", () => {
		const reopened = reopenBill(payAll(twoDebts()));
		expect(reopened.settledAt).toBeUndefined();
		expect(reopened.paidTransfers).toHaveLength(2);

		const key = keyOf(reopened, "Beto → Ana 50000");
		const off = togglePaid({ bill: reopened, key, now: NOW });
		const on = togglePaid({ bill: off, key, now: NOW + 1 });
		expect(on.settledAt).toBe(NOW + 1);
	});
});

describe("editing expenses after paying", () => {
	it("changing one expense drops only the marks it made stale", () => {
		const bill = twoDebts();
		const lunch = keyOf(bill, "Beto → Ana 50000");
		const taxi = keyOf(bill, "Dani → Caro 30000");
		const marked = togglePaid({
			bill: togglePaid({ bill, key: lunch, now: NOW }),
			key: taxi,
			now: NOW,
		});
		const taxiExpense = marked.expenses[1];
		if (!taxiExpense) {
			throw new Error("fixture has two expenses");
		}

		const edited = saveExpense(reopenBill(marked), {
			...taxiExpense,
			payments: [{ personId: "p3", amount: 80_000 }],
		});

		expect(describeTransfers(edited, getTransfers(edited))).toEqual([
			"Beto → Ana 50000",
			"Dani → Caro 40000",
		]);
		expect(edited.paidTransfers).toEqual([lunch]);
	});

	it("an edit that brings a transfer back to the same amount keeps its mark", () => {
		const bill = twoDebts();
		const lunch = keyOf(bill, "Beto → Ana 50000");
		const marked = togglePaid({ bill, key: lunch, now: NOW });
		const lunchExpense = marked.expenses[0];
		if (!lunchExpense) {
			throw new Error("fixture has two expenses");
		}

		const renamed = saveExpense(marked, {
			...lunchExpense,
			name: "Corrientazo",
		});
		expect(renamed.paidTransfers).toEqual([lunch]);
	});

	it("removing the only expense clears every mark", () => {
		const bill = testBill({
			people: ["Ana", "Beto"],
			expenses: [{ name: "Pizza", paid: { Ana: 40_000 } }],
		});
		const marked = togglePaid({
			bill,
			key: keyOf(bill, "Beto → Ana 20000"),
			now: NOW,
		});

		const emptied = removeExpense(reopenBill(marked), "e1");
		expect(emptied.paidTransfers).toEqual([]);
		expect(getTransfers(emptied)).toEqual([]);
	});

	it("a new expense gets the next free id, never a used one", () => {
		const bill = twoDebts();
		expect(newExpenseId(bill)).toBe("e3");
		expect(newExpenseId(removeExpense(bill, "e1"))).toBe("e3");
	});
});

describe("people", () => {
	it("names are unique ignoring case", () => {
		const bill = twoDebts();
		expect(isNameTaken(bill, "ANA")).toBe(true);
		expect(isNameTaken(bill, "Ana María")).toBe(false);
	});

	it("new people get the next id in order", () => {
		const bill = addPerson(twoDebts(), "Eva");
		expect(bill.people.at(-1)).toEqual({ id: "p5", name: "Eva" });
	});

	it("someone who only paid is still part of an expense", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			expenses: [{ name: "Domicilio", paid: { Ana: 30_000 }, among: ["Beto"] }],
		});

		expect(isInAnExpense(bill, "p1")).toBe(true);
		expect(isInAnExpense(bill, "p2")).toBe(true);
		expect(isInAnExpense(bill, "p3")).toBe(false);
	});
});
