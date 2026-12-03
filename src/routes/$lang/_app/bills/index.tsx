import { createFileRoute } from "@tanstack/react-router";

import { BillsScreen } from "@/bills/screens/bills-screen";
import { pageMeta } from "@/config/seo";
import { getMessages } from "@/i18n";

const BillsRoute = () => {
	const { lang } = Route.useParams();

	return <BillsScreen lang={lang} />;
};

export const Route = createFileRoute("/$lang/_app/bills/")({
	// Bills only exist in localStorage: SSR would paint the empty state first.
	ssr: false,
	head: ({ params }) => {
		const messages = getMessages(params.lang);
		return pageMeta({
			lang: params.lang,
			title: messages.bills.title,
			description: messages.bills.subtitle,
			noindex: true,
		});
	},
	component: BillsRoute,
});
