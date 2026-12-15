import { Fragment, type ReactNode } from "react";

import type { Receipt } from "@/bills/receipt";

/**
 * Someone's numbers printed like a till receipt: torn edges, the bill on
 * top, dashed rules between the sections and a thank-you at the bottom.
 */
export const ReceiptPaper = ({
	receipt: { title, subtitle, thanks },
	sections,
}: {
	receipt: Pick<Receipt, "title" | "subtitle" | "thanks">;
	sections: { key: string; content: ReactNode }[];
}) => (
	<div className="receipt-edge flex flex-col gap-3 bg-card px-4 py-6 text-left font-mono text-card-foreground">
		<header className="flex flex-col items-center gap-0.5 text-center">
			<p className="font-display font-extrabold text-lg uppercase">{title}</p>
			<p className="text-muted-foreground text-xs">{subtitle}</p>
		</header>

		{sections.map(({ key, content }) => (
			<Fragment key={key}>
				<ReceiptRule />
				{content}
			</Fragment>
		))}

		<ReceiptRule />
		<footer className="flex flex-col items-center gap-2">
			<div aria-hidden="true" className="receipt-barcode h-8 w-40" />
			<p className="text-muted-foreground text-xs">{thanks}</p>
		</footer>
	</div>
);

const ReceiptRule = () => (
	<hr className="border-0 border-foreground/30 border-t-2 border-dashed" />
);
