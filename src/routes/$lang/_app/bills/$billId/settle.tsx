import { createFileRoute } from "@tanstack/react-router";

import { SettleScreen } from "@/bills/screens/settle-screen";
import { pageMeta } from "@/config/seo";
import { getMessages } from "@/i18n";

const SettleRoute = () => {
	const { lang, billId } = Route.useParams();

	return <SettleScreen billId={billId} lang={lang} />;
};

export const Route = createFileRoute("/$lang/_app/bills/$billId/settle")({
	ssr: false,
	head: ({ params }) => {
		const messages = getMessages(params.lang);
		return pageMeta({
			lang: params.lang,
			title: messages.bills.settleCta,
			noindex: true,
		});
	},
	component: SettleRoute,
});
