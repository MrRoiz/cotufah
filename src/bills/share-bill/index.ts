import { z } from "zod";

import { type Bill, billSchema } from "@/bills/contract";
import { base64UrlToBytes, bytesToBase64Url } from "@/lib/base64url";
import { deflateText, inflateText } from "@/lib/deflate";
import { MAX_SHARE_PAYLOAD } from "@/lib/share-link";

/**
 * Short keys and tuples instead of objects: a 4-person, 3-expense bill fits
 * a QR comfortably. The decoded bill still goes through `billSchema`.
 */
const shareSchema = z.object({
	v: z.literal(1),
	i: z.string(),
	n: z.string(),
	c: z.string(),
	t: z.number(),
	/** `[id, name]`, plus `[[id, name]…]` of companions when there are any. */
	p: z.array(
		z.union([
			z.tuple([z.string(), z.string()]),
			z.tuple([
				z.string(),
				z.string(),
				z.array(z.tuple([z.string(), z.string()])),
			]),
		]),
	),
	e: z.array(
		z.tuple([
			z.string(),
			z.string(),
			z.array(z.tuple([z.string(), z.number()])),
			z.array(z.string()),
		]),
	),
	k: z.array(z.string()),
	s: z.number().optional(),
});

type SharePayload = z.infer<typeof shareSchema>;

/** The whole bill travels in the link: no server ever sees it. */
export const encodeBill = async (bill: Bill): Promise<string> => {
	const payload: SharePayload = {
		v: 1,
		i: bill.id,
		n: bill.name,
		c: bill.currency,
		t: bill.createdAt,
		p: bill.people.map((person) =>
			person.companions.length > 0
				? [
						person.id,
						person.name,
						person.companions.map((companion) => [
							companion.id,
							companion.name,
						]),
					]
				: [person.id, person.name],
		),
		e: bill.expenses.map((expense) => [
			expense.id,
			expense.name,
			expense.payments.map((payment) => [payment.personId, payment.amount]),
			expense.participantIds,
		]),
		k: bill.paidTransfers,
		s: bill.settledAt,
	};
	return bytesToBase64Url(await deflateText(JSON.stringify(payload)));
};

export const decodeBill = async (payload: string): Promise<Bill | null> => {
	if (!payload || payload.length > MAX_SHARE_PAYLOAD) {
		return null;
	}
	try {
		const json = await inflateText(base64UrlToBytes(payload));
		const shared = shareSchema.safeParse(JSON.parse(json));
		if (!shared.success) {
			return null;
		}
		const bill = billSchema.safeParse({
			id: shared.data.i,
			name: shared.data.n,
			currency: shared.data.c,
			createdAt: shared.data.t,
			people: shared.data.p.map(([id, name, companions = []]) => ({
				id,
				name,
				companions: companions.map(([companionId, companionName]) => ({
					id: companionId,
					name: companionName,
				})),
			})),
			expenses: shared.data.e.map(([id, name, payments, participantIds]) => ({
				id,
				name,
				payments: payments.map(([personId, amount]) => ({ personId, amount })),
				participantIds,
			})),
			paidTransfers: shared.data.k,
			settledAt: shared.data.s,
		});
		return bill.success ? bill.data : null;
	} catch {
		return null;
	}
};
