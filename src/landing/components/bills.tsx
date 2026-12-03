import { Link } from "@tanstack/react-router";
import { ArrowRightIcon, QrCodeIcon, UsersIcon, XIcon } from "lucide-react";

import { app, type Locale } from "@/config/app";
import { getMessages, interpolate } from "@/i18n";
import { cn } from "@/lib/utils";
import { accentFill } from "@/ui/accent-fill";
import { Button } from "@/ui/button";
import { SectionHeading } from "@/ui/section-heading";

const POINT_ICONS = [UsersIcon, XIcon, QrCodeIcon] as const;

/**
 * "Split the bill": the pitch, what makes it different (several payers,
 * people left out, QR), and a settled example drawn as the app shows it.
 */
export const Bills = ({ lang }: { lang: Locale }) => {
	const messages = getMessages(lang);
	const example = messages.home.billsExample;

	return (
		<section
			className="grid items-center gap-10 py-12 md:grid-cols-2"
			id="bills"
		>
			<div className="flex flex-col items-start gap-6">
				<span className="font-extrabold text-muted-foreground text-sm uppercase tracking-widest">
					{messages.home.billsKicker}
				</span>
				<SectionHeading
					subtitle={interpolate(messages.home.billsBody, { app: app.name })}
					title={messages.home.billsTitle}
				/>
				<ul className="flex flex-col gap-4">
					{messages.home.billsPoints.map((point, index) => {
						const Icon = POINT_ICONS[index % POINT_ICONS.length] ?? UsersIcon;
						return (
							<li className="flex items-start gap-3.5" key={point.title}>
								<span
									aria-hidden="true"
									className={cn(
										"flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground text-accent-ink",
										accentFill(index),
									)}
								>
									<Icon className="size-5" />
								</span>
								<span className="flex flex-col gap-0.5">
									<span className="font-extrabold text-lg">{point.title}</span>
									<span className="text-muted-foreground">{point.body}</span>
								</span>
							</li>
						);
					})}
				</ul>
				<Button asChild size="lg" variant="sticker">
					<Link params={{ lang }} to="/$lang/bills">
						{messages.home.billsCta}
						<ArrowRightIcon aria-hidden="true" />
					</Link>
				</Button>
			</div>

			<figure className="m-0 flex flex-col gap-4 rounded-xl border-2 border-foreground bg-accent-cyan p-6 text-accent-ink shadow-sticker">
				<div className="flex flex-wrap items-baseline justify-between gap-2">
					<span className="font-display font-extrabold text-2xl">
						{example.name}
					</span>
					<span className="font-bold">{example.meta}</span>
				</div>
				<ol className="flex flex-col gap-2.5">
					{example.transfers.map((transfer) => (
						<li
							className="flex items-center justify-between gap-3 rounded-lg border-2 border-foreground bg-card px-4 py-3 text-card-foreground"
							key={transfer.who}
						>
							<span className="font-bold">{transfer.who}</span>
							<span className="font-extrabold text-xl">{transfer.amount}</span>
						</li>
					))}
				</ol>
				<figcaption className="font-bold">{example.caption}</figcaption>
			</figure>
		</section>
	);
};
