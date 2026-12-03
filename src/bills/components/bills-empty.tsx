import { CheckIcon, ReceiptIcon } from "lucide-react";

import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";

/** First visit to the tab: what a bill does, in three lines. */
export const BillsEmpty = ({ lang }: { lang: Locale }) => {
	const messages = getMessages(lang);

	return (
		<section className="flex flex-col items-center gap-4 px-2 pt-6 text-center">
			<span
				aria-hidden="true"
				className="-rotate-3 flex size-20 items-center justify-center rounded-2xl border-2 border-foreground bg-accent-cyan text-accent-ink shadow-sticker"
			>
				<ReceiptIcon className="size-10" />
			</span>
			<h2 className="mt-2 font-display font-extrabold text-2xl leading-tight">
				{messages.bills.emptyTitle}
			</h2>
			<p className="text-muted-foreground leading-relaxed">
				{messages.bills.emptyBody}
			</p>
			<ul className="flex flex-col items-start gap-2 text-left">
				{messages.bills.emptyPoints.map((point) => (
					<li className="flex items-center gap-2 font-bold" key={point}>
						<CheckIcon
							aria-hidden="true"
							className="size-4 shrink-0"
							strokeWidth={3}
						/>
						{point}
					</li>
				))}
			</ul>
		</section>
	);
};
