import { Toaster as Sonner } from "sonner";

import { useTheme } from "@/providers/theme-provider";

/** Clears the sticky footer: its padding, one large button, the safe area. */
const ABOVE_FOOTER = {
	bottom: "calc(88px + max(env(safe-area-inset-bottom), 12px))",
};

/**
 * Short notices after an action ("Guardado"). They sit above the footer
 * buttons and wear the app's sticker look; colors come from the theme.
 */
export const Toaster = () => {
	const { resolvedTheme } = useTheme();
	return (
		<Sonner
			mobileOffset={ABOVE_FOOTER}
			offset={ABOVE_FOOTER}
			position="bottom-center"
			theme={resolvedTheme}
			toastOptions={{
				unstyled: true,
				classNames: {
					toast:
						"flex w-full items-start gap-2 rounded-xl border-2 border-foreground bg-card p-3 text-foreground shadow-sticker",
					title: "font-extrabold text-base leading-tight",
					description: "text-muted-foreground text-sm",
				},
			}}
		/>
	);
};
