import type { AdjustDraft, DraftMode } from "@/bills/hooks/use-adjust-draft";
import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";
import { cn } from "@/lib/utils";

const modes: DraftMode[] = ["fair", "extra", "cap"];

/** The three ways someone can put in, as described cards: real radios, so arrows move between them. */
export const AdjustModeCards = ({
	draft,
	legend,
	lang,
}: {
	draft: AdjustDraft;
	legend: string;
	lang: Locale;
}) => {
	const messages = getMessages(lang);
	const copy: Record<DraftMode, { label: string; body: string }> = {
		fair: {
			label: messages.bills.adjustFair,
			body: messages.bills.adjustFairBody,
		},
		extra: {
			label: messages.bills.adjustExtra,
			body: messages.bills.adjustExtraBody,
		},
		cap: {
			label: messages.bills.adjustCap,
			body: messages.bills.adjustCapBody,
		},
	};

	return (
		<fieldset className="flex min-w-0 flex-col gap-2">
			<legend className="sr-only">{legend}</legend>
			{modes.map((mode) => {
				const isSelected = draft.mode === mode;
				return (
					<label
						className={cn(
							"flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border-2 bg-card px-3.5 py-2.5 has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
							isSelected
								? "border-foreground shadow-sticker-sm"
								: "border-input",
						)}
						key={mode}
					>
						<input
							checked={isSelected}
							className="sr-only"
							name={legend}
							onChange={() => draft.setMode(mode)}
							type="radio"
							value={mode}
						/>
						<span
							aria-hidden="true"
							className={cn(
								"size-5.5 shrink-0 rounded-full",
								isSelected
									? "border-7 border-foreground bg-accent-lime"
									: "border-2 border-input bg-card",
							)}
						/>
						<span className="flex flex-col gap-0.5">
							<span className="font-extrabold text-base">
								{copy[mode].label}
							</span>
							<span className="text-muted-foreground text-sm leading-snug">
								{copy[mode].body}
							</span>
						</span>
					</label>
				);
			})}
		</fieldset>
	);
};
