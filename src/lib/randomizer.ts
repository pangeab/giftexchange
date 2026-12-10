import { isDavisMarshall, normalizeParticipantName } from '../data/pangeaRoster';

export interface RosterPerson {
  id: string;
  name: string;
  role: string;
}

export interface DrawnAssignment {
  tokenId: string;
  giverId: string;
  giverName: string;
  giverRole: string;
  recipients: string[];
}

export interface DrawSummary {
  assignments: DrawnAssignment[];
  isOddCount: boolean;
  doubleGiverName: string | null;
  totalParticipants: number;
}

function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 0) return 0;
  const array = new Uint32Array(1);
  const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;
  let value = 0;
  do {
    crypto.getRandomValues(array);
    value = array[0];
  } while (value >= limit);
  return value % maxExclusive;
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateSecretTokenId(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  const alphabet =
    'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  let token = '';
  for (let i = 0; i < bytes.length; i++) {
    token += alphabet[bytes[i] % alphabet.length];
  }
  return token;
}

function buildDerangement(people: RosterPerson[]): RosterPerson[] {
  const n = people.length;
  for (let attempt = 0; attempt < 250; attempt++) {
    const candidate = shuffle(people);
    let valid = true;
    for (let i = 0; i < n; i++) {
      if (candidate[i].id === people[i].id) {
        valid = false;
        break;
      }
    }
    if (valid) return candidate;
  }

  // Fallback: single-cycle Sattolo shift guaranteed to have zero fixed points
  const cycle = shuffle(people);
  const shifted = new Array<RosterPerson>(n);
  for (let i = 0; i < n; i++) {
    shifted[i] = cycle[(i + 1) % n];
  }
  const map = new Map<string, RosterPerson>();
  for (let i = 0; i < n; i++) {
    map.set(cycle[i].id, shifted[i]);
  }
  return people.map((p) => map.get(p.id)!);
}

export function generateGiftExchangeDraw(people: RosterPerson[]): DrawSummary {
  if (people.length < 3) {
    throw new Error('At least 3 participants are required to run a gift exchange.');
  }

  const seenNames = new Set<string>();
  for (const person of people) {
    const norm = normalizeParticipantName(person.name);
    if (!norm) {
      throw new Error('Every participant must have a non-empty name.');
    }
    if (seenNames.has(norm)) {
      throw new Error(`Duplicate participant detected: "${person.name}". Please ensure every name is unique.`);
    }
    seenNames.add(norm);
  }

  const baseReceivers = buildDerangement(people);
  const isOddCount = people.length % 2 === 1;
  let doubleGiverName: string | null = null;

  const assignments: DrawnAssignment[] = people.map((giver, idx) => ({
    tokenId: generateSecretTokenId(),
    giverId: giver.id,
    giverName: giver.name.trim(),
    giverRole: giver.role.trim(),
    recipients: [baseReceivers[idx].name.trim()],
  }));

  if (isOddCount) {
    const davisIndex = people.findIndex((p) => isDavisMarshall(p.name));
    if (davisIndex !== -1) {
      const davis = people[davisIndex];
      const primaryRecipientNorm = normalizeParticipantName(
        assignments[davisIndex].recipients[0],
      );
      const eligibleSecond = shuffle(
        people.filter(
          (p) =>
            p.id !== davis.id &&
            normalizeParticipantName(p.name) !== primaryRecipientNorm,
        ),
      );

      if (eligibleSecond.length === 0) {
        throw new Error('Unable to assign a second unique recipient for Davis Marshall.');
      }

      assignments[davisIndex].recipients.push(eligibleSecond[0].name.trim());
      doubleGiverName = davis.name.trim();
    }
  }

  verifyDrawInvariants(people, assignments, isOddCount);

  return {
    assignments,
    isOddCount,
    doubleGiverName,
    totalParticipants: people.length,
  };
}

function verifyDrawInvariants(
  people: RosterPerson[],
  assignments: DrawnAssignment[],
  isOddCount: boolean,
): void {
  if (assignments.length !== people.length) {
    throw new Error('Assignment count mismatch.');
  }

  const giverSet = new Set<string>();
  const receiverCounts = new Map<string, number>();

  for (const entry of assignments) {
    const giverNorm = normalizeParticipantName(entry.giverName);
    if (giverSet.has(giverNorm)) {
      throw new Error(`Duplicate giver in draw: ${entry.giverName}`);
    }
    giverSet.add(giverNorm);

    const localReceivers = new Set<string>();
    for (const rec of entry.recipients) {
      const recNorm = normalizeParticipantName(rec);
      if (recNorm === giverNorm) {
        throw new Error(`Self-assignment detected for ${entry.giverName}`);
      }
      if (localReceivers.has(recNorm)) {
        throw new Error(`Duplicate recipient inside assignment for ${entry.giverName}`);
      }
      localReceivers.add(recNorm);
      receiverCounts.set(recNorm, (receiverCounts.get(recNorm) ?? 0) + 1);
    }
  }

  if (!isOddCount) {
    for (const p of people) {
      const count = receiverCounts.get(normalizeParticipantName(p.name)) ?? 0;
      if (count !== 1) {
        throw new Error(`Invariant failed: ${p.name} was assigned ${count} times.`);
      }
    }
  } else {
    for (const p of people) {
      const count = receiverCounts.get(normalizeParticipantName(p.name)) ?? 0;
      if (count < 1) {
        throw new Error(`Invariant failed: ${p.name} received 0 assignments.`);
      }
    }
  }
}
