import { z } from "zod";

import { currencies } from "@/bills/money";

export const MAX_BILLS = 30;
/** Splitting needs someone to split with. */
export const MIN_PEOPLE = 2;
/** Counts everyone who can share an expense: people and their companions. */
export const MAX_PEOPLE = 20;
export const MAX_EXPENSES = 60;
export const MAX_NAME = 40;
/** Far above any real bill, far below `Number.MAX_SAFE_INTEGER`. */
export const MAX_AMOUNT = 1_000_000_000_000;

const idSchema = z.string().min(1).max(64);
const nameSchema = z.string().trim().min(1).max(MAX_NAME);

/** Someone a person pays for: they share expenses but never pay or get paid. */
const companionSchema = z.object({
	id: idSchema,
	name: nameSchema,
});

/**
 * How a person's part moves away from the fair one. `extra`: they put this
 * much more, taken off everyone else's part, per head. `cap`: they put at most
 * this much, and the rest of their part is spread over the others, per head.
 */
const adjustSchema = z.object({
	mode: z.enum(["extra", "cap"]),
	amount: z.number().int().positive().max(MAX_AMOUNT),
});

const personSchema = z.object({
	id: idSchema,
	name: nameSchema,
	/** Bills saved before companions existed have none. */
	companions: z.array(companionSchema).max(MAX_PEOPLE).default([]),
	/** Absent means "Lo justo": their fair part, like everyone else. */
	adjust: adjustSchema.optional(),
});

/** Amounts are integers in the currency's smallest unit: pesos, or cents. */
const paymentSchema = z.object({
	personId: idSchema,
	amount: z.number().int().positive().max(MAX_AMOUNT),
});

export const expenseSchema = z.object({
	id: idSchema,
	name: nameSchema,
	/** Who paid and how much; the expense's total is their sum. */
	payments: z.array(paymentSchema).min(1).max(MAX_PEOPLE),
	/** Who shares the cost, people or companions; the rest pay nothing for it. */
	participantIds: z.array(idSchema).min(1).max(MAX_PEOPLE),
});

/** Marks made before keys dropped the amount (`p2>p1:20000`) keep counting. */
const withoutAmount = (key: string): string => key.replace(/:\d+$/, "");

/**
 * One bill, as stored and as shared. Every payer must be one of the bill's
 * people, every participant one of its people or companions, and nobody pays
 * or joins the same expense twice: storage and share links are both trust
 * boundaries.
 */
export const billSchema = z
	.object({
		id: idSchema,
		name: nameSchema,
		currency: z.enum(currencies),
		createdAt: z.number().int().nonnegative(),
		people: z.array(personSchema).max(MAX_PEOPLE),
		expenses: z.array(expenseSchema).max(MAX_EXPENSES),
		/** Keys of the transfers marked as paid (see `transferKey`). */
		paidTransfers: z
			.array(z.string().max(160).transform(withoutAmount))
			.max(MAX_PEOPLE * MAX_PEOPLE),
		/** Set when the last transfer is paid: the bill is read-only from then on. */
		settledAt: z.number().int().nonnegative().optional(),
	})
	.superRefine((bill, context) => {
		const personIds = new Set(bill.people.map((person) => person.id));
		const companionIds = bill.people.flatMap((person) =>
			person.companions.map((companion) => companion.id),
		);
		const participantIds = new Set([...personIds, ...companionIds]);
		const everyoneCount = bill.people.length + companionIds.length;
		const hasUniqueIds = participantIds.size === everyoneCount;
		if (!hasUniqueIds) {
			context.addIssue({ code: "custom", message: "duplicate person id" });
		}
		if (everyoneCount > MAX_PEOPLE) {
			context.addIssue({ code: "custom", message: "too many people" });
		}

		for (const expense of bill.expenses) {
			const payerIds = expense.payments.map((payment) => payment.personId);
			const isKnown =
				payerIds.every((id) => personIds.has(id)) &&
				expense.participantIds.every((id) => participantIds.has(id));
			const isUnique =
				new Set(payerIds).size === payerIds.length &&
				new Set(expense.participantIds).size === expense.participantIds.length;
			if (!isKnown || !isUnique) {
				context.addIssue({
					code: "custom",
					message: `expense ${expense.id} names an unknown or repeated person`,
				});
			}
		}
	});

export type Adjust = z.infer<typeof adjustSchema>;
export type Companion = z.infer<typeof companionSchema>;
export type Person = z.infer<typeof personSchema>;
export type Expense = z.infer<typeof expenseSchema>;
export type Bill = z.infer<typeof billSchema>;
