import { useState } from "react";
import { toast } from "sonner";

import { isFrozen } from "@/bills/bill-edits";
import { AdjustSheet } from "@/bills/components/adjust-sheet";
import { BalanceRow } from "@/bills/components/balance-row";
import { LockNote } from "@/bills/components/lock-note";
import type { Bill } from "@/bills/contract";
import { balanceOf, getTransfers, type Split } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";

/**
 * What each person paid, what their part ended up being, and the
 * difference. Tapping someone opens their breakdown; while nobody has marked
 * a payment, it has a button that opens their sheet to set how much they put
 * in: nothing changes until "Listo", and their breakdown stays open after.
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
	const [expandedId, setExpandedId] = useState<string | null>(null);
	const [adjustingId, setAdjustingId] = useState<string | null>(null);
	const canAdjust = !isFrozen(bill);
	const transfers = getTransfers(bill, split);
	const openPerson = canAdjust
		? bill.people.find((person) => person.id === adjustingId)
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
				<span className="text-muted-foreground text-sm">
					{messages.bills.tapToSeeWhy}
				</span>
			</div>
			{/* A settled bill says so at the top; an open one says why nobody can adjust. */}
			{canAdjust || bill.settledAt !== undefined ? null : (
				<LockNote lang={lang}>{messages.bills.frozenSettle}</LockNote>
			)}
			<div className="overflow-x-auto">
				<table className="w-full border-collapse text-right text-sm tabular-nums">
					<thead className="text-muted-foreground">
						<tr>
							<th className="py-1 text-left font-bold" scope="col">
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
									isOpen={expandedId === person.id}
									isShort={split.missing > 0}
									key={person.id}
									lang={lang}
									onAdjust={
										canAdjust ? () => setAdjustingId(person.id) : undefined
									}
									onToggle={() =>
										setExpandedId(expandedId === person.id ? null : person.id)
									}
									person={person}
									transfers={transfers}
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
					onClose={() => setAdjustingId(null)}
					onSave={(next, savedLine) => {
						// A failed write shows its error and keeps the sheet open.
						if (onChange(next)) {
							setAdjustingId(null);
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
