import { ArrowRightIcon, CheckIcon } from "lucide-react";
import { billMoney } from "@/bills/bill-money";
import type { Bill } from "@/bills/contract";
import { coveredNames, findPerson } from "@/bills/people";
import type { Transfer } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { cn } from "@/lib/utils";
import { PlayerAvatar } from "@/ui/player-avatar";

/**
 * One transfer to make, and the toggle that marks it as paid. A payer who
 * pays for companions sees that their part is in it.
 */
export const TransferCard = ({
	bill,
	transfer,
	lang,
	isPaid,
	isLocked,
	onToggle,
}: {
	bill: Bill;
	transfer: Transfer;
	lang: Locale;
	isPaid: boolean;
	/** A settled bill keeps its marks; "undo" is the way back. */
	isLocked: boolean;
	onToggle: () => void;
}) => {
	const messages = getMessages(lang);
	const { name: from, seat: fromSeat } = findPerson(bill, transfer.fromId);
	const { name: to, seat: toSeat } = findPerson(bill, transfer.toId);
	const money = billMoney(bill, lang);
	const covered = coveredNames(bill, transfer.fromId);

	return (
		<li
			className={cn(
				"flex flex-col gap-2.5 rounded-xl border-2 border-foreground bg-card py-3 pr-3 pl-3.5",
				isPaid ? null : "shadow-sticker",
			)}
		>
			<div className="flex items-center gap-3">
				<span aria-hidden="true" className="flex items-center gap-1">
					<PlayerAvatar name={from} seat={fromSeat} />
					<ArrowRightIcon className="size-4" strokeWidth={2.5} />
					<PlayerAvatar name={to} seat={toSeat} />
				</span>
				<span className="flex min-w-0 flex-1 flex-col">
					<strong
						className={cn(
							"font-extrabold text-xl leading-tight",
							isPaid && "text-muted-foreground line-through",
						)}
					>
						{money(transfer.amount)}
					</strong>
					<span className="break-words text-muted-foreground text-sm">
						{interpolate(messages.bills.pays, { from, to })}
					</span>
				</span>
				<button
					aria-label={interpolate(messages.bills.paidLabel, { from, to })}
					aria-pressed={isPaid}
					className={cn(
						"flex min-h-12 shrink-0 items-center gap-1 rounded-xl border-2 px-3 font-bold text-sm disabled:opacity-70",
						isPaid
							? "border-foreground bg-accent-lime text-accent-ink"
							: "border-input",
					)}
					disabled={isLocked}
					onClick={onToggle}
					type="button"
				>
					{isPaid ? (
						<CheckIcon aria-hidden="true" className="size-4" strokeWidth={3} />
					) : null}
					{messages.bills.paid}
				</button>
			</div>
			{covered.length > 0 ? (
				<CoveredNote covered={covered} lang={lang} seat={fromSeat} />
			) : null}
		</li>
	);
};

/** Who the payer's transfer also covers: their dashed avatars and one line. */
const CoveredNote = ({
	covered,
	lang,
	seat,
}: {
	covered: string[];
	lang: Locale;
	seat: number;
}) => {
	const messages = getMessages(lang);
	const text =
		covered.length === 1
			? interpolate(messages.bills.transferCovers, { names: covered[0] ?? "" })
			: interpolate(messages.bills.transferCoversMany, {
					count: covered.length,
				});

	return (
		<p className="flex items-center gap-2 border-border border-t-2 pt-2.5 text-muted-foreground text-sm">
			<span aria-hidden="true" className="flex shrink-0">
				{covered.map((name, index) => (
					<PlayerAvatar
						className={cn(
							"size-6 border-dashed text-[0.6875rem]",
							index > 0 && "-ml-2",
						)}
						key={name}
						name={name}
						seat={seat}
					/>
				))}
			</span>
			<span className="min-w-0">{text}</span>
		</p>
	);
};
