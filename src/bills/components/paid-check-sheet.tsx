import { ArrowRightIcon } from "lucide-react";

import type { PaidCheck } from "@/bills/bill-edits";
import { billMoney } from "@/bills/bill-money";
import type { Bill } from "@/bills/contract";
import { findPerson } from "@/bills/people";
import type { Transfer } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { Button } from "@/ui/button";
import { PlayerAvatar } from "@/ui/player-avatar";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/ui/sheet";

/**
 * Asks before the first "paid" mark (it freezes the split) and before
 * unmarking one (the money may already have moved), showing the payment in
 * question. Mounted only while open.
 */
export const PaidCheckSheet = ({
	bill,
	transfer,
	check,
	lang,
	onConfirm,
	onClose,
}: {
	bill: Bill;
	transfer: Transfer;
	check: PaidCheck;
	lang: Locale;
	onConfirm: () => void;
	onClose: () => void;
}) => {
	const messages = getMessages(lang);
	const copy = messages.bills.paidCheck;
	const text = check === "firstMark" ? copy.firstMark : copy.unmark;
	const note =
		check === "firstMark"
			? copy.firstMark.note
			: check === "unmarkLast"
				? copy.unmark.last
				: null;
	const from = findPerson(bill, transfer.fromId);
	const to = findPerson(bill, transfer.toId);

	return (
		<Sheet onOpenChange={(open) => (open ? undefined : onClose())} open>
			<SheetContent
				className="max-h-[92dvh] overflow-y-auto"
				showCloseButton={false}
				side="bottom"
			>
				<SheetHeader className="gap-3.5 px-5">
					<SheetTitle className="font-display font-extrabold text-2xl leading-none">
						{text.title}
					</SheetTitle>
					<div className="flex items-center gap-3 rounded-2xl border-2 border-foreground bg-card p-3">
						<span aria-hidden="true" className="flex items-center gap-1">
							<PlayerAvatar name={from.name} seat={from.seat} />
							<ArrowRightIcon className="size-3.5" strokeWidth={2.5} />
							<PlayerAvatar name={to.name} seat={to.seat} />
						</span>
						<span className="flex min-w-0 flex-1 flex-col">
							<strong className="font-extrabold text-xl leading-tight tabular-nums">
								{billMoney(bill, lang)(transfer.amount)}
							</strong>
							<span className="text-muted-foreground text-sm">
								{interpolate(text.transfer, { from: from.name, to: to.name })}
							</span>
						</span>
					</div>
					<SheetDescription className="text-base text-foreground">
						{text.body}
					</SheetDescription>
					{note ? (
						<p className="font-semibold text-muted-foreground text-sm">
							{note}
						</p>
					) : null}
				</SheetHeader>
				<div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-2.5 px-5 pb-safe">
					<Button
						className="border-foreground"
						onClick={onClose}
						size="lg"
						variant="outline"
					>
						{text.cancel}
					</Button>
					<Button onClick={onConfirm} size="lg" variant="sticker">
						{text.confirm}
					</Button>
				</div>
			</SheetContent>
		</Sheet>
	);
};
