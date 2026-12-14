import { LockIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { Locale } from "@/config/app";
import { getMessages } from "@/i18n";

/** Why something can't change once a payment is marked, and how to unlock it. */
export const LockNote = ({
	lang,
	children,
}: {
	lang: Locale;
	children: ReactNode;
}) => (
	<p className="flex items-start gap-2.5 rounded-xl bg-muted p-3 text-sm leading-snug">
		<LockIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
		<span>
			<strong className="font-extrabold">
				{getMessages(lang).bills.frozenBillTitle}{" "}
			</strong>
			<span className="text-muted-foreground">{children}</span>
		</span>
	</p>
);
