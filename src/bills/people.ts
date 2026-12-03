import type { Bill } from "@/bills/contract";

/**
 * A person's name and seat (their place in the bill's people order, which
 * picks their avatar colour). The schema guarantees every id an expense names
 * is one of the bill's people.
 */
export const findPerson = (
	bill: Bill,
	personId: string,
): { name: string; seat: number } => {
	const seat = bill.people.findIndex((person) => person.id === personId);
	return { name: bill.people[seat]?.name ?? "", seat };
};

/** The people an expense leaves out, in the bill's people order. */
export const leftOutNames = (bill: Bill, participantIds: string[]): string[] =>
	bill.people
		.filter((person) => !participantIds.includes(person.id))
		.map((person) => person.name);
