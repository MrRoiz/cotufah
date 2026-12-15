import type { Receipt, ReceiptLine, ReceiptShareRow } from "@/bills/receipt";
import {
	drawBarcode,
	drawPill,
	drawText,
	wrapText,
} from "@/bills/receipt-image/paint";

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
/** How far apart the lines of wrapped text sit. */
const LINE_GAP = 16;
const DETAIL_GAP = 14;
const TITLE_GAP = 22;

/**
 * Every line of the receipt top to bottom, in the same order as
 * `ReceiptPaper`, laid out between `left` and `right`. Text that doesn't fit
 * wraps, measured with `measure`, so each block knows its height before it is
 * painted. The settling total sits in a lime pill: it is the number the
 * picture is shared for.
 */
export const receiptBlocks = ({
	receipt,
	theme,
	measure,
	left,
	right,
}: {
	receipt: Receipt;
	theme: Theme;
	measure: CanvasRenderingContext2D;
	left: number;
	right: number;
}): Block[] => {
	const { paid, share, settle } = receipt;
	const center = (left + right) / 2;
	const width = right - left;

	const centered = ({
		text,
		font,
		color,
		height,
	}: {
		text: string;
		font: string;
		color: string;
		height: number;
	}): Block => {
		const lines = wrapText(measure, { text, font, maxWidth: width });
		return {
			height: height + (lines.length - 1) * TITLE_GAP,
			paint: (context, top) => {
				context.textBaseline = "middle";
				lines.forEach((line, index) => {
					drawText(context, {
						text: line,
						x: center,
						y: top + 10 + index * TITLE_GAP,
						font,
						color,
						align: "center",
					});
				});
			},
		};
	};
	const row = ({
		line,
		font,
		color,
	}: {
		line: Omit<ReceiptLine, "key">;
		font: string;
		color: string;
	}): Block => {
		measure.font = font;
		const amountWidth = measure.measureText(line.amount).width;
		const labels = wrapText(measure, {
			text: line.label,
			font,
			maxWidth: width - amountWidth - 12,
		});
		return {
			height: 20 + (labels.length - 1) * LINE_GAP,
			paint: (context, top) => {
				context.textBaseline = "middle";
				labels.forEach((label, index) => {
					drawText(context, {
						text: label,
						x: left,
						y: top + 10 + index * LINE_GAP,
						font,
						color,
					});
				});
				drawText(context, {
					text: line.amount,
					x: right,
					y: top + 10,
					font,
					color,
					align: "right",
				});
			},
		};
	};
	const lines = (items: ReceiptLine[]): Block[] =>
		items.map((line) =>
			row({ line, font: `600 13px ${theme.mono}`, color: theme.muted }),
		);
	const total = (line: Omit<ReceiptLine, "key">): Block => {
		const block = row({
			line,
			font: `800 15px ${theme.mono}`,
			color: theme.paperInk,
		});
		return { ...block, height: block.height + 6 };
	};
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
		centered({
			text: receipt.title.toUpperCase(),
			font: `800 19px ${theme.display}`,
			color: theme.paperInk,
			height: 26,
		}),
		centered({
			text: receipt.subtitle,
			font: `12px ${theme.mono}`,
			color: theme.muted,
			height: 18,
		}),
		rule,
		total(paid),
		...lines(paid.lines),
		rule,
		total(share),
		...share.rows.map((shareRow) =>
			shareRowBlock({ shareRow, theme, measure, left, right }),
		),
		...share.reasons.map((reason) =>
			row({
				line: reason,
				font: `600 12px ${theme.mono}`,
				color: theme.muted,
			}),
		),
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
		centered({
			text: receipt.thanks,
			font: `12px ${theme.mono}`,
			color: theme.muted,
			height: 18,
		}),
	];
};

/**
 * An expense under "Le tocó": its name (wrapped) with the amounts on the
 * first line, then how it was cut; or the name and «No entró».
 */
const shareRowBlock = ({
	shareRow,
	theme,
	measure,
	left,
	right,
}: {
	shareRow: ReceiptShareRow;
	theme: Theme;
	measure: CanvasRenderingContext2D;
	left: number;
	right: number;
}): Block => {
	const nameFont = `700 13px ${theme.mono}`;
	const valueFont = `13px ${theme.mono}`;
	const detailFont = `11px ${theme.mono}`;
	const firstLine = 16;
	const eachRight = right - EACH_COLUMN;
	const side = shareRow.isIn ? shareRow.each : shareRow.note;
	measure.font = valueFont;
	const sideWidth = measure.measureText(side).width;
	const nameRight = shareRow.isIn ? eachRight : right;
	const names = wrapText(measure, {
		text: shareRow.name,
		font: nameFont,
		maxWidth: nameRight - sideWidth - left - 12,
	});
	const details = shareRow.isIn
		? wrapText(measure, {
				text: shareRow.detail,
				font: detailFont,
				maxWidth: right - left,
			})
		: [];
	const detailTop = firstLine + names.length * LINE_GAP;
	const height = shareRow.isIn
		? detailTop + (details.length - 1) * DETAIL_GAP + 8
		: firstLine + (names.length - 1) * LINE_GAP + 12;

	return {
		height,
		paint: (context, top) => {
			context.textBaseline = "alphabetic";
			names.forEach((name, index) => {
				drawText(context, {
					text: name,
					x: left,
					y: top + firstLine + index * LINE_GAP,
					font: nameFont,
					color: theme.paperInk,
				});
			});
			drawText(context, {
				text: side,
				x: nameRight,
				y: top + firstLine,
				font: valueFont,
				color: theme.muted,
				align: "right",
			});
			if (!shareRow.isIn) {
				return;
			}
			drawText(context, {
				text: shareRow.amount,
				x: right,
				y: top + firstLine,
				font: nameFont,
				color: theme.paperInk,
				align: "right",
			});
			details.forEach((detail, index) => {
				drawText(context, {
					text: detail,
					x: left,
					y: top + detailTop + index * DETAIL_GAP,
					font: detailFont,
					color: theme.muted,
				});
			});
		},
	};
};
