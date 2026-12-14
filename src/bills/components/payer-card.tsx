import { billMoney } from "@/bills/bill-money";
import { PaidButton } from "@/bills/components/paid-button";
import { PaidCount } from "@/bills/components/paid-count";
import { PayerDetails } from "@/bills/components/payer-details";
import type { Bill } from "@/bills/contract";
import { findPerson } from "@/bills/people";
import type { Balance, PayerGroup, Transfer } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { cn } from "@/lib/utils";
import { PlayerAvatar } from "@/ui/player-avatar";

/**
 * One card per payer, like a receipt: what they pay in total, then one row
 * per person when they pay several, each with its own "paid" toggle. Under
 * a divider, why their part is what it is.
 */
export const PayerCard = ({
	bill,
	group: { fromId, transfers },
	balance,
	lang,
	onToggle,
}: {
	bill: Bill;
	group: PayerGroup;
	balance: Balance | undefined;
	lang: Locale;
	onToggle: (transfer: Transfer) => void;
}) => {
	const messages = getMessages(lang);
	const money = billMoney(bill, lang);
	const { name: from, seat } = findPerson(bill, fromId);
	const isPaid = (transfer: Transfer) =>
		bill.paidTransfers.includes(transfer.key);
	const total = transfers.reduce((sum, transfer) => sum + transfer.amount, 0);
	const paidCount = transfers.filter(isPaid).length;
	const isAllPaid = paidCount === transfers.length;
	const single = transfers.length === 1 ? transfers[0] : undefined;

	const toggle = (transfer: Transfer) => (
		<PaidButton
			isLocked={bill.settledAt !== undefined}
			isPaid={isPaid(transfer)}
			label={interpolate(messages.bills.paidLabel, {
				from,
				to: findPerson(bill, transfer.toId).name,
			})}
			lang={lang}
			onClick={() => onToggle(transfer)}
		/>
	);

	return (
		<li
			className={cn(
				"flex flex-col gap-2 rounded-xl border-2 border-foreground bg-card py-2 pr-2 pl-2.5",
				isAllPaid ? null : "shadow-sticker",
			)}
		>
			<div className="flex items-center gap-3">
				<PlayerAvatar className="size-10" name={from} seat={seat} />
				<span className="flex min-w-0 flex-1 flex-col">
					<strong
						className={cn(
							"font-extrabold text-2xl leading-tight tracking-tight",
							isAllPaid && "text-muted-foreground line-through",
						)}
					>
						{money(total)}
					</strong>
					<span className="break-words text-muted-foreground text-sm">
						{single
							? interpolate(messages.bills.pays, {
									from,
									to: findPerson(bill, single.toId).name,
								})
							: interpolate(messages.bills.paysMany, {
									from,
									count: transfers.length,
								})}
					</span>
				</span>
				{single ? (
					toggle(single)
				) : (
					<PaidCount done={paidCount} lang={lang} total={transfers.length} />
				)}
			</div>

			{single ? null : (
				<ul className="flex flex-col">
					{transfers.map((transfer) => {
						const to = findPerson(bill, transfer.toId);
						return (
							<li
								className="flex min-h-13 items-center gap-2.5 border-input border-t-2 border-dashed"
								key={transfer.key}
							>
								<PlayerAvatar name={to.name} seat={to.seat} />
								<span className="min-w-0 flex-1 truncate font-bold">
									{to.name}
								</span>
								<strong
									className={cn(
										"font-extrabold tabular-nums",
										isPaid(transfer) && "text-muted-foreground line-through",
									)}
								>
									{money(transfer.amount)}
								</strong>
								{toggle(transfer)}
							</li>
						);
					})}
				</ul>
			)}

			{balance ? (
				<PayerDetails balance={balance} bill={bill} lang={lang} />
			) : null}
		</li>
	);
};
