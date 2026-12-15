import { SlidersHorizontalIcon } from "lucide-react";
import type { ReactNode } from "react";

import { AmountChip } from "@/bills/components/amount-chip";
import { ReasonLine } from "@/bills/components/reason-line";
import { ReceiptPaper } from "@/bills/components/receipt-paper";
import { ShareReceiptButton } from "@/bills/components/share-receipt-button";
import { ShareTable } from "@/bills/components/share-table";
import type { Bill } from "@/bills/contract";
import {
	getReceipt,
	type ReceiptLine,
	type ReceiptSection,
} from "@/bills/receipt";
import type { Balance, Transfer } from "@/bills/settlement";
import type { Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { Button } from "@/ui/button";

/**
 * Under an open row, where someone's numbers come from, as a receipt
 * (`getReceipt`): what they paid, their part of every expense and why it
 * moved, and who they settle with. Under it, a button shares it as an image
 * and, while the split can still change, another opens their adjust sheet.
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
	const receipt = getReceipt({
		bill,
		balance,
		transfers,
		name,
		lang,
		isShort,
	});
	const { paid, share, settle } = receipt;

	const shareContent = (
		<div className="flex flex-col gap-1">
			<BreakdownTotal amount={share.amount} label={share.label} />
			<ShareTable lang={lang} rows={share.rows} />
			{share.reasons.length > 0 ? (
				<ul className="mt-1 flex flex-col gap-1.5">
					{share.reasons.map((reason) => (
						<ReasonLine key={reason.key} reason={reason} />
					))}
				</ul>
			) : null}
		</div>
	);
	const sections = [
		{
			key: "paid",
			content: (
				<SectionLines
					heading={<BreakdownTotal amount={paid.amount} label={paid.label} />}
					section={paid}
				/>
			),
		},
		{ key: "share", content: shareContent },
		...(settle
			? [
					{
						key: "settle",
						content: (
							<SectionLines
								heading={
									<BreakdownTotal
										amount={
											settle.amount ? (
												<AmountChip>{settle.amount}</AmountChip>
											) : null
										}
										label={settle.label}
									/>
								}
								section={settle}
							/>
						),
					},
				]
			: []),
	];

	return (
		<div className="flex flex-col gap-3 rounded-xl bg-muted p-3">
			<ReceiptPaper receipt={receipt} sections={sections} />
			{/* Side by side; without the adjust button, sharing takes the row. */}
			<div className="grid auto-cols-fr grid-flow-col gap-2.5">
				<ShareReceiptButton lang={lang} name={name} receipt={receipt} />
				{onAdjust ? (
					<Button
						aria-haspopup="dialog"
						aria-label={interpolate(messages.bills.adjustPerson, { name })}
						className="border-foreground"
						onClick={onAdjust}
						variant="outline"
					>
						<SlidersHorizontalIcon aria-hidden="true" />
						{messages.bills.adjustShort}
					</Button>
				) : null}
			</div>
		</div>
	);
};

/** A section's heading, its lines and, for the settling one, what's still pending. */
const SectionLines = ({
	heading,
	section,
}: {
	heading: ReactNode;
	section: ReceiptSection & { pending?: ReceiptLine | null };
}) => (
	<div className="flex flex-col gap-1">
		{heading}
		{section.lines.map((line) => (
			<BreakdownLine amount={line.amount} key={line.key}>
				{line.label}
			</BreakdownLine>
		))}
		{section.pending ? (
			<p className="flex justify-between gap-2 font-bold text-sm">
				<span>{section.pending.label}</span>
				<span>{section.pending.amount}</span>
			</p>
		) : null}
	</div>
);

const BreakdownTotal = ({
	label,
	amount,
}: {
	label: string;
	amount: ReactNode;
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
