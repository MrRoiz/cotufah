import { describe, expect, it } from "vitest";

import {
	addCompanion,
	addPerson,
	adjustProblem,
	findInExpense,
	isBillFull,
	isFrozen,
	isNameTaken,
	newExpenseId,
	paidCheck,
	removeCompanion,
	removeExpense,
	removePerson,
	renamePerson,
	saveExpense,
	setAdjust,
	togglePaid,
	undoLastPaid,
} from "@/bills/bill-edits";
import {
	type Bill,
	billSchema,
	MAX_AMOUNT,
	MAX_PEOPLE,
} from "@/bills/contract";
import { extraMax, getTransfers } from "@/bills/settlement";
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
		const marked = togglePaid({ bill: even, key: "p1>p2", now: NOW });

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

	it("undo after settling reopens with the other marks kept", () => {
		const undone = undoLastPaid({ bill: payAll(twoDebts()), now: NOW });
		expect(undone.settledAt).toBeUndefined();
		expect(undone.paidTransfers).toHaveLength(1);
		expect(isFrozen(undone)).toBe(true);
	});
});

describe("paidCheck: which taps ask first", () => {
	const bill = twoDebts();
	const lunch = keyOf(bill, "Beto → Ana 50000");
	const taxi = keyOf(bill, "Dani → Caro 30000");
	const one = togglePaid({ bill, key: lunch, now: NOW });
	const both = togglePaid({ bill: one, key: taxi, now: NOW });

	it("the first mark asks, because it freezes the split", () => {
		expect(paidCheck({ bill, key: lunch })).toBe("firstMark");
	});

	it("the marks after it are one tap", () => {
		expect(paidCheck({ bill: one, key: taxi })).toBeNull();
	});

	it("unmarking asks, and says when it is the only mark", () => {
		expect(paidCheck({ bill: both, key: lunch })).toBe("unmark");
		expect(paidCheck({ bill: one, key: lunch })).toBe("unmarkLast");
	});
});

describe("a paid mark freezes the split", () => {
	const marked = (): Bill => {
		const bill = addCompanion({ bill: twoDebts(), hostId: "p2", name: "Nena" });
		return togglePaid({ bill, key: keyOf(bill, "Beto → Ana 50000"), now: NOW });
	};

	it("every edit that moves money keeps the bill as it is", () => {
		const bill = marked();
		const lunch = bill.expenses[0];
		if (!lunch) {
			throw new Error("fixture has two expenses");
		}
		expect(isFrozen(bill)).toBe(true);
		const edits: Bill[] = [
			saveExpense(bill, {
				...lunch,
				payments: [{ personId: "p1", amount: 1 }],
			}),
			saveExpense(bill, { ...lunch, id: newExpenseId(bill) }),
			removeExpense(bill, "e1"),
			addPerson(bill, "Eli"),
			removePerson(bill, "p4"),
			addCompanion({ bill, hostId: "p2", name: "Lulú" }),
			removeCompanion(bill, "c1"),
			setAdjust({ bill, personId: "p2", adjust: { mode: "cap", amount: 1 } }),
		];
		for (const edited of edits) {
			expect(edited).toBe(bill);
		}
	});

	it("names can still change", () => {
		const bill = renamePerson({
			bill: marked(),
			personId: "p2",
			name: "Betico",
		});
		expect(bill.people[1]?.name).toBe("Betico");
		expect(bill.paidTransfers).toHaveLength(1);
	});

	it("unmarking every payment opens it again", () => {
		const bill = marked();
		const open = togglePaid({
			bill,
			key: bill.paidTransfers[0] ?? "",
			now: NOW,
		});
		expect(isFrozen(open)).toBe(false);
		expect(removeExpense(open, "e1").expenses).toHaveLength(1);
	});

	it("a settled bill stays frozen until its marks are taken back", () => {
		const settled = payAll(twoDebts());
		expect(isFrozen(settled)).toBe(true);
		expect(addPerson(settled, "Eli")).toBe(settled);
	});

	it("a new expense gets the next free id, never a used one", () => {
		const bill = twoDebts();
		expect(newExpenseId(bill)).toBe("e3");
		expect(newExpenseId(removeExpense(bill, "e1"))).toBe("e3");
	});
});

/**
 * Marks saved before keys dropped the amount, on the 25 Dic night: back then
 * Random owed Oscar 27.499 and Cris 22.501; today the split says 27.500 and
 * 22.500. Each bill goes through `billSchema`, as storage reads it.
 */
describe("marks saved with the amount in the key", () => {
	const night = testBill({
		people: ["Oscar", "Cris", "Random"],
		adjust: { Random: { cap: 50_000 } },
		expenses: [
			{ name: "Cerveza", paid: { Cris: 80_000 } },
			{ name: "Carne", paid: { Oscar: 70_000 } },
			{ name: "Taxi", paid: { Oscar: 15_000 } },
		],
	});
	const stored = (paidTransfers: string[], settledAt?: number): Bill =>
		billSchema.parse({ ...night, paidTransfers, settledAt });

	it("still mark today's transfer, even though its amount moved", () => {
		const bill = stored(["p3>p1:27499"]);
		expect(bill.paidTransfers).toEqual([keyOf(bill, "Random → Oscar 27500")]);
		expect(isFrozen(bill)).toBe(true);
		expect(bill.settledAt).toBeUndefined();
	});

	it("can be taken back, which unfreezes the bill", () => {
		const bill = stored(["p3>p1:27499"]);
		const key = keyOf(bill, "Random → Oscar 27500");
		expect(paidCheck({ bill, key })).toBe("unmarkLast");

		const unmarked = togglePaid({ bill, key, now: NOW });
		expect(unmarked.paidTransfers).toEqual([]);
		expect(isFrozen(unmarked)).toBe(false);
	});

	it("a bill settled back then stays settled, and undo still reopens it", () => {
		const bill = stored(["p3>p1:27499", "p3>p2:22501"], NOW);
		expect(bill.settledAt).toBe(NOW);
		expect(bill.paidTransfers).toEqual([
			keyOf(bill, "Random → Oscar 27500"),
			keyOf(bill, "Random → Cris 22500"),
		]);

		const undone = undoLastPaid({ bill, now: NOW });
		expect(undone.settledAt).toBeUndefined();
		expect(undone.paidTransfers).toEqual([keyOf(bill, "Random → Oscar 27500")]);
	});

	it("a new mark joins the old one and settles the bill", () => {
		const bill = stored(["p3>p1:27499"]);
		const settled = togglePaid({
			bill,
			key: keyOf(bill, "Random → Cris 22500"),
			now: NOW,
		});
		expect(settled.settledAt).toBe(NOW);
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

	it("ids that don't end in a number don't stop the count", () => {
		// A bill from elsewhere can carry any id the contract allows.
		const base = testBill({ people: ["Ana", "Beto"] });
		const bill = billSchema.parse({
			...base,
			people: base.people.map((person) =>
				person.id === "p1" ? { ...person, id: "ana" } : person,
			),
		});
		expect(addPerson(bill, "Eva").people.at(-1)?.id).toBe("p3");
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
});

describe("limits and extras", () => {
	const four = () =>
		testBill({
			people: ["Ana", "Beto", "Caro", "Oscar"],
			expenses: [
				{ name: "Restaurante", paid: { Ana: 240_000 } },
				{ name: "Bar", paid: { Beto: 120_000 } },
			],
		});

	it("setAdjust sets, changes and clears what someone puts in", () => {
		const capped = setAdjust({
			bill: four(),
			personId: "p3",
			adjust: { mode: "cap", amount: 60_000 },
		});
		expect(capped.people[2]?.adjust).toEqual({ mode: "cap", amount: 60_000 });
		const extra = setAdjust({
			bill: capped,
			personId: "p3",
			adjust: { mode: "extra", amount: 5_000 },
		});
		expect(extra.people[2]?.adjust).toEqual({ mode: "extra", amount: 5_000 });
		const fair = setAdjust({ bill: extra, personId: "p3", adjust: undefined });
		expect(fair.people[2]).toEqual({ id: "p3", name: "Caro", companions: [] });
		const zero = setAdjust({
			bill: extra,
			personId: "p3",
			adjust: { mode: "cap", amount: 0 },
		});
		expect(zero.people[2]?.adjust).toBeUndefined();
		// Whatever is set, the bill is still one the app can store.
		expect(billSchema.safeParse(extra).success).toBe(true);
	});

	it("removing someone takes what they put in with them", () => {
		// Oscar joined nothing but put in more: without him, it's the fair split.
		const restaurante = {
			name: "Restaurante",
			paid: { Ana: 240_000 },
			among: ["Ana", "Beto", "Caro"],
		};
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Oscar"],
			adjust: { Oscar: { extra: 30_000 } },
			expenses: [restaurante],
		});
		const fair = testBill({
			people: ["Ana", "Beto", "Caro"],
			expenses: [restaurante],
		});
		const transfersOf = (of: Bill) => describeTransfers(of, getTransfers(of));
		expect(transfersOf(bill)).not.toEqual(transfersOf(fair));
		expect(transfersOf(removePerson(bill, "p4"))).toEqual(transfersOf(fair));
	});

	it("adjustProblem says what still stops an adjust from being saved", () => {
		const bill = four();
		const check = (
			personId: string,
			adjust: Parameters<typeof adjustProblem>[0]["adjust"],
		) => adjustProblem({ bill, personId, adjust });
		// Lo justo always saves; an amount still being typed doesn't.
		expect(check("p3", undefined)).toBeNull();
		expect(check("p3", { mode: "cap", amount: null })).toBe("needsAmount");
		expect(check("p3", { mode: "extra", amount: 0 })).toBe("needsAmount");
		expect(check("p3", { mode: "cap", amount: MAX_AMOUNT + 1 })).toBe(
			"needsAmount",
		);
		// Caro can put in at most what everyone else owes.
		const max = extraMax(bill, "p3");
		expect(check("p3", { mode: "extra", amount: max })).toBeNull();
		expect(check("p3", { mode: "extra", amount: max + 1 })).toBe("overMax");
		// A limit is fine while someone without one can cover the rest…
		expect(check("p3", { mode: "cap", amount: 1 })).toBeNull();
		// …but not when it leaves the bill short.
		const capped = testBill({
			people: ["Ana", "Beto"],
			adjust: { Ana: { cap: 10_000 } },
			expenses: [{ name: "Pizza", paid: { Ana: 40_000 } }],
		});
		expect(
			adjustProblem({
				bill: capped,
				personId: "p2",
				adjust: { mode: "cap", amount: 10_000 },
			}),
		).toBe("short");
		// Raising a limit on a bill that is already short is fine.
		const short = setAdjust({
			bill: capped,
			personId: "p2",
			adjust: { mode: "cap", amount: 1_000 },
		});
		expect(
			adjustProblem({
				bill: short,
				personId: "p1",
				adjust: { mode: "cap", amount: 20_000 },
			}),
		).toBeNull();
	});

	it("an amount of exactly MAX_AMOUNT still saves", () => {
		expect(
			adjustProblem({
				bill: four(),
				personId: "p3",
				adjust: { mode: "cap", amount: MAX_AMOUNT },
			}),
		).toBeNull();
	});

	it("a bill whose limits don't add up has nothing to pay and never settles", () => {
		const bill = testBill({
			people: ["Ana", "Beto"],
			adjust: { Ana: { cap: 1_000 }, Beto: { cap: 1_000 } },
			expenses: [{ name: "Pizza", paid: { Ana: 40_000 } }],
		});
		expect(getTransfers(bill)).toEqual([]);
		expect(payAll(bill).settledAt).toBeUndefined();
	});
});
