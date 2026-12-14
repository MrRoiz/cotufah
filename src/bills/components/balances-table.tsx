import { Fragment, useState } from "react";
import { toast } from "sonner";

import { isFrozen } from "@/bills/bill-edits";
import { AdjustRow } from "@/bills/components/adjust-row";
import { BalanceRow } from "@/bills/components/balance-row";
import { LockNote } from "@/bills/components/lock-note";
import type { Bill } from "@/bills/contract";
import { balanceOf, type Split } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";

/**
 * What each person paid, what their part ended up being, and the
 * difference. While nobody has marked a payment, tapping someone opens their
 * row to set how much they put in: nothing changes until "Listo".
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
							const isOpen = openId === person.id;
							return (
								<Fragment key={person.id}>
									<BalanceRow
										balance={balance}
										bill={bill}
										isOpen={canAdjust ? isOpen : undefined}
										isShort={split.missing > 0}
										lang={lang}
										onOpen={() => setOpenId(isOpen ? null : person.id)}
										person={person}
									/>
									{canAdjust && isOpen ? (
										<tr>
											<td className="pb-3 text-left" colSpan={4}>
												{/* Zero width, full cell: the panel's text, which changes with each tab, never resizes the columns. */}
												<div className="w-0 min-w-full">
													<AdjustRow
														bill={bill}
														lang={lang}
														onSave={(next, savedLine) => {
															// A failed write shows its error and keeps the row open.
															if (onChange(next)) {
																setOpenId(null);
																toast.success(messages.bills.adjustSaved, {
																	description: savedLine,
																});
															}
														}}
														person={person}
													/>
												</div>
											</td>
										</tr>
									) : null}
								</Fragment>
							);
						})}
					</tbody>
				</table>
			</div>
		</section>
	);
};
