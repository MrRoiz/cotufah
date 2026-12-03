import { EllipsisIcon, Trash2Icon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { Button } from "@/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/ui/dropdown-menu";
import { useArmedConfirm } from "@/ui/use-armed-confirm";

/** The sticker look of every menu that hangs off a list card. */
export const cardMenuClass =
	"w-auto min-w-52 rounded-xl border-2 border-foreground p-1.5";
export const cardMenuItemClass =
	"min-h-12 gap-3 rounded-lg px-3 font-bold text-base";

/** The "⋯" button on a list card and the menu it opens. */
export const CardMenu = ({
	label,
	children,
}: {
	label: string;
	children: ReactNode;
}) => (
	<DropdownMenu>
		<DropdownMenuTrigger asChild>
			<Button aria-label={label} size="icon" variant="outline">
				<EllipsisIcon aria-hidden="true" />
			</Button>
		</DropdownMenuTrigger>
		<DropdownMenuContent align="end" className={cardMenuClass}>
			{children}
		</DropdownMenuContent>
	</DropdownMenu>
);

/**
 * "Delete" that asks with a second tap on the same item. The menu unmounts
 * its items when it closes, so closing it also disarms.
 */
export const RemoveMenuItem = ({
	label,
	confirmLabel,
	onConfirm,
}: {
	label: string;
	confirmLabel: string;
	onConfirm: () => void;
}) => {
	const { isArmed, arm } = useArmedConfirm();

	const select = (event: Event) => {
		if (isArmed) {
			onConfirm();
			return;
		}
		// Keep the menu open so the confirming tap lands on the same item.
		event.preventDefault();
		arm();
	};

	return (
		<DropdownMenuItem
			className={cn(
				cardMenuItemClass,
				isArmed
					? "bg-destructive text-destructive-foreground focus:bg-destructive focus:text-destructive-foreground"
					: "text-destructive focus:text-destructive",
			)}
			onSelect={select}
		>
			<Trash2Icon aria-hidden="true" />
			{isArmed ? confirmLabel : label}
		</DropdownMenuItem>
	);
};
