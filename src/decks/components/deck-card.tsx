import { Link } from "@tanstack/react-router";
import { PencilIcon, PlayIcon, QrCodeIcon } from "lucide-react";

import type { Locale } from "@/config/app";
import { type CustomDeck, customCategoryId } from "@/decks/custom-decks";
import { games } from "@/games/games";
import { getMessages, interpolate, plural } from "@/i18n";
import { Button } from "@/ui/button";
import {
	CardMenu,
	cardMenuClass,
	cardMenuItemClass,
	RemoveMenuItem,
} from "@/ui/card-menu";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/ui/dropdown-menu";

const PREVIEW_WORDS = 4;

/**
 * One custom deck: what is in it at a glance, the two things people do most
 * (play it, share it) as buttons, and edit/delete behind "⋯".
 */
export const DeckCard = ({
	deck,
	locale,
	onEdit,
	onShare,
	onRemove,
}: {
	deck: CustomDeck;
	locale: Locale;
	onEdit: () => void;
	onShare: () => void;
	onRemove: () => void;
}) => {
	const messages = getMessages(locale);
	const category = customCategoryId(deck.id);
	const preview = deck.words.slice(0, PREVIEW_WORDS).join(", ");

	return (
		<li className="flex flex-col gap-3 rounded-xl border-2 border-foreground bg-card py-3.5 pr-3.5 pl-4">
			<div className="flex items-start gap-3">
				<div className="flex min-w-0 flex-1 flex-col">
					<p className="truncate font-extrabold text-lg">{deck.name}</p>
					<p className="truncate text-muted-foreground text-sm">
						{`${plural(locale, deck.words.length, messages.decks.wordCount)} · ${preview}`}
					</p>
				</div>

				<CardMenu
					label={interpolate(messages.decks.moreOptions, { name: deck.name })}
				>
					<DropdownMenuItem className={cardMenuItemClass} onSelect={onEdit}>
						<PencilIcon aria-hidden="true" />
						{messages.decks.edit}
					</DropdownMenuItem>
					<RemoveMenuItem
						confirmLabel={messages.decks.removeConfirm}
						label={messages.decks.remove}
						onConfirm={onRemove}
					/>
				</CardMenu>
			</div>

			<div className="grid grid-cols-2 gap-2">
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button className="border-foreground" variant="outline">
							<PlayIcon aria-hidden="true" className="size-4 fill-current" />
							{messages.common.play}
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent className={cardMenuClass}>
						{games.map((game) => (
							<DropdownMenuItem
								asChild
								className={cardMenuItemClass}
								key={game.slug}
							>
								<Link
									params={{ lang: locale }}
									search={{ category }}
									to={game.setupTo}
								>
									<game.icon aria-hidden="true" />
									{messages.games[game.slug].name}
								</Link>
							</DropdownMenuItem>
						))}
					</DropdownMenuContent>
				</DropdownMenu>

				<Button
					className="border-foreground bg-accent-cyan text-accent-ink hover:bg-accent-cyan/85 hover:text-accent-ink"
					onClick={onShare}
					variant="outline"
				>
					<QrCodeIcon aria-hidden="true" className="size-4" />
					{messages.decks.share}
				</Button>
			</div>
		</li>
	);
};
