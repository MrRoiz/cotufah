import { createFileRoute } from "@tanstack/react-router";

import { BillScreen } from "@/bills/screens/bill-screen";
import { pageMeta } from "@/config/seo";
import { getMessages } from "@/i18n";

const BillRoute = () => {
	const { lang, billId } = Route.useParams();

	return <BillScreen billId={billId} lang={lang} />;
};

export const Route = createFileRoute("/$lang/_app/bills/$billId/")({
	ssr: false,
	head: ({ params }) => {
		const messages = getMessages(params.lang);
		return pageMeta({
			lang: params.lang,
			title: messages.bills.title,
			noindex: true,
		});
	},
	component: BillRoute,
});
