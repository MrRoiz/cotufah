import { useState } from "react";

import { newExpenseId, removeExpense, saveExpense } from "@/bills/bill-edits";
import {
	type Bill,
	type Expense,
	expenseSchema,
	MAX_AMOUNT,
} from "@/bills/contract";
import { formatAmountInput, parseAmount } from "@/bills/money";
import { billParticipants, findPerson } from "@/bills/people";
import { getBudget } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";

type PayerDraft = { personId: string; amountText: string };

/**
 * The expense being written: its name, who paid how much (as typed) and who
 * is in. Kept apart from the sheet so the payers and participants fields read
 * the same state, and the total is always the sum of what was typed.
 */
export const useExpenseDraft = ({
	bill,
	expense,
	lang,
}: {
	bill: Bill;
	/** The expense being edited; omitted when writing a new one. */
	expense?: Expense;
	lang: Locale;
}) => {
	const messages = getMessages(lang);
	const [name, setName] = useState(expense?.name ?? "");
	const [payers, setPayers] = useState<PayerDraft[]>(
		expense?.payments.map((payment) => ({
			personId: payment.personId,
			amountText: formatAmountInput({
				amount: payment.amount,
				currency: bill.currency,
				locale: lang,
			}),
		})) ?? [],
	);
	const [participantIds, setParticipantIds] = useState<string[]>(
		expense?.participantIds ??
			billParticipants(bill).map((participant) => participant.id),
	);
	const [error, setError] = useState<string | null>(null);

	const parsedPayments = payers.map((payer) => ({
		personId: payer.personId,
		amount: parseAmount(payer.amountText, bill.currency),
	}));
	const total = parsedPayments.reduce(
		(sum, payment) => sum + (payment.amount ?? 0),
		0,
	);

	const addPayer = (personId: string) => {
		setPayers([...payers, { personId, amountText: "" }]);
	};

	const removePayer = (personId: string) => {
		setPayers(payers.filter((payer) => payer.personId !== personId));
	};

	const setAmount = (personId: string, amountText: string) => {
		setPayers(
			payers.map((payer) =>
				payer.personId === personId ? { ...payer, amountText } : payer,
			),
		);
	};

	/** Keeps the bill's participant order, so stored ids read the same way. */
	const toggleParticipant = (participantId: string) => {
		const isIn = participantIds.includes(participantId);
		setParticipantIds(
			billParticipants(bill)
				.map((participant) => participant.id)
				.filter((id) =>
					id === participantId ? !isIn : participantIds.includes(id),
				),
		);
	};

	const id = expense?.id ?? newExpenseId(bill);

	/** The expense to save, or `null` after showing what is missing. */
	const build = (): Expense | null => {
		const problem = findProblem();
		if (problem) {
			setError(problem);
			return null;
		}
		const parsed = expenseSchema.safeParse({
			id,
			name,
			payments: parsedPayments,
			participantIds,
		});
		if (!parsed.success) {
			setError(messages.bills.saveError);
			return null;
		}
		return parsed.data;
	};

	// The shared counter counts this expense as typed so far, saved or not.
	// With nobody in it there is no one to split over, so it counts as absent.
	const typed = parsedPayments.flatMap(({ personId, amount }) =>
		amount ? [{ personId, amount }] : [],
	);
	const withDraft =
		participantIds.length === 0
			? removeExpense(bill, id)
			: saveExpense(bill, {
					id,
					name,
					payments: typed,
					participantIds,
				});

	const findProblem = (): string | null => {
		if (!name.trim()) {
			return messages.bills.nameRequired;
		}
		if (parsedPayments.length === 0) {
			return messages.bills.noPayer;
		}
		const unpaid = parsedPayments.find(
			(payment) => payment.amount === null || payment.amount > MAX_AMOUNT,
		);
		if (unpaid) {
			return interpolate(messages.bills.badAmount, {
				name: findPerson(bill, unpaid.personId).name,
			});
		}
		if (participantIds.length === 0) {
			return messages.bills.noParticipants;
		}
		return null;
	};

	return {
		name,
		setName,
		payers,
		participantIds,
		total,
		error,
		addPayer,
		removePayer,
		setAmount,
		toggleParticipant,
		build,
		budget: getBudget(withDraft),
	};
};

export type ExpenseDraft = ReturnType<typeof useExpenseDraft>;
