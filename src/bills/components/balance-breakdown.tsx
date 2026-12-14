import { SlidersHorizontalIcon } from "lucide-react";
import type { ReactNode } from "react";

import { billMoney } from "@/bills/bill-money";
import { ReasonLine } from "@/bills/components/reason-line";
import { ReceiptPaper } from "@/bills/components/receipt-paper";
import { ShareTable } from "@/bills/components/share-table";
import type { Bill } from "@/bills/contract";
import type { Balance, Transfer } from "@/bills/settlement";
import { settleTotal, transferRows } from "@/bills/split-lines";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { Button } from "@/ui/button";

/**
 * Under an open row, where someone's numbers come from, as a receipt: what
 * they paid, expense by expense; their part of every expense (a table), then
 * each limit or extra that moved it; and who they settle with. While the
 * split can still change, a button under it opens their adjust sheet.
 */
export const BalanceBreakdown = ({
	bill,
	name,
	balance,
	transfers,
	lang,
	isShort,
	onAdjust,
}: {
	bill: Bill;
	name: string;
	balance: Balance;
	transfers: Transfer[];
	lang: Locale;
	/** No balances while the limits don't cover the bill. */
	isShort: boolean;
	/** Opens their sheet; nothing to open once the split is frozen. */
	onAdjust: (() => void) | undefined;
}) => {
	const messages = getMessages(lang);
	const money = billMoney(bill, lang);
	const { personId } = balance;

	const payments = bill.expenses.flatMap((expense) =>
		expense.payments
			.filter((payment) => payment.personId === personId)
			.map((payment) => ({
				key: expense.id,
				label: expense.name,
				amount: money(payment.amount),
			})),
	);
	const paymentLines =
		payments.length > 0
			? payments
			: [{ key: "none", label: messages.bills.paidNothing, amount: "" }];
	const total = settleTotal({
		bill,
		personId,
		balance: balance.balance,
		transfers,
		lang,
	});

	const paid = (
		<div className="flex flex-col gap-1">
			<BreakdownTotal
				amount={money(balance.paid)}
				label={messages.bills.columnPaid}
			/>
			{paymentLines.map((line) => (
				<BreakdownLine amount={line.amount} key={line.key}>
					{line.label}
				</BreakdownLine>
			))}
		</div>
	);
	const share = (
		<div className="flex flex-col gap-1">
			<BreakdownTotal
				amount={money(balance.share)}
				label={messages.bills.columnShare}
			/>
			<ShareTable balance={balance} bill={bill} lang={lang} />
			{balance.reasons.length > 0 ? (
				<ul className="mt-1 flex flex-col gap-1.5">
					{balance.reasons.map((reason) => (
						<ReasonLine
							bill={bill}
							key={reason.kind}
							lang={lang}
							reason={reason}
						/>
					))}
				</ul>
			) : null}
		</div>
	);
	const settle = (
		<div className="flex flex-col gap-0.5">
			<BreakdownTotal
				amount={total.amount === 0 ? "" : money(total.amount)}
				label={total.label}
			/>
			{transferRows({ bill, personId, transfers, lang }).map((row) => (
				<BreakdownLine amount={money(row.amount)} key={row.key}>
					{row.label}
				</BreakdownLine>
			))}
			{total.pending > 0 ? (
				<p className="flex justify-between gap-2 font-bold text-sm">
					<span>{messages.bills.pending}</span>
					<span>{money(total.pending)}</span>
				</p>
			) : null}
		</div>
	);
	const sections = [
		{ key: "paid", content: paid },
		{ key: "share", content: share },
		...(isShort ? [] : [{ key: "settle", content: settle }]),
	];

	return (
		<div className="flex flex-col gap-3 rounded-xl bg-muted p-3">
			<ReceiptPaper bill={bill} lang={lang} name={name} sections={sections} />
			{onAdjust ? (
				<Button
					aria-haspopup="dialog"
					className="border-foreground"
					onClick={onAdjust}
					variant="outline"
				>
					<SlidersHorizontalIcon aria-hidden="true" />
					{interpolate(messages.bills.adjustPerson, { name })}
				</Button>
			) : null}
		</div>
	);
};

const BreakdownTotal = ({
	label,
	amount,
}: {
	label: string;
	amount: string;
}) => (
	<p className="flex justify-between gap-2 font-extrabold text-base">
		<span>{label}</span>
		<span>{amount}</span>
	</p>
);

const BreakdownLine = ({
	amount,
	children,
}: {
	amount: string;
	children: ReactNode;
}) => (
	<p className="flex justify-between gap-2 font-semibold text-muted-foreground text-sm">
		<span className="min-w-0">{children}</span>
		<span className="shrink-0">{amount}</span>
	</p>
);
