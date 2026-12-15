/** Canvas drawing helpers for the receipt image: text, the torn paper, pills and bars. */

/** Draws one line of text, cut with "…" when it would not fit `maxWidth`. */
export const drawText = (
	context: CanvasRenderingContext2D,
	{
		text,
		x,
		y,
		font,
		color,
		align = "left",
		maxWidth = Number.POSITIVE_INFINITY,
	}: {
		text: string;
		x: number;
		y: number;
		font: string;
		color: string;
		align?: CanvasTextAlign;
		maxWidth?: number;
	},
) => {
	context.font = font;
	context.fillStyle = color;
	context.textAlign = align;
	let shown = text;
	while (shown.length > 1 && context.measureText(shown).width > maxWidth) {
		shown = `${shown.slice(0, -2)}…`;
	}
	context.fillText(shown, x, y);
};

/** The part of a canvas context that measures text. */
type TextMeasure = {
	font: string;
	measureText: (text: string) => { width: number };
};

/**
 * Splits text into the lines that fit `maxWidth` in `font`, at spaces; a word
 * wider than the line is broken where it runs out.
 */
export const wrapText = (
	context: TextMeasure,
	{ text, font, maxWidth }: { text: string; font: string; maxWidth: number },
): string[] => {
	context.font = font;
	const fits = (line: string) => context.measureText(line).width <= maxWidth;
	const lines: string[] = [];
	let current = "";

	for (const word of text.split(" ")) {
		const candidate = current ? `${current} ${word}` : word;
		if (fits(candidate)) {
			current = candidate;
			continue;
		}
		if (current) {
			lines.push(current);
		}
		current = word;
		while (current.length > 1 && !fits(current)) {
			let cut = current.length - 1;
			while (cut > 1 && !fits(current.slice(0, cut))) {
				cut -= 1;
			}
			lines.push(current.slice(0, cut));
			current = current.slice(cut);
		}
	}
	lines.push(current);
	return lines;
};

/** Traces a box whose top and bottom are zigzag teeth, like `receipt-edge`. */
export const tracePaper = (
	context: CanvasRenderingContext2D,
	{
		left,
		top,
		width,
		height,
		tooth,
	}: {
		left: number;
		top: number;
		width: number;
		height: number;
		tooth: number;
	},
) => {
	const right = left + width;
	const bottom = top + height;
	const half = tooth / 2;

	context.beginPath();
	context.moveTo(left, top + half);
	for (let x = left; x < right; x += tooth) {
		context.lineTo(Math.min(x + half, right), top);
		context.lineTo(Math.min(x + tooth, right), top + half);
	}
	context.lineTo(right, bottom - half);
	for (let x = right; x > left; x -= tooth) {
		context.lineTo(Math.max(x - half, left), bottom);
		context.lineTo(Math.max(x - tooth, left), bottom - half);
	}
	context.closePath();
};

/** A rounded label with an ink outline, like the app's pills and chips. */
export const drawPill = (
	context: CanvasRenderingContext2D,
	{
		text,
		x,
		y,
		font,
		fill,
		ink,
		align,
	}: {
		text: string;
		/** The pill's left edge, or its right edge when `align` is "right". */
		x: number;
		/** The pill's vertical middle. */
		y: number;
		font: string;
		fill: string;
		ink: string;
		align: "left" | "right";
	},
) => {
	const paddingX = 9;
	const height = 22;
	context.font = font;
	const width = context.measureText(text).width + paddingX * 2;
	const left = align === "right" ? x - width : x;

	context.beginPath();
	context.roundRect(left, y - height / 2, width, height, height / 2);
	context.fillStyle = fill;
	context.fill();
	context.lineWidth = 2;
	context.strokeStyle = ink;
	context.stroke();

	context.textBaseline = "middle";
	drawText(context, {
		text,
		x: left + width / 2,
		y: y + 1,
		font,
		color: ink,
		align: "center",
	});
};

/** Bar, gap, bar, gap…: the same uneven bars as the `receipt-barcode` utility. */
const BARCODE_PATTERN = [2, 2, 1, 2, 3, 1, 1, 3];

export const drawBarcode = (
	context: CanvasRenderingContext2D,
	{
		center,
		top,
		width,
		height,
		color,
	}: {
		center: number;
		top: number;
		width: number;
		height: number;
		color: string;
	},
) => {
	const left = center - width / 2;
	context.fillStyle = color;
	let x = left;
	let index = 0;
	while (x < left + width) {
		const step = BARCODE_PATTERN[index % BARCODE_PATTERN.length] ?? 1;
		const isBar = index % 2 === 0;
		if (isBar) {
			context.fillRect(x, top, Math.min(step, left + width - x), height);
		}
		x += step;
		index += 1;
	}
};
