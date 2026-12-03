import { CheckIcon } from "lucide-react";

import type { Bill } from "@/bills/contract";
import type { ExpenseDraft } from "@/bills/hooks/use-expense-draft";
import { leftOutNames } from "@/bills/people";
import { splitSummary } from "@/bills/split-summary";
import type { Locale } from "@/config/app";
import { formatList, getMessages, interpolate, plural } from "@/i18n";
import { cn } from "@/lib/utils";
import { PlayerAvatar } from "@/ui/player-avatar";

/**
 * Who shares the expense. Leaving someone out keeps it off their balance;
 * the box below says how much each one in pays and who the rest cover.
 */
export const ParticipantsField = ({
	bill,
	draft,
	lang,
}: {
	bill: Bill;
	draft: ExpenseDraft;
	lang: Locale;
}) => {
	const messages = getMessages(lang);
	const count = draft.participantIds.length;
	const leftOut = leftOutNames(bill, draft.participantIds);

	return (
		<fieldset className="flex flex-col gap-3">
			<legend className="mb-3 font-bold text-lg">
				{messages.bills.participantsTitle}
			</legend>

			<div className="grid grid-cols-2 gap-2">
				{bill.people.map((person, seat) => {
					const isIn = draft.participantIds.includes(person.id);
					return (
						<button
							aria-pressed={isIn}
							className={cn(
								"flex min-h-13 items-center gap-2 rounded-xl border-2 px-2 text-left font-bold",
								isIn
									? "border-foreground bg-card shadow-sticker-sm"
									: "border-input border-dashed text-muted-foreground",
							)}
							key={person.id}
							onClick={() => draft.toggleParticipant(person.id)}
							type="button"
						>
							<PlayerAvatar
								className={isIn ? undefined : "opacity-40"}
								name={person.name}
								seat={seat}
							/>
							<span className="min-w-0 flex-1 truncate">{person.name}</span>
							{isIn ? (
								<CheckIcon
									aria-hidden="true"
									className="size-4"
									strokeWidth={3}
								/>
							) : null}
						</button>
					);
				})}
			</div>

			{count > 0 ? (
				<p className="flex flex-col gap-0.5 rounded-xl bg-muted p-3">
					<strong className="font-extrabold">
						{splitSummary({
							lang,
							total: draft.total,
							count,
							peopleCount: bill.people.length,
							currency: bill.currency,
						})}
					</strong>
					<span className="text-muted-foreground text-sm">
						{leftOut.length === 0
							? messages.bills.everyoneIn
							: interpolate(
									plural(lang, leftOut.length, messages.bills.othersCover),
									{ names: formatList(lang, leftOut) },
								)}
					</span>
				</p>
			) : null}
		</fieldset>
	);
};
