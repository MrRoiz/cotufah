import { XIcon } from "lucide-react";

import { PlayerAvatar } from "@/ui/player-avatar";

/** One name in a list of people: avatar, name, and a 48px remove button. */
export const PlayerChip = ({
	name,
	seat,
	removeLabel,
	onRemove,
}: {
	name: string;
	seat: number;
	removeLabel: string;
	onRemove: () => void;
}) => (
	<li className="flex max-w-full items-center gap-2 rounded-full border-2 border-foreground bg-card pl-2">
		<PlayerAvatar name={name} seat={seat} />
		<span className="truncate font-bold">{name}</span>
		<button
			aria-label={removeLabel}
			className="flex size-12 shrink-0 items-center justify-center rounded-full"
			onClick={onRemove}
			type="button"
		>
			<XIcon aria-hidden="true" className="size-4" />
		</button>
	</li>
);
