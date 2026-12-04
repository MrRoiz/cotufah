import { describe, expect, it } from "vitest";

import {
	addCompanion,
	addPerson,
	findInExpense,
	isBillFull,
	isNameTaken,
	newExpenseId,
	removeCompanion,
	removeExpense,
	removePerson,
	renamePerson,
	reopenBill,
	saveExpense,
	togglePaid,
	undoLastPaid,
} from "@/bills/bill-edits";
import { type Bill, billSchema, MAX_PEOPLE } from "@/bills/contract";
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
		expect(bill.people.at(-1)).toEqual({
			id: "p5",
			name: "Eva",
			companions: [],
		});
	});

	it("someone who only paid is still part of an expense", () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro"],
			expenses: [{ name: "Domicilio", paid: { Ana: 30_000 }, among: ["Beto"] }],
		});

		expect(findInExpense(bill, "p1")).toBe("Ana");
		expect(findInExpense(bill, "p2")).toBe("Beto");
		expect(findInExpense(bill, "p3")).toBeNull();
	});
});

describe("companions", () => {
	const crew = (): Bill =>
		testBill({
			people: ["Ana", "Oscar"],
			companions: { Oscar: ["Laura"] },
		});

	it("get `c` ids that keep counting across hosts", () => {
		const bill = addCompanion({
			bill: addCompanion({ bill: crew(), hostId: "p1", name: "Hijo" }),
			hostId: "p2",
			name: "Mamá",
		});

		expect(bill.people.map((person) => person.companions)).toEqual([
			[{ id: "c2", name: "Hijo" }],
			[
				{ id: "c1", name: "Laura" },
				{ id: "c3", name: "Mamá" },
			],
		]);
		expect(billSchema.safeParse(bill).success).toBe(true);
	});

	it("names are unique across people and companions, ignoring case", () => {
		const bill = crew();
		expect(isNameTaken(bill, "laura")).toBe(true);
		expect(isNameTaken(addPerson(bill, "Eva"), "EVA")).toBe(true);
		expect(isNameTaken(bill, "Laurita")).toBe(false);
	});

	it("count toward the most people a bill takes", () => {
		const people = Array.from(
			{ length: MAX_PEOPLE - 1 },
			(_, index) => `P${index + 1}`,
		);
		const almostFull = testBill({ people });
		expect(isBillFull(almostFull)).toBe(false);

		const full = addCompanion({ bill: almostFull, hostId: "p1", name: "Bebé" });
		expect(isBillFull(full)).toBe(true);
		expect(billSchema.safeParse(full).success).toBe(true);

		const tooMany = addCompanion({ bill: full, hostId: "p2", name: "Otro" });
		expect(billSchema.safeParse(tooMany).success).toBe(false);
	});

	it("a companion in an expense keeps their host in the bill", () => {
		const bill = testBill({
			people: ["Ana", "Oscar"],
			companions: { Oscar: ["Laura"] },
			expenses: [
				{ name: "Taxi", paid: { Ana: 20_000 }, among: ["Ana", "Laura"] },
			],
		});

		expect(findInExpense(bill, "p2")).toBe("Laura");
		expect(findInExpense(bill, "c1")).toBe("Laura");
	});

	it("a host in an expense does not keep a companion who is not", () => {
		const bill = testBill({
			people: ["Ana", "Oscar"],
			companions: { Oscar: ["Laura"] },
			expenses: [{ name: "Taxi", paid: { Oscar: 20_000 }, among: ["Ana"] }],
		});

		expect(findInExpense(bill, "p2")).toBe("Oscar");
		expect(findInExpense(bill, "c1")).toBeNull();
		expect(removeCompanion(bill, "c1").people[1]?.companions).toEqual([]);
	});

	it("stay with their host when the host is renamed", () => {
		const bill = renamePerson({ bill: crew(), personId: "p2", name: "Óscar" });
		expect(bill.people[1]).toEqual({
			id: "p2",
			name: "Óscar",
			companions: [{ id: "c1", name: "Laura" }],
		});
	});

	it("leave with their host", () => {
		const bill = removePerson(crew(), "p2");
		expect(bill.people).toEqual([{ id: "p1", name: "Ana", companions: [] }]);
		expect(isNameTaken(bill, "Laura")).toBe(false);
	});

	it("adding one leaves the expenses, and their paid marks, alone", () => {
		const paid = togglePaid({
			bill: twoDebts(),
			key: keyOf(twoDebts(), "Beto → Ana 50000"),
			now: NOW,
		});
		const bill = addCompanion({ bill: paid, hostId: "p2", name: "Nena" });

		expect(bill.expenses).toEqual(paid.expenses);
		expect(bill.paidTransfers).toEqual(paid.paidTransfers);
	});

	it("joining an expense later drops the paid marks it changes", () => {
		const paid = togglePaid({
			bill: twoDebts(),
			key: keyOf(twoDebts(), "Beto → Ana 50000"),
			now: NOW,
		});
		const withNena = addCompanion({ bill: paid, hostId: "p2", name: "Nena" });
		const lunch = withNena.expenses[0];
		if (!lunch) {
			throw new Error("no lunch");
		}

		// Nena joins lunch: Beto now owes his part and hers.
		const bill = saveExpense(withNena, {
			...lunch,
			participantIds: [...lunch.participantIds, "c1"],
		});

		expect(describeTransfers(bill, getTransfers(bill))).toContain(
			"Beto → Ana 66666",
		);
		expect(bill.paidTransfers).toEqual([]);
	});
});
