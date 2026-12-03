/** A unique id for something stored on this phone (a deck, a bill). */
export const newId = (): string =>
	typeof crypto !== "undefined" && "randomUUID" in crypto
		? crypto.randomUUID()
		: `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
