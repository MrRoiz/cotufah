import { describe, expect, it } from "vitest";

import { billMoney } from "@/bills/bill-money";
import { getReceipt } from "@/bills/receipt";
import { getSplit, getTransfers } from "@/bills/settlement";
import { testBill } from "@/bills/test-bill";

/** Oscar brings Laura, Random's limit trims 5.000 off his 45.000, and Cris skips the taxi. */
const night = testBill({
	people: ["Oscar", "Cris", "Random"],
	companions: { Oscar: ["Laura"] },
	adjust: { Random: { cap: 40_000 } },
	expenses: [
		{ name: "Cerveza", paid: { Cris: 80_000 } },
		{ name: "Carne", paid: { Oscar: 70_001 } },
		{ name: "Taxi", paid: { Oscar: 15_000 }, among: ["Oscar", "Random"] },
	],
});
const money = billMoney(night, "es");

const receiptOf = (personName: string, isShort = false) => {
	const person = night.people.find((entry) => entry.name === personName);
	const balance = getSplit(night).balances.find(
		(entry) => entry.personId === person?.id,
	);
	if (!person || !balance) {
		throw new Error(`no balance for ${personName}`);
	}
	return getReceipt({
		bill: night,
		balance,
		transfers: getTransfers(night),
		name: person.name,
		lang: "es",
		isShort,
	});
};

describe("getReceipt", () => {
	it("prints the bill, whose receipt it is and a thank-you", () => {
		const receipt = receiptOf("Random");
		expect(receipt.title).toBe("Test");
		expect(receipt.subtitle).toMatch(/^Recibo de Random · /);
		expect(receipt.thanks).toBe("¡Gracias por el parche!");
	});

	it("says when someone paid nothing", () => {
		expect(receiptOf("Random").paid).toEqual({
			label: "Pagó",
			amount: money(0),
			lines: [{ key: "none", label: "No pagó ningún gasto", amount: "" }],
		});
	});

	it("lists each payment someone made", () => {
		expect(receiptOf("Oscar").paid.lines).toEqual([
			{ key: "e2", label: "Carne", amount: money(70_001) },
			{ key: "e3", label: "Taxi", amount: money(15_000) },
		]);
	});

	it("marks an uneven split with ≈, a host's heads with ×, and keeps the expenses they missed", () => {
		const [cerveza, carne] = receiptOf("Oscar").share.rows;
		expect(cerveza).toMatchObject({
			name: "Cerveza",
			isIn: true,
			detail: `${money(80_000)} entre 4`,
			each: `${money(20_000)} ×2`,
		});
		expect(carne).toMatchObject({ each: `≈ ${money(17_500)} ×2` });

		const [, , taxi] = receiptOf("Cris").share.rows;
		expect(taxi).toEqual({
			key: "e3",
			name: "Taxi",
			isIn: false,
			note: "No entró",
		});
	});

	it("says why a part moved, with the signed amount", () => {
		expect(receiptOf("Random").share.reasons).toEqual([
			{
				key: "capOwn",
				label: `Su límite es ${money(40_000)}`,
				amount: `−${money(5_000)}`,
				isCap: true,
			},
		]);
	});

	it("lists who someone settles with", () => {
		const settle = receiptOf("Random").settle;
		expect(settle?.label).toBe("Tiene que poner");
		expect(settle?.amount).toBe(money(40_000));
		expect(settle?.lines.map((line) => line.label)).toEqual(
			getTransfers(night)
				.filter((transfer) => transfer.fromId === "p3")
				.map((transfer) => (transfer.toId === "p1" ? "A Oscar" : "A Cris")),
		);
		expect(settle?.pending).toBeNull();
	});

	it("leaves the settling out while the limits don't cover the bill", () => {
		expect(receiptOf("Random", true).settle).toBeNull();
	});
});
