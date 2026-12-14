import { describe, expect, it } from "vitest";

import { MAX_AMOUNT, MAX_PEOPLE } from "@/bills/contract";
import { getTransfers } from "@/bills/settlement";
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

	it("limits and extras travel with their person", async () => {
		const bill = testBill({
			people: ["Ana", "Beto", "Caro", "Oscar"],
			companions: { Oscar: ["Laura"] },
			adjust: { Caro: { cap: 60_000 }, Oscar: { extra: 30_000 } },
			expenses: [{ name: "Cena", paid: { Ana: 300_000 } }],
		});
		const back = await decodeBill(await encodeBill(bill));
		expect(back).toEqual(bill);
		expect(back?.people[2]?.adjust).toEqual({ mode: "cap", amount: 60_000 });
	});

	it("a link made before limits and extras existed still opens", async () => {
		const back = await decodeBill(await handMadeLink(validPayload));
		expect(back?.people.every((person) => person.adjust === undefined)).toBe(
			true,
		);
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

	it("drops marks for transfers the bill doesn't have", async () => {
		const back = await decodeBill(
			await handMadeLink({ ...validPayload, k: ["p1>p2"], s: 1 }),
		);
		expect(back?.paidTransfers).toEqual([]);
		expect(back?.settledAt).toBeUndefined();
	});

	it("isn't settled while a payment is still pending", async () => {
		const bill = night();
		const [first, second] = getTransfers(bill);
		expect(second).toBeDefined();
		const partly = {
			...bill,
			paidTransfers: [first?.key ?? ""],
			settledAt: 1,
		};
		const back = await decodeBill(await encodeBill(partly));
		expect(back?.paidTransfers).toEqual([first?.key]);
		expect(back?.settledAt).toBeUndefined();
	});

	it("keeps the marks that still match, once each", async () => {
		const back = await decodeBill(
			await handMadeLink({
				...validPayload,
				k: ["p2>p1", "p2>p1", "p1>p2"],
			}),
		);
		expect(back?.paidTransfers).toEqual(["p2>p1"]);
	});

	it("reads marks from older links, whatever amount they were made for", async () => {
		const back = await decodeBill(
			await handMadeLink({ ...validPayload, k: ["p2>p1:19999"] }),
		);
		expect(back?.paidTransfers).toEqual(["p2>p1"]);
	});

	it("a crew-sized bill fits in a QR", async () => {
		const payload = await encodeBill(night());
		expect(payload.length).toBeLessThan(400);
	});

	it("the hand-made baseline is accepted", async () => {
		expect(await decodeBill(await handMadeLink(validPayload))).not.toBeNull();
	});

	it("rejects a link too long to be ours, even one that would decode", async () => {
		// Unknown keys are dropped by the schema, and these digits barely compress.
		const noise = Array.from({ length: MAX_SHARE_PAYLOAD }, (_, index) =>
			((index * 7_919) % 9_973).toString(36),
		).join("");
		const short = await handMadeLink({ ...validPayload, noise: "x" });
		const long = await handMadeLink({ ...validPayload, noise });
		expect(await decodeBill(short)).not.toBeNull();
		expect(long.length).toBeGreaterThan(MAX_SHARE_PAYLOAD);
		expect(await decodeBill(long)).toBeNull();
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
			"an unknown way to adjust",
			{
				p: [
					["p1", "Ana", [], ["z", 10_000]],
					["p2", "Beto"],
				],
			},
		],
		[
			"a negative extra",
			{
				p: [
					["p1", "Ana", [], ["x", -1]],
					["p2", "Beto"],
				],
			},
		],
		[
			"a zero limit",
			{
				p: [
					["p1", "Ana", [], ["c", 0]],
					["p2", "Beto"],
				],
			},
		],
		[
			"a fractional limit",
			{
				p: [
					["p1", "Ana", [], ["c", 0.5]],
					["p2", "Beto"],
				],
			},
		],
		[
			"a limit above the maximum",
			{
				p: [
					["p1", "Ana", [], ["c", MAX_AMOUNT + 1]],
					["p2", "Beto"],
				],
			},
		],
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
