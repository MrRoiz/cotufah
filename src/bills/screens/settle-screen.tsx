import { Link } from "@tanstack/react-router";
import { LockIcon } from "lucide-react";
import { togglePaid, undoLastPaid } from "@/bills/bill-edits";
import { billMoney } from "@/bills/bill-money";
import { BalancesTable } from "@/bills/components/balances-table";
import { BillNotFound } from "@/bills/components/bill-not-found";
import { BudgetCounter } from "@/bills/components/budget-counter";
import { PayerCard } from "@/bills/components/payer-card";
import { ShareBillButton } from "@/bills/components/share-bill-button";
import { useSavedBill } from "@/bills/hooks/use-saved-bill";
import { settleStatus } from "@/bills/settle-status";
import {
	balanceOf,
	billTotal,
	getBudget,
	getSplit,
	getTransfers,
	groupByPayer,
} from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";
import { AppShell } from "@/layout/app-shell";
import { AppPageHeader } from "@/ui/app-page-header";
import { BackLink } from "@/ui/back-link";
import { Button } from "@/ui/button";
import { Kicker } from "@/ui/kicker";

/**
 * Who pays whom: one receipt-like card per payer, with a "paid" mark per
 * transfer. Marking the last one settles the bill; "undo" right there takes
 * that last mark back. Below, the table where tapping someone sets how much
 * they put in, until the first payment is marked.
 */
export const SettleScreen = ({
	lang,
	billId,
}: {
	lang: Locale;
	billId: string;
}) => {
	const messages = getMessages(lang);
	const { bill, update, error } = useSavedBill({ billId, lang });

	if (!bill) {
		return <BillNotFound lang={lang} />;
	}

	const money = billMoney(bill, lang);
	const split = getSplit(bill);
	const isShort = split.missing > 0;
	const isSettled = bill.settledAt !== undefined;
	const params = { lang, billId: bill.id };

	const footer = isSettled ? (
		<>
			<Button
				className="border-foreground"
				onClick={() => update(undoLastPaid({ bill, now: Date.now() }))}
				size="lg"
				variant="outline"
			>
				{messages.bills.undo}
			</Button>
			<Button asChild size="lg" variant="sticker">
				<Link params={params} to="/$lang/bills/$billId">
					<LockIcon aria-hidden="true" />
					{messages.bills.seeSettled}
				</Link>
			</Button>
		</>
	) : (
		<>
			<Button asChild className="border-foreground" size="lg" variant="outline">
				<Link params={params} to="/$lang/bills/$billId">
					{messages.bills.editExpenses}
				</Link>
			</Button>
			<ShareBillButton bill={bill} lang={lang} />
		</>
	);

	return (
		<AppShell
			footer={
				<div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-2.5">
					{footer}
				</div>
			}
		>
			<AppPageHeader
				aside={
					<p className="flex shrink-0 flex-col items-end text-right">
						<span className="font-bold text-muted-foreground text-xs">
							{messages.bills.billTotal}
						</span>
						<strong className="font-extrabold text-lg tabular-nums">
							{money(billTotal(bill))}
						</strong>
					</p>
				}
				back={
					<BackLink
						label={messages.common.back}
						params={params}
						to="/$lang/bills/$billId"
					/>
				}
				subtitle={bill.name}
				title={messages.bills.settleTitle}
			/>

			<div className="flex flex-col gap-5">
				<Kicker accent="cyan">{messages.bills.settleKicker}</Kicker>
				<p aria-live="polite" className="text-muted-foreground">
					{settleStatus({ bill, split, lang })}
				</p>

				{isShort ? (
					<BudgetCounter
						bill={bill}
						budget={getBudget(bill, split)}
						isAlert
						lang={lang}
					>
						<p className="text-sm">{messages.bills.shortBody}</p>
					</BudgetCounter>
				) : (
					<ol className="flex flex-col gap-2.5">
						{groupByPayer(getTransfers(bill, split)).map((group) => (
							<PayerCard
								balance={balanceOf(split, group.fromId)}
								bill={bill}
								group={group}
								key={group.fromId}
								lang={lang}
								onToggle={(transfer) =>
									update(
										togglePaid({ bill, key: transfer.key, now: Date.now() }),
									)
								}
							/>
						))}
					</ol>
				)}

				{error ? (
					<p className="font-bold text-destructive text-sm" role="alert">
						{error}
					</p>
				) : null}

				<BalancesTable
					bill={bill}
					lang={lang}
					onChange={update}
					split={split}
				/>
			</div>
		</AppShell>
	);
};
