import { AdjustAmount } from "@/bills/components/adjust-amount";
import type { Bill, Person } from "@/bills/contract";
import type { AdjustDraft, DraftMode } from "@/bills/hooks/use-adjust-draft";
import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";
import { SegmentedControl } from "@/ui/segmented-control";

/** How much someone puts in, in their sheet: the modes in one track, then the amount when there is one. */
export const AdjustFields = ({
	bill,
	person,
	draft,
	modes,
	legend,
	lang,
}: {
	bill: Bill;
	person: Person;
	draft: AdjustDraft;
	modes: DraftMode[];
	legend: string;
	lang: Locale;
}) => {
	const messages = getMessages(lang);
	const labels: Record<DraftMode, string> = {
		fair: messages.bills.adjustFair,
		extra: messages.bills.adjustExtra,
		cap: messages.bills.adjustCap,
	};

	return (
		<div className="flex min-w-0 flex-col gap-2.5">
			<p aria-hidden="true" className="font-extrabold">
				{legend}
			</p>
			<SegmentedControl
				label={legend}
				onChange={draft.setMode}
				options={modes.map((mode) => ({ value: mode, label: labels[mode] }))}
				value={draft.mode}
			/>

			{draft.mode === "fair" ? (
				<p className="text-muted-foreground text-sm">
					{messages.bills.fairHint}
				</p>
			) : (
				<AdjustAmount bill={bill} draft={draft} lang={lang} person={person} />
			)}
		</div>
	);
};
