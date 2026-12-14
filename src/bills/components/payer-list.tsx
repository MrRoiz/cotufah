import { useState } from "react";
import { toast } from "sonner";

import { type PaidCheck, paidCheck, togglePaid } from "@/bills/bill-edits";
import { PaidCheckSheet } from "@/bills/components/paid-check-sheet";
import { PayerCard } from "@/bills/components/payer-card";
import type { Bill } from "@/bills/contract";
import {
	balanceOf,
	getTransfers,
	groupByPayer,
	type Split,
} from "@/bills/settlement";
import type { Locale } from "@/config/app";

/**
 * The payer cards, and the sheet that asks before the first mark or an
 * unmark. The other marks are one tap.
 */
export const PayerList = ({
	bill,
	split,
	lang,
	onChange,
}: {
	bill: Bill;
	split: Split;
	lang: Locale;
	onChange: (bill: Bill) => void;
}) => {
	const [asked, setAsked] = useState<{ key: string; check: PaidCheck }>();
	const transfers = getTransfers(bill, split);
	const asking = transfers.find((transfer) => transfer.key === asked?.key);
	// The bill can change under the sheet (another tab saves it): once the
	// question no longer fits, the sheet closes rather than confirm the wrong thing.
	if (
		asked &&
		(!asking || paidCheck({ bill, key: asked.key }) !== asked.check)
	) {
		setAsked(undefined);
	}
	const toggle = (key: string) =>
		onChange(togglePaid({ bill, key, now: Date.now() }));

	return (
		<>
			<ol className="flex flex-col gap-2.5">
				{groupByPayer(transfers).map((group) => (
					<PayerCard
						balance={balanceOf(split, group.fromId)}
						bill={bill}
						group={group}
						key={group.fromId}
						lang={lang}
						onToggle={({ key }) => {
							const check = paidCheck({ bill, key });
							if (check) {
								// A notice left from the table would sit over the question.
								toast.dismiss();
								setAsked({ key, check });
							} else {
								toggle(key);
							}
						}}
					/>
				))}
			</ol>
			{asked && asking ? (
				<PaidCheckSheet
					bill={bill}
					check={asked.check}
					lang={lang}
					onClose={() => setAsked(undefined)}
					onConfirm={() => {
						toggle(asked.key);
						setAsked(undefined);
					}}
					transfer={asking}
				/>
			) : null}
		</>
	);
};
