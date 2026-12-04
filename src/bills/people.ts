import type { Bill } from "@/bills/contract";

/** Someone who can share an expense: a person, or a companion they pay for. */
export type Participant = {
	id: string;
	name: string;
	/** Whose balance takes this share: their own id, or their host's. */
	hostId: string;
	isCompanion: boolean;
	/** The host's place in the people order, which picks the avatar colour. */
	seat: number;
};

/**
 * A person's name and seat (their place in the bill's people order, which
 * picks their avatar colour). The schema guarantees every payer is one of
 * the bill's people.
 */
export const findPerson = (
	bill: Bill,
	personId: string,
): { name: string; seat: number } => {
	const seat = bill.people.findIndex((person) => person.id === personId);
	return { name: bill.people[seat]?.name ?? "", seat };
};

/**
 * Everyone who can share an expense, each person followed by their
 * companions. This order decides who gets a split's leftover units, so it
 * must be the same on every phone.
 */
export const billParticipants = (bill: Bill): Participant[] =>
	bill.people.flatMap((person, seat) => [
		{
			id: person.id,
			name: person.name,
			hostId: person.id,
			isCompanion: false,
			seat,
		},
		...person.companions.map((companion) => ({
			id: companion.id,
			name: companion.name,
			hostId: person.id,
			isCompanion: true,
			seat,
		})),
	]);

/** The people and companions an expense leaves out, in participant order. */
export const leftOutNames = (bill: Bill, participantIds: string[]): string[] =>
	billParticipants(bill)
		.filter((participant) => !participantIds.includes(participant.id))
		.map((participant) => participant.name);

/** The companions a host actually paid for: the ones in at least one expense. */
export const coveredNames = (bill: Bill, hostId: string): string[] => {
	const host = bill.people.find((person) => person.id === hostId);
	const companions = host?.companions ?? [];
	return companions
		.filter((companion) =>
			bill.expenses.some((expense) =>
				expense.participantIds.includes(companion.id),
			),
		)
		.map((companion) => companion.name);
};
