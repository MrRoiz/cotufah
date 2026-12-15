import type { Receipt, ReceiptLine, ReceiptShareRow } from "@/bills/receipt";
import { drawBarcode, drawPill, drawText } from "@/bills/receipt-image/paint";

/** The page's colours and fonts, read from its tokens. */
export type Theme = {
	page: string;
	ink: string;
	paper: string;
	paperInk: string;
	muted: string;
	lime: string;
	cyan: string;
	accentInk: string;
	sticker: string;
	display: string;
	mono: string;
};

type Painter = (context: CanvasRenderingContext2D, top: number) => void;

/** One block of the receipt: how tall it is and how to paint it at `top`. */
export type Block = { height: number; paint: Painter };

const EACH_COLUMN = 96;

/**
 * Every line of the receipt top to bottom, in the same order as
 * `ReceiptPaper`, laid out between `left` and `right`. The settling total
 * sits in a lime pill: it is the number the picture is shared for.
 */
export const receiptBlocks = ({
	receipt,
	theme,
	left,
	right,
}: {
	receipt: Receipt;
	theme: Theme;
	left: number;
	right: number;
}): Block[] => {
	const { paid, share, settle } = receipt;
	const center = (left + right) / 2;
	const row = rowPainter({ left, right });

	const centered =
		(text: string, font: string, color: string): Painter =>
		(context, top) => {
			context.textBaseline = "middle";
			drawText(context, {
				text,
				x: center,
				y: top + 10,
				font,
				color,
				align: "center",
				maxWidth: right - left,
			});
		};
	const lines = (items: ReceiptLine[]): Block[] =>
		items.map((line) => ({
			height: 20,
			paint: row({ line, font: `600 13px ${theme.mono}`, color: theme.muted }),
		}));
	const total = (line: Omit<ReceiptLine, "key">): Block => ({
		height: 26,
		paint: row({
			line: { key: "total", ...line },
			font: `800 15px ${theme.mono}`,
			color: theme.paperInk,
		}),
	});
	const rule: Block = {
		height: 22,
		paint: (context, top) => {
			context.strokeStyle = theme.muted;
			context.globalAlpha = 0.5;
			context.lineWidth = 2;
			context.setLineDash([6, 4]);
			context.beginPath();
			context.moveTo(left, top + 11);
			context.lineTo(right, top + 11);
			context.stroke();
			context.setLineDash([]);
			context.globalAlpha = 1;
		},
	};

	const settleBlocks: Block[] = settle
		? [
				rule,
				{
					height: 30,
					paint: (context, top) => {
						const middle = top + 13;
						context.textBaseline = "middle";
						drawText(context, {
							text: settle.label,
							x: left,
							y: middle,
							font: `800 15px ${theme.mono}`,
							color: theme.paperInk,
						});
						if (settle.amount) {
							drawPill(context, {
								text: settle.amount,
								x: right,
								y: middle,
								font: `800 14px ${theme.mono}`,
								fill: theme.lime,
								ink: theme.accentInk,
								align: "right",
							});
						}
					},
				},
				...lines(settle.lines),
				...(settle.pending ? [total(settle.pending)] : []),
			]
		: [];

	return [
		{
			height: 26,
			paint: centered(
				receipt.title.toUpperCase(),
				`800 19px ${theme.display}`,
				theme.paperInk,
			),
		},
		{
			height: 18,
			paint: centered(receipt.subtitle, `12px ${theme.mono}`, theme.muted),
		},
		rule,
		total(paid),
		...lines(paid.lines),
		rule,
		total(share),
		...share.rows.map((shareRow) =>
			shareRowBlock({ shareRow, theme, left, right }),
		),
		...share.reasons.map((reason) => ({
			height: 20,
			paint: row({
				line: reason,
				font: `600 12px ${theme.mono}`,
				color: theme.muted,
			}),
		})),
		...settleBlocks,
		rule,
		{
			height: 40,
			paint: (context, top) => {
				drawBarcode(context, {
					center,
					top,
					width: 160,
					height: 32,
					color: theme.paperInk,
				});
			},
		},
		{
			height: 18,
			paint: centered(receipt.thanks, `12px ${theme.mono}`, theme.muted),
		},
	];
};

/** A label on the left and its amount on the right, on one line. */
const rowPainter =
	({ left, right }: { left: number; right: number }) =>
	({
		line,
		font,
		color,
	}: {
		line: ReceiptLine;
		font: string;
		color: string;
	}): Painter =>
	(context, top) => {
		context.font = font;
		context.textBaseline = "middle";
		const amountWidth = context.measureText(line.amount).width;
		const middle = top + 10;
		drawText(context, {
			text: line.label,
			x: left,
			y: middle,
			font,
			color,
			maxWidth: right - left - amountWidth - 12,
		});
		drawText(context, {
			text: line.amount,
			x: right,
			y: middle,
			font,
			color,
			align: "right",
		});
	};

/** An expense under "Le tocó": name and amounts on one line, the detail under it. */
const shareRowBlock = ({
	shareRow,
	theme,
	left,
	right,
}: {
	shareRow: ReceiptShareRow;
	theme: Theme;
	left: number;
	right: number;
}): Block => ({
	height: 40,
	paint: (context, top) => {
		const nameLine = top + 16;
		const eachRight = right - EACH_COLUMN;
		const nameFont = `700 13px ${theme.mono}`;
		context.textBaseline = "alphabetic";

		if (!shareRow.isIn) {
			drawText(context, {
				text: shareRow.name,
				x: left,
				y: nameLine,
				font: nameFont,
				color: theme.paperInk,
				maxWidth: eachRight - left,
			});
			drawText(context, {
				text: shareRow.note,
				x: right,
				y: nameLine,
				font: `13px ${theme.mono}`,
				color: theme.muted,
				align: "right",
			});
			return;
		}

		context.font = `13px ${theme.mono}`;
		const eachWidth = context.measureText(shareRow.each).width;
		drawText(context, {
			text: shareRow.name,
			x: left,
			y: nameLine,
			font: nameFont,
			color: theme.paperInk,
			maxWidth: eachRight - eachWidth - left - 12,
		});
		drawText(context, {
			text: shareRow.each,
			x: eachRight,
			y: nameLine,
			font: `13px ${theme.mono}`,
			color: theme.muted,
			align: "right",
		});
		drawText(context, {
			text: shareRow.amount,
			x: right,
			y: nameLine,
			font: nameFont,
			color: theme.paperInk,
			align: "right",
		});
		drawText(context, {
			text: shareRow.detail,
			x: left,
			y: top + 32,
			font: `11px ${theme.mono}`,
			color: theme.muted,
			maxWidth: right - left,
		});
	},
});
