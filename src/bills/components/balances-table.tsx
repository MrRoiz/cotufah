import { useState } from "react";
import { toast } from "sonner";

import { isFrozen } from "@/bills/bill-edits";
import { AdjustSheet } from "@/bills/components/adjust-sheet";
import { BalanceRow } from "@/bills/components/balance-row";
import { LockNote } from "@/bills/components/lock-note";
import type { Bill } from "@/bills/contract";
import { balanceOf, type Split } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * What each person paid, what their part ended up being, and the
 * difference. While nobody has marked a payment, tapping someone opens their
 * sheet to set how much they put in: nothing changes until "Listo".
 */
export const BalancesTable = ({
	bill,
	split,
	lang,
	onChange,
}: {
	bill: Bill;
	split: Split;
	lang: Locale;
	/** Whether the change was saved. */
	onChange: (bill: Bill) => boolean;
}) => {
	const messages = getMessages(lang);
	const [openId, setOpenId] = useState<string | null>(null);
	const canAdjust = !isFrozen(bill);
	const openPerson = canAdjust
		? bill.people.find((person) => person.id === openId)
		: undefined;
	const columns = [
		messages.bills.columnPaid,
		messages.bills.columnShare,
		messages.bills.columnBalance,
	];

	return (
		<section className="flex flex-col gap-2">
			<div className="flex items-baseline justify-between gap-2">
				<h2 className="font-bold text-lg">{messages.bills.balancesTitle}</h2>
				{canAdjust ? (
					<span className="text-muted-foreground text-sm">
						{messages.bills.tapToAdjust}
					</span>
				) : null}
			</div>
			{/* A settled bill says so at the top; an open one says why rows stay shut. */}
			{canAdjust || bill.settledAt !== undefined ? null : (
				<LockNote lang={lang}>{messages.bills.frozenSettle}</LockNote>
			)}
			<div className="overflow-x-auto">
				<table className="w-full border-collapse text-right text-sm tabular-nums">
					<thead className="text-muted-foreground">
						<tr>
							<th
								// Lines up with the names, past the sliders.
								className={cn(
									"py-1 text-left font-bold",
									canAdjust && "pl-5.5",
								)}
								scope="col"
							>
								{messages.bills.columnPerson}
							</th>
							{columns.map((column) => (
								<th className="py-1 font-bold" key={column} scope="col">
									{column}
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{bill.people.map((person) => {
							const balance = balanceOf(split, person.id);
							if (!balance) {
								return null;
							}
							return (
								<BalanceRow
									balance={balance}
									bill={bill}
									isShort={split.missing > 0}
									key={person.id}
									lang={lang}
									onOpen={canAdjust ? () => setOpenId(person.id) : undefined}
									person={person}
								/>
							);
						})}
					</tbody>
				</table>
			</div>
			{openPerson ? (
				<AdjustSheet
					bill={bill}
					key={openPerson.id}
					lang={lang}
					onClose={() => setOpenId(null)}
					onSave={(next, savedLine) => {
						// A failed write shows its error and keeps the sheet open.
						if (onChange(next)) {
							setOpenId(null);
							toast.success(messages.bills.adjustSaved, {
								description: savedLine,
							});
						}
					}}
					person={openPerson}
					share={balanceOf(split, openPerson.id)?.share ?? 0}
				/>
			) : null}
		</section>
	);
};
