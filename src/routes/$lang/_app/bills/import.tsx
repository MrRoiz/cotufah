import { createFileRoute } from "@tanstack/react-router";

import { BillImportScreen } from "@/bills/screens/bill-import-screen";
import { pageMeta } from "@/config/seo";
import { getMessages } from "@/i18n";

const ImportRoute = () => {
	const { lang } = Route.useParams();
	const { d } = Route.useSearch();

	return <BillImportScreen lang={lang} payload={d} />;
};

export const Route = createFileRoute("/$lang/_app/bills/import")({
	ssr: false,
	validateSearch: (search: Record<string, unknown>) => ({
		d: typeof search.d === "string" ? search.d : "",
	}),
	head: ({ params }) => {
		// The link people paste into chats; decoding the bill here would put it
		// through the server, which the share sheet promises never happens.
		const messages = getMessages(params.lang);
		return pageMeta({
			lang: params.lang,
			title: messages.bills.importPreviewTitle,
			description: messages.bills.importPreviewBody,
			noindex: true,
			card: "bills",
		});
	},
	component: ImportRoute,
});
