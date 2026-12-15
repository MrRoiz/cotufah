import type { Receipt } from "@/bills/receipt";
import {
	type Block,
	receiptBlocks,
	type Theme,
} from "@/bills/receipt-image/blocks";
import { drawPill, drawText, tracePaper } from "@/bills/receipt-image/paint";

/**
 * The receipt as a branded PNG for the group chat, styled like the shared-link
 * cards: the logo and name with a «Cuentas» pill on top, the receipt as a
 * tilted sticker (ink outline, hard shadow, torn edges) and the site's address
 * at the foot, so whoever sees the picture knows where it came from. Colours
 * and fonts are read from the page's tokens.
 */

/** Layout in CSS pixels; the canvas is drawn at `SCALE` for sharp text. */
const WIDTH = 360;
const SCALE = 3;
const MARGIN = 20;
const HEADER_HEIGHT = 44;
const FOOTER_HEIGHT = 48;
const PAPER_PADDING = 18;
const TOOTH = 12;
const STICKER_OFFSET = 5;
const TILT_RADIANS = (-1.5 * Math.PI) / 180;
/** Room above and below the paper for its corners once tilted. */
const TILT_ROOM = 12;
const LOGO_SIZE = 30;
const LOGO_PATH = "/icons/cotufa.svg";
const FALLBACK_MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

export const drawReceipt = async ({
	receipt,
	watermark,
	brand,
}: {
	receipt: Receipt;
	/** Printed at the foot: the site's address. */
	watermark: string;
	/** The app's name and the «Cuentas» pill next to it. */
	brand: { name: string; label: string };
}): Promise<Blob> => {
	const [logo] = await Promise.all([
		loadImage(LOGO_PATH),
		document.fonts.ready,
	]);
	const theme = readTheme();

	const paper = {
		left: MARGIN,
		top: MARGIN + HEADER_HEIGHT + TILT_ROOM,
		width: WIDTH - MARGIN * 2 - STICKER_OFFSET,
		height: 0,
	};
	const blocks = receiptBlocks({
		receipt,
		theme,
		left: paper.left + PAPER_PADDING,
		right: paper.left + paper.width - PAPER_PADDING,
	});
	paper.height =
		blocks.reduce((sum, block) => sum + block.height, 0) + PAPER_PADDING * 2;
	const height =
		paper.top + paper.height + STICKER_OFFSET + TILT_ROOM + FOOTER_HEIGHT;

	const canvas = document.createElement("canvas");
	canvas.width = WIDTH * SCALE;
	canvas.height = height * SCALE;
	const context = canvas.getContext("2d");
	if (!context) {
		throw new Error("drawReceipt: this browser has no 2D canvas");
	}
	context.scale(SCALE, SCALE);

	context.fillStyle = theme.page;
	context.fillRect(0, 0, WIDTH, height);
	paintHeader(context, { logo, brand, theme });
	paintSticker(context, { paper, blocks, theme });
	context.textBaseline = "middle";
	drawText(context, {
		text: watermark,
		x: WIDTH / 2,
		y: height - FOOTER_HEIGHT / 2,
		font: `800 17px ${theme.display}`,
		color: theme.ink,
		align: "center",
	});

	return toPng(canvas);
};

const readTheme = (): Theme => {
	const root = getComputedStyle(document.documentElement);
	const token = (name: string) => root.getPropertyValue(name).trim();
	return {
		page: token("--background"),
		ink: token("--foreground"),
		paper: token("--card"),
		paperInk: token("--card-foreground"),
		muted: token("--muted-foreground"),
		lime: token("--accent-lime"),
		cyan: token("--accent-cyan"),
		accentInk: token("--accent-ink"),
		sticker: token("--sticker-color"),
		display: getComputedStyle(document.body).fontFamily,
		mono: token("--font-mono") || FALLBACK_MONO,
	};
};

/** The logo and the app's name on the left, the «Cuentas» pill on the right. */
const paintHeader = (
	context: CanvasRenderingContext2D,
	{
		logo,
		brand,
		theme,
	}: {
		logo: HTMLImageElement;
		brand: { name: string; label: string };
		theme: Theme;
	},
) => {
	const middle = MARGIN + HEADER_HEIGHT / 2;
	context.drawImage(logo, MARGIN, middle - LOGO_SIZE / 2, LOGO_SIZE, LOGO_SIZE);
	context.textBaseline = "middle";
	drawText(context, {
		text: brand.name,
		x: MARGIN + LOGO_SIZE + 8,
		y: middle,
		font: `800 22px ${theme.display}`,
		color: theme.ink,
	});
	drawPill(context, {
		text: brand.label.toUpperCase(),
		x: WIDTH - MARGIN,
		y: middle,
		font: `800 11px ${theme.display}`,
		fill: theme.cyan,
		ink: theme.accentInk,
		align: "right",
	});
};

/** The paper, tilted like a sticker on the table, with its lines on it. */
const paintSticker = (
	context: CanvasRenderingContext2D,
	{
		paper,
		blocks,
		theme,
	}: {
		paper: { left: number; top: number; width: number; height: number };
		blocks: Block[];
		theme: Theme;
	},
) => {
	const centerX = paper.left + paper.width / 2;
	const centerY = paper.top + paper.height / 2;
	context.save();
	context.translate(centerX, centerY);
	context.rotate(TILT_RADIANS);
	context.translate(-centerX, -centerY);

	tracePaper(context, {
		...paper,
		left: paper.left + STICKER_OFFSET,
		top: paper.top + STICKER_OFFSET,
		tooth: TOOTH,
	});
	context.fillStyle = theme.sticker;
	context.fill();

	tracePaper(context, { ...paper, tooth: TOOTH });
	context.fillStyle = theme.paper;
	context.fill();
	context.lineWidth = 2.5;
	context.lineJoin = "round";
	context.strokeStyle = theme.ink;
	context.stroke();

	let top = paper.top + PAPER_PADDING;
	for (const block of blocks) {
		block.paint(context, top);
		top += block.height;
	}
	context.restore();
};

const loadImage = (source: string): Promise<HTMLImageElement> =>
	new Promise((resolve, reject) => {
		const image = new Image();
		image.onload = () => resolve(image);
		image.onerror = () =>
			reject(new Error(`drawReceipt: could not load ${source}`));
		image.src = source;
	});

const toPng = (canvas: HTMLCanvasElement): Promise<Blob> =>
	new Promise((resolve, reject) => {
		canvas.toBlob((blob) => {
			if (blob) {
				resolve(blob);
				return;
			}
			reject(new Error("drawReceipt: the canvas could not be saved as PNG"));
		}, "image/png");
	});
