import { z } from "zod";

import { currencies } from "@/bills/money";

export const MAX_BILLS = 30;
/** Splitting needs someone to split with. */
export const MIN_PEOPLE = 2;
export const MAX_PEOPLE = 20;
export const MAX_EXPENSES = 60;
export const MAX_NAME = 40;
/** Far above any real bill, far below `Number.MAX_SAFE_INTEGER`. */
export const MAX_AMOUNT = 1_000_000_000_000;

const idSchema = z.string().min(1).max(64);
const nameSchema = z.string().trim().min(1).max(MAX_NAME);

const personSchema = z.object({
	id: idSchema,
	name: nameSchema,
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
	/** Who shares the cost; everyone else pays nothing for it. */
	participantIds: z.array(idSchema).min(1).max(MAX_PEOPLE),
});

/**
 * One bill, as stored and as shared. Every id an expense names must be one of
 * the bill's people, and nobody pays or joins the same expense twice: storage
 * and share links are both trust boundaries.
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
		paidTransfers: z.array(z.string().max(160)).max(MAX_PEOPLE * MAX_PEOPLE),
		/** Set when the last transfer is paid: the bill is read-only from then on. */
		settledAt: z.number().int().nonnegative().optional(),
	})
	.superRefine((bill, context) => {
		const personIds = new Set(bill.people.map((person) => person.id));
		const hasUniquePeople = personIds.size === bill.people.length;
		if (!hasUniquePeople) {
			context.addIssue({ code: "custom", message: "duplicate person id" });
		}

		for (const expense of bill.expenses) {
			const payerIds = expense.payments.map((payment) => payment.personId);
			const ids = [...payerIds, ...expense.participantIds];
			const isKnown = ids.every((id) => personIds.has(id));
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

export type Person = z.infer<typeof personSchema>;
export type Expense = z.infer<typeof expenseSchema>;
export type Bill = z.infer<typeof billSchema>;
