import { describe, expect, it } from "vitest";

import { imageSize } from "@/bills/receipt-image";
import { wrapText } from "@/bills/receipt-image/paint";

/** A stand-in canvas where every character is 10px wide. */
const measure = {
	font: "",
	measureText: (text: string) => ({ width: text.length * 10 }),
};

const wrap = (text: string, maxWidth: number) =>
	wrapText(measure, { text, font: "13px mono", maxWidth });

describe("wrapText", () => {
	it("keeps text that fits on one line", () => {
		expect(wrap("Cerveza", 100)).toEqual(["Cerveza"]);
	});

	it("breaks at spaces, filling each line as far as it goes", () => {
		expect(wrap("Almuerzo típico con mojarra y patacones", 160)).toEqual([
			"Almuerzo típico",
			"con mojarra y",
			"patacones",
		]);
	});

	it("breaks a word wider than the line where it runs out", () => {
		expect(wrap("De Supercalifragilistico", 100)).toEqual([
			"De",
			"Supercalif",
			"ragilistic",
			"o",
		]);
	});

	it("gives one empty line for empty text", () => {
		expect(wrap("", 100)).toEqual([""]);
	});
});

describe("imageSize", () => {
	it("keeps a short receipt at its own width, with the brand at its size", () => {
		expect(imageSize(300)).toMatchObject({ width: 420, brandScale: 1 });
	});

	it("widens a long receipt's background to 3:4 and grows the brand with it", () => {
		const { width, height, brandScale } = imageSize(1600);
		expect(height / width).toBeCloseTo(4 / 3);
		expect(brandScale).toBeCloseTo(width / 420);
		expect(brandScale).toBeGreaterThan(3);
	});

	it("never makes the picture taller than 3:4", () => {
		for (const paperHeight of [100, 400, 520, 800, 5000]) {
			const { width, height } = imageSize(paperHeight);
			expect(height / width).toBeLessThanOrEqual(4 / 3 + 1e-9);
		}
	});
});
