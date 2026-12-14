import { CheckIcon, XIcon } from "lucide-react";
import { Toaster as Sonner } from "sonner";

/** Clears the sticky footer: its padding, one large button, the safe area. */
const ABOVE_FOOTER = {
	bottom: "calc(88px + max(env(safe-area-inset-bottom), 12px))",
};

/**
 * Short notices after an action ("Guardado"). Inverted against the page so
 * they read as a notice, not as one more card. `toast.success` adds the
 * check; the close button sits last so the text comes first. No `theme`:
 * sonner's dark rules restyle the description and close button, and the
 * colors already come from the app's tokens.
 */
export const Toaster = ({ closeLabel }: { closeLabel: string }) => {
	return (
		<Sonner
			closeButton
			icons={{
				success: <CheckIcon className="size-3.5" strokeWidth={3.5} />,
				close: <XIcon className="size-4.5" strokeWidth={2.5} />,
			}}
			mobileOffset={ABOVE_FOOTER}
			offset={ABOVE_FOOTER}
			position="bottom-center"
			toastOptions={{
				unstyled: true,
				closeButtonAriaLabel: closeLabel,
				classNames: {
					toast:
						"flex w-full items-start gap-2.5 rounded-md border-2 border-foreground bg-foreground py-3 pr-1.5 pl-3.5 text-background shadow-accent-ink/30 shadow-xl",
					icon: "mt-px flex size-6.5 shrink-0 items-center justify-center rounded-full bg-accent-lime text-accent-ink",
					content: "flex min-w-0 flex-1 flex-col gap-0.5 pt-0.5",
					title: "font-extrabold text-base leading-tight",
					description: "font-bold text-sm leading-snug",
					closeButton:
						"-my-2 order-last flex size-11 shrink-0 items-center justify-center",
				},
			}}
		/>
	);
};
