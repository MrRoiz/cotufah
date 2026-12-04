import { CheckIcon } from "lucide-react";

import { billMoney } from "@/bills/bill-money";
import type { Bill } from "@/bills/contract";
import type { ExpenseDraft } from "@/bills/hooks/use-expense-draft";
import { billParticipants, findPerson, leftOutNames } from "@/bills/people";
import { getCovers } from "@/bills/settlement";
import { splitSummary } from "@/bills/split-summary";
import type { Locale } from "@/config/app";
import { formatList, getMessages, interpolate, plural } from "@/i18n";
import { cn } from "@/lib/utils";
import { PlayerAvatar } from "@/ui/player-avatar";

/**
 * Who shares the expense, companions included. Leaving someone out keeps it
 * off their balance; the box below says how much each one in pays, who the
 * rest cover, and what each host puts in for their companions.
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
	const money = billMoney(bill, lang);
	const participants = billParticipants(bill);
	const count = draft.participantIds.length;
	const leftOut = leftOutNames(bill, draft.participantIds);
	const covers = getCovers(bill, {
		participantIds: draft.participantIds,
		total: draft.total,
	});

	return (
		<fieldset className="flex flex-col gap-3">
			<legend className="mb-3 font-bold text-lg">
				{messages.bills.participantsTitle}
			</legend>

			<div className="grid grid-cols-2 gap-2">
				{participants.map((participant) => {
					const isIn = draft.participantIds.includes(participant.id);
					return (
						<button
							aria-pressed={isIn}
							className={cn(
								"flex min-h-13 items-center gap-2 rounded-xl border-2 px-2 text-left font-bold",
								isIn
									? "border-foreground bg-card shadow-sticker-sm"
									: "border-input border-dashed text-muted-foreground",
								isIn && participant.isCompanion && "border-dashed",
							)}
							key={participant.id}
							onClick={() => draft.toggleParticipant(participant.id)}
							type="button"
						>
							<PlayerAvatar
								className={cn(
									participant.isCompanion && "border-dashed",
									isIn ? undefined : "opacity-40",
								)}
								name={participant.name}
								seat={participant.seat}
							/>
							<span className="flex min-w-0 flex-1 flex-col leading-tight">
								<span className="truncate">{participant.name}</span>
								{participant.isCompanion ? (
									<span className="truncate text-muted-foreground text-xs">
										{interpolate(messages.bills.companionOf, {
											name: findPerson(bill, participant.hostId).name,
										})}
									</span>
								) : null}
							</span>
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
							peopleCount: participants.length,
							currency: bill.currency,
						})}
					</strong>
					{leftOut.length > 0 ? (
						<span className="text-muted-foreground text-sm">
							{interpolate(
								plural(lang, leftOut.length, messages.bills.othersCover),
								{ names: formatList(lang, leftOut) },
							)}
						</span>
					) : null}
					{/* The host's line already says everyone is in. */}
					{leftOut.length === 0 && covers.length === 0 ? (
						<span className="text-muted-foreground text-sm">
							{messages.bills.everyoneIn}
						</span>
					) : null}
					{covers.map((cover) => (
						<span className="text-muted-foreground text-sm" key={cover.hostId}>
							{interpolate(
								cover.isHostIn
									? messages.bills.coverIn
									: messages.bills.coverOut,
								{
									host: findPerson(bill, cover.hostId).name,
									amount: money(cover.amount),
									names: formatList(lang, cover.companionNames),
								},
							)}
						</span>
					))}
				</p>
			) : null}
		</fieldset>
	);
};
