import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";
import { AppShell } from "@/layout/app-shell";
import { AppPageHeader } from "@/ui/app-page-header";
import { BackLink } from "@/ui/back-link";

/** A link to a bill that was deleted, or that lives on another phone. */
export const BillNotFound = ({ lang }: { lang: Locale }) => {
	const messages = getMessages(lang);

	return (
		<AppShell>
			<AppPageHeader
				back={
					<BackLink
						label={messages.common.back}
						params={{ lang }}
						to="/$lang/bills"
					/>
				}
				title={messages.bills.title}
			/>
			<p className="text-muted-foreground">{messages.bills.notFound}</p>
		</AppShell>
	);
};
