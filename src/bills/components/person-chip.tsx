import type { Person } from "@/bills/contract";
import { cn } from "@/lib/utils";
import { PlayerAvatar } from "@/ui/player-avatar";

/**
 * One of the bill's crew; tapping it opens their sheet. Someone who pays for
 * others stands out: their companions' dashed avatars sit behind theirs, with
 * a "+N" count and a sticker shadow. A limit or an extra shows under the name.
 */
export const PersonChip = ({
	person,
	seat,
	label,
	marker,
	onOpen,
}: {
	person: Person;
	seat: number;
	label: string;
	/** "máx. $80.000" or "+$20.000"; the label says it too. */
	marker: string | undefined;
	onOpen: () => void;
}) => {
	const companionCount = person.companions.length;
	const isHost = companionCount > 0;

	return (
		<li className="max-w-full">
			<button
				aria-label={label}
				className={cn(
					"sticker-press flex min-h-11 max-w-full items-center gap-2 rounded-full border-2 border-foreground bg-card py-1 pr-3.5 pl-1 font-bold",
					isHost && "pr-1.5 shadow-sticker-sm",
				)}
				onClick={onOpen}
				type="button"
			>
				<span className="flex shrink-0">
					{/* The host sits on top of the companions behind them. */}
					<PlayerAvatar
						className="relative z-10"
						name={person.name}
						seat={seat}
					/>
					{person.companions.map((companion) => (
						<PlayerAvatar
							className="-ml-3 border-dashed"
							key={companion.id}
							name={companion.name}
							seat={seat}
						/>
					))}
				</span>
				<span className="flex min-w-0 flex-col text-left leading-tight">
					<span className="truncate">{person.name}</span>
					{marker ? (
						<span className="truncate font-semibold text-muted-foreground text-xs">
							{marker}
						</span>
					) : null}
				</span>
				{isHost ? (
					<span
						aria-hidden="true"
						className="shrink-0 rounded-full bg-accent-plum px-2 py-0.5 font-extrabold text-accent-plum-foreground text-xs"
					>
						+{companionCount}
					</span>
				) : null}
			</button>
		</li>
	);
};
