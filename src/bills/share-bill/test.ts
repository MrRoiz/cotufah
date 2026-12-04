import { describe, expect, it } from "vitest";

import { MAX_PEOPLE } from "@/bills/contract";
import { decodeBill, encodeBill } from "@/bills/share-bill";
import { payEveryTransfer, testBill } from "@/bills/test-bill";
import { bytesToBase64Url } from "@/lib/base64url";
import { deflateText } from "@/lib/deflate";
import { MAX_SHARE_PAYLOAD } from "@/lib/share-link";

const night = () =>
	testBill({
		people: ["Ana", "Beto", "Caro", "Dani"],
		expenses: [
			{ name: "Restaurante", paid: { Ana: 150_000, Beto: 50_000 } },
			{
				name: "Bar",
				paid: { Beto: 60_000, Caro: 30_000 },
				among: ["Ana", "Beto", "Caro"],
			},
		],
	});

/** A link made by hand, the way a broken or hostile one would be. */
const handMadeLink = async (payload: unknown): Promise<string> =>
	bytesToBase64Url(await deflateText(JSON.stringify(payload)));

const validPayload = {
	v: 1,
	i: "b1",
	n: "Cuenta",
	c: "COP",
	t: 0,
	p: [
		["p1", "Ana"],
		["p2", "Beto"],
	],
	e: [["e1", "Pizza", [["p1", 40_000]], ["p1", "p2"]]],
	k: [],
};

describe("share links", () => {
	it("a bill comes back exactly as it left", async () => {
		const bill = night();
		expect(await decodeBill(await encodeBill(bill))).toEqual(bill);
	});

	it("companions travel with their host", async () => {
		const bill = testBill({
			people: ["Ana", "Oscar"],
			companions: { Oscar: ["Laura", "Nena"] },
			expenses: [
				{ name: "Cena", paid: { Ana: 90_000 }, among: ["Ana", "Laura"] },
			],
		});
		expect(await decodeBill(await encodeBill(bill))).toEqual(bill);
	});

	it("a link made before companions existed still opens", async () => {
		const bill = await decodeBill(await handMadeLink(validPayload));
		expect(bill?.people.map((person) => person.companions)).toEqual([[], []]);
	});

	it("a settled bill stays settled, marks and all", async () => {
		const settled = payEveryTransfer(night(), 1_700_000_000_000);
		const decoded = await decodeBill(await encodeBill(settled));

		expect(decoded?.settledAt).toBe(settled.settledAt);
		expect(decoded?.paidTransfers).toEqual(settled.paidTransfers);
	});

	it("a crew-sized bill fits in a QR", async () => {
		const payload = await encodeBill(night());
		expect(payload.length).toBeLessThan(400);
	});

	it("the hand-made baseline is accepted", async () => {
		expect(await decodeBill(await handMadeLink(validPayload))).not.toBeNull();
	});

	it.each([
		["empty", ""],
		["not base64", "!!!***"],
		["not deflated", "aGVsbG8"],
		["too long to be ours", "A".repeat(MAX_SHARE_PAYLOAD + 1)],
	])("rejects a link that is %s", async (_, payload) => {
		expect(await decodeBill(payload)).toBeNull();
	});

	it.each([
		["an unknown person", { e: [["e1", "Pizza", [["p9", 40_000]], ["p1"]]] }],
		[
			"a payer twice",
			{
				e: [
					[
						"e1",
						"Pizza",
						[
							["p1", 1],
							["p1", 2],
						],
						["p1"],
					],
				],
			},
		],
		["a negative amount", { e: [["e1", "Pizza", [["p1", -5]], ["p1"]]] }],
		["a fractional peso", { e: [["e1", "Pizza", [["p1", 10.5]], ["p1"]]] }],
		["nobody sharing", { e: [["e1", "Pizza", [["p1", 10]], []]] }],
		["an unknown currency", { c: "EUR" }],
		[
			"two people with one id",
			{
				p: [
					["p1", "Ana"],
					["p1", "Beto"],
				],
			},
		],
		[
			"a blank name",
			{
				p: [
					["p1", "  "],
					["p2", "Beto"],
				],
			},
		],
		["another version", { v: 2 }],
		[
			"a companion who paid",
			{
				p: [
					["p1", "Ana"],
					["p2", "Oscar", [["c1", "Laura"]]],
				],
				e: [["e1", "Pizza", [["c1", 10]], ["p1"]]],
			},
		],
		[
			"an unknown companion sharing",
			{
				p: [
					["p1", "Ana"],
					["p2", "Oscar", [["c1", "Laura"]]],
				],
				e: [["e1", "Pizza", [["p1", 10]], ["c9"]]],
			},
		],
		[
			"a companion with a person's id",
			{
				p: [
					["p1", "Ana"],
					["p2", "Oscar", [["p1", "Laura"]]],
				],
			},
		],
		[
			"one companion under two hosts",
			{
				p: [
					["p1", "Ana", [["c1", "Laura"]]],
					["p2", "Oscar", [["c1", "Laura"]]],
				],
			},
		],
		[
			"a blank companion name",
			{
				p: [
					["p1", "Ana"],
					["p2", "Oscar", [["c1", " "]]],
				],
			},
		],
		[
			"more people and companions than a bill takes",
			{
				p: [
					["p1", "Ana"],
					[
						"p2",
						"Oscar",
						Array.from({ length: MAX_PEOPLE - 1 }, (_, index) => [
							`c${index + 1}`,
							`Amigo ${index + 1}`,
						]),
					],
				],
			},
		],
	])("rejects a bill with %s", async (_, change) => {
		expect(
			await decodeBill(await handMadeLink({ ...validPayload, ...change })),
		).toBeNull();
	});
});
