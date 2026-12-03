import { Link } from "@tanstack/react-router";
import { LockIcon } from "lucide-react";

import { togglePaid, undoLastPaid } from "@/bills/bill-edits";
import { BalancesTable } from "@/bills/components/balances-table";
import { BillNotFound } from "@/bills/components/bill-not-found";
import { ShareBillButton } from "@/bills/components/share-bill-button";
import { TransferCard } from "@/bills/components/transfer-card";
import { useSavedBill } from "@/bills/hooks/use-saved-bill";
import { settleStatus } from "@/bills/settle-status";
import { getTransfers } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";
import { AppShell } from "@/layout/app-shell";
import { AppPageHeader } from "@/ui/app-page-header";
import { BackLink } from "@/ui/back-link";
import { Button } from "@/ui/button";
import { Kicker } from "@/ui/kicker";

/**
 * Who pays whom, with a "paid" mark per transfer. Marking the last one
 * settles the bill; "undo" right there takes that last mark back.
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
					{settleStatus({ bill, lang })}
				</p>

				<ol className="flex flex-col gap-2.5">
					{getTransfers(bill).map((transfer) => (
						<TransferCard
							bill={bill}
							isLocked={isSettled}
							isPaid={bill.paidTransfers.includes(transfer.key)}
							key={transfer.key}
							lang={lang}
							onToggle={() =>
								update(togglePaid({ bill, key: transfer.key, now: Date.now() }))
							}
							transfer={transfer}
						/>
					))}
				</ol>

				{error ? (
					<p className="font-bold text-destructive text-sm" role="alert">
						{error}
					</p>
				) : null}

				<BalancesTable bill={bill} lang={lang} />
			</div>
		</AppShell>
	);
};
