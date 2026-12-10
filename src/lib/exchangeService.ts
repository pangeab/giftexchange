import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ODD_RULE_RECIPIENT_LABEL,
  PANGEA_BOCAS_TEAM,
  normalizeParticipantName,
} from '../data/pangeaRoster';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  generateGiftExchangeDraw,
  type DrawSummary,
  type RosterPerson,
} from './randomizer';

export const DEFAULT_EXCHANGE_ID = 'pangea_bocas_2026';
const BOOTSTRAP_OWNER_ID = 'pangea_bocas_admin';

export class SlotAlreadyClaimedError extends Error {
  constructor() {
    super('SLOT_ALREADY_CLAIMED');
    this.name = 'SlotAlreadyClaimedError';
  }
}

export interface ExchangeRecord {
  id: string;
  title: string;
  ownerId: string;
  ownerEmail: string;
  status: 'draft' | 'drawn';
  participantCount: number;
  oddRuleRecipient: string;
  lastDrawnAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ParticipantRecord extends RosterPerson {
  exchangeId: string;
  ownerId: string;
  normalizedName: string;
  email: string;
  createdAt: Date | null;
}

export interface TokenRecord {
  tokenId: string;
  exchangeId: string;
  ownerId: string;
  giverId: string;
  giverName: string;
  giverRole: string;
  recipients: string[];
  participantCount: number;
  revealedAt: Date | null;
  emailedAt: Date | null;
  createdAt: Date | null;
}

export interface WishlistEntry {
  id: string;
  name: string;
  normalizedName: string;
  wishlist: string;
  updatedAt: Date | null;
}

export interface OrganizerWorkspaceData {
  exchange: ExchangeRecord | null;
  participants: ParticipantRecord[];
  tokens: TokenRecord[];
  wishlists: WishlistEntry[];
}

export type ClaimMatchResult =
  | {
      matched: true;
      token: TokenRecord;
      wishlists: WishlistEntry[];
      registeredEmail: string;
      alreadyClaimedBySameEmail: boolean;
    }
  | {
      matched: false;
      registeredName: string;
      registeredEmail: string;
      wishlists: WishlistEntry[];
    };

function toDateOrNull(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  return null;
}

function createDocId(prefix: string): string {
  const raw = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  return `${prefix}_${raw}`;
}

function toAsciiSlug(name: string): string {
  const ascii = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);

  if (ascii.length > 0) {
    return ascii;
  }

  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return String(Math.abs(hash));
}

export function toWishlistDocId(name: string): string {
  return `w_${toAsciiSlug(name)}`;
}

export function toSlotDocId(name: string): string {
  return `slot_${toAsciiSlug(name)}`;
}

async function hashEmailSha256(email: string): Promise<string> {
  const clean = email.trim().toLowerCase();
  const data = new TextEncoder().encode(clean);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function fetchPublicWishlists(): Promise<WishlistEntry[]> {
  let snap;
  try {
    const q = query(
      collection(db, 'wishlists'),
      where('isPublic', '==', true),
      limit(100),
    );
    snap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'wishlists');
  }

  return snap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? ''),
        normalizedName: String(data.normalizedName ?? ''),
        wishlist: String(data.wishlist ?? ''),
        updatedAt: toDateOrNull(data.updatedAt),
      };
    })
    .sort((a, b) => {
      const bTime = b.updatedAt?.getTime() ?? 0;
      const aTime = a.updatedAt?.getTime() ?? 0;
      if (bTime !== aTime) return bTime - aTime;
      return a.name.localeCompare(b.name);
    });
}

export async function submitWishlistAndOptionalEmail(
  rawName: string,
  rawWishlist: string,
  rawEmail: string,
): Promise<void> {
  const cleanName = rawName.trim().replace(/\s+/g, ' ');
  const cleanWishlist = rawWishlist.trim();
  const cleanEmail = rawEmail.trim();
  const normalized = normalizeParticipantName(cleanName);

  if (!cleanName || cleanName.length > 80) {
    throw new Error('Name must be between 1 and 80 characters.');
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (cleanWishlist.length > 400) {
    throw new Error('Wishlist must be 400 characters or fewer.');
  }

  try {
    await addDoc(collection(db, 'contactEmails'), {
      name: cleanName,
      normalizedName: normalized,
      email: cleanEmail,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'contactEmails');
  }

  if (cleanWishlist) {
    const wishlistId = toWishlistDocId(cleanName);
    const wishlistRef = doc(db, 'wishlists', wishlistId);

    let existingSnap;
    try {
      existingSnap = await getDoc(wishlistRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `wishlists/${wishlistId}`);
    }

    try {
      if (existingSnap.exists()) {
        await updateDoc(wishlistRef, {
          name: cleanName,
          wishlist: cleanWishlist,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(wishlistRef, {
          name: cleanName,
          normalizedName: normalized,
          wishlist: cleanWishlist,
          isPublic: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `wishlists/${wishlistId}`);
    }
  }
}

async function bootstrapDefaultExchangeFromPublic(): Promise<boolean> {
  const roster: RosterPerson[] = PANGEA_BOCAS_TEAM.map((member) => ({
    id: createDocId('p'),
    name: member.name,
    role: member.role,
  }));

  const summary = generateGiftExchangeDraw(roster);
  const batch = writeBatch(db);

  batch.set(doc(db, 'exchanges', DEFAULT_EXCHANGE_ID), {
    title: 'Pangea Bocas Gift Exchange',
    ownerId: BOOTSTRAP_OWNER_ID,
    ownerEmail: 'info@pangeabocas.com',
    status: 'drawn',
    participantCount: roster.length,
    oddRuleRecipient: ODD_RULE_RECIPIENT_LABEL,
    lastDrawnAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  for (const person of roster) {
    batch.set(
      doc(db, 'exchanges', DEFAULT_EXCHANGE_ID, 'participants', person.id),
      {
        exchangeId: DEFAULT_EXCHANGE_ID,
        ownerId: BOOTSTRAP_OWNER_ID,
        name: person.name,
        normalizedName: normalizeParticipantName(person.name),
        role: person.role,
        email: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    );
  }

  for (const assignment of summary.assignments) {
    batch.set(doc(db, 'tokens', assignment.tokenId), {
      exchangeId: DEFAULT_EXCHANGE_ID,
      ownerId: BOOTSTRAP_OWNER_ID,
      giverId: assignment.giverId,
      giverName: assignment.giverName,
      giverRole: assignment.giverRole,
      recipients: assignment.recipients,
      participantCount: roster.length,
      revealedAt: null,
      emailedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'claimSlots', toSlotDocId(assignment.giverName)), {
      exchangeId: DEFAULT_EXCHANGE_ID,
      ownerId: BOOTSTRAP_OWNER_ID,
      participantName: assignment.giverName,
      normalizedName: normalizeParticipantName(assignment.giverName),
      tokenId: assignment.tokenId,
      claimedAt: null,
      claimedEmailHash: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return true;
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    if (code === 'permission-denied' || code === 'already-exists') {
      // Another teammate or organizer already initialized the default exchange
      return false;
    }
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `exchanges/${DEFAULT_EXCHANGE_ID}`,
    );
  }
}

export async function claimOrLookupParticipantMatch(
  rawName: string,
  rawEmail: string,
  rawWishlist: string,
): Promise<ClaimMatchResult> {
  const cleanName = rawName.trim().replace(/\s+/g, ' ');
  const cleanEmail = rawEmail.trim();
  const cleanWishlist = rawWishlist.trim();
  const normalizedName = normalizeParticipantName(cleanName);

  if (!cleanName || cleanName.length > 80) {
    throw new Error('Name must be between 1 and 80 characters.');
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (cleanWishlist.length > 400) {
    throw new Error('Wishlist must be 400 characters or fewer.');
  }

  const slotId = toSlotDocId(cleanName);
  const slotRef = doc(db, 'claimSlots', slotId);
  const emailHash = await hashEmailSha256(cleanEmail);

  let slotSnap;
  try {
    slotSnap = await getDoc(slotRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `claimSlots/${slotId}`);
  }

  const isPresetMember = PANGEA_BOCAS_TEAM.some(
    (m) => normalizeParticipantName(m.name) === normalizedName,
  );

  if (!slotSnap.exists() && isPresetMember) {
    await bootstrapDefaultExchangeFromPublic();
    try {
      slotSnap = await getDoc(slotRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `claimSlots/${slotId}`);
    }
  }

  if (!slotSnap.exists()) {
    await submitWishlistAndOptionalEmail(cleanName, cleanWishlist, cleanEmail);
    const wishlists = await fetchPublicWishlists();
    return {
      matched: false,
      registeredName: cleanName,
      registeredEmail: cleanEmail,
      wishlists,
    };
  }

  const slotData = slotSnap.data();
  const tokenId = String(slotData.tokenId ?? '').trim();
  const existingClaimedAt = toDateOrNull(slotData.claimedAt);
  const existingEmailHash = String(slotData.claimedEmailHash ?? '');

  if (existingClaimedAt !== null && existingEmailHash !== emailHash) {
    throw new SlotAlreadyClaimedError();
  }

  await submitWishlistAndOptionalEmail(cleanName, cleanWishlist, cleanEmail);

  if (existingClaimedAt === null) {
    try {
      await updateDoc(slotRef, {
        claimedAt: serverTimestamp(),
        claimedEmailHash: emailHash,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `claimSlots/${slotId}`);
    }
  }

  let token = await fetchTokenById(tokenId);
  if (!token) {
    const wishlists = await fetchPublicWishlists();
    return {
      matched: false,
      registeredName: cleanName,
      registeredEmail: cleanEmail,
      wishlists,
    };
  }

  const hasSelfAssignment = token.recipients.some(
    (rec) => normalizeParticipantName(rec) === normalizedName,
  );
  if (hasSelfAssignment) {
    throw new Error('Self-assignment guard triggered. Please ask the organizer to re-run the draw.');
  }

  if (!token.revealedAt) {
    try {
      await markTokenRevealed(token.tokenId);
      token = { ...token, revealedAt: new Date() };
    } catch (revealError) {
      console.error('Could not record reveal timestamp:', revealError);
    }
  }

  const wishlists = await fetchPublicWishlists();

  return {
    matched: true,
    token,
    wishlists,
    registeredEmail: cleanEmail,
    alreadyClaimedBySameEmail: existingClaimedAt !== null,
  };
}

export async function loadOrganizerWorkspace(
  user: User,
): Promise<OrganizerWorkspaceData> {
  const isBootstrappedAdmin =
    user.emailVerified && user.email === 'info@pangeabocas.com';

  const wishlists = await fetchPublicWishlists();

  let exchangeDocs;
  try {
    const exchangesQuery = isBootstrappedAdmin
      ? query(collection(db, 'exchanges'), limit(10))
      : query(
          collection(db, 'exchanges'),
          where('ownerId', '==', user.uid),
          limit(10),
        );
    exchangeDocs = await getDocs(exchangesQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'exchanges');
  }

  if (exchangeDocs.empty) {
    return {
      exchange: null,
      participants: [],
      tokens: [],
      wishlists,
    };
  }

  const parsedExchanges: ExchangeRecord[] = exchangeDocs.docs.map((snap) => {
    const data = snap.data();
    return {
      id: snap.id,
      title: String(data.title ?? 'Pangea Bocas Gift Exchange'),
      ownerId: String(data.ownerId ?? ''),
      ownerEmail: String(data.ownerEmail ?? ''),
      status: data.status === 'drawn' ? 'drawn' : 'draft',
      participantCount: Number(data.participantCount ?? 0),
      oddRuleRecipient: String(
        data.oddRuleRecipient ?? ODD_RULE_RECIPIENT_LABEL,
      ),
      lastDrawnAt: toDateOrNull(data.lastDrawnAt),
      createdAt: toDateOrNull(data.createdAt),
      updatedAt: toDateOrNull(data.updatedAt),
    };
  });

  parsedExchanges.sort((a, b) => {
    const aTime = a.createdAt?.getTime() ?? 0;
    const bTime = b.createdAt?.getTime() ?? 0;
    return bTime - aTime;
  });

  const activeExchange = parsedExchanges[0];

  const participantsPath = `exchanges/${activeExchange.id}/participants`;
  let participantSnap;
  try {
    const pQuery = query(
      collection(db, 'exchanges', activeExchange.id, 'participants'),
      where('ownerId', '==', activeExchange.ownerId),
      limit(100),
    );
    participantSnap = await getDocs(pQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, participantsPath);
  }

  // Admin can read isolated contactEmails submitted via the public form
  const submittedEmailMap = new Map<
    string,
    { email: string; updatedAtMs: number }
  >();
  if (isBootstrappedAdmin) {
    try {
      const contactSnap = await getDocs(
        query(collection(db, 'contactEmails'), limit(100)),
      );
      for (const cDoc of contactSnap.docs) {
        const cData = cDoc.data();
        const norm = String(cData.normalizedName ?? '');
        const email = String(cData.email ?? '').trim();
        const ts = toDateOrNull(cData.updatedAt)?.getTime() ?? 0;
        if (!norm || !email) continue;
        const prev = submittedEmailMap.get(norm);
        if (!prev || ts >= prev.updatedAtMs) {
          submittedEmailMap.set(norm, { email, updatedAtMs: ts });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'contactEmails');
    }
  }

  const participants: ParticipantRecord[] = participantSnap.docs
    .map((snap) => {
      const data = snap.data();
      const norm = String(data.normalizedName ?? '');
      const storedEmail = String(data.email ?? '').trim();
      const publicSubmittedEmail = submittedEmailMap.get(norm)?.email ?? '';
      return {
        id: snap.id,
        exchangeId: String(data.exchangeId ?? activeExchange.id),
        ownerId: String(data.ownerId ?? activeExchange.ownerId),
        name: String(data.name ?? ''),
        normalizedName: norm,
        role: String(data.role ?? ''),
        email: storedEmail || publicSubmittedEmail,
        createdAt: toDateOrNull(data.createdAt),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  let tokenSnap;
  try {
    const tQuery = query(
      collection(db, 'tokens'),
      where('ownerId', '==', activeExchange.ownerId),
      where('exchangeId', '==', activeExchange.id),
      limit(100),
    );
    tokenSnap = await getDocs(tQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tokens');
  }

  const tokens: TokenRecord[] = tokenSnap.docs
    .map((snap) => {
      const data = snap.data();
      return {
        tokenId: snap.id,
        exchangeId: String(data.exchangeId ?? activeExchange.id),
        ownerId: String(data.ownerId ?? activeExchange.ownerId),
        giverId: String(data.giverId ?? ''),
        giverName: String(data.giverName ?? ''),
        giverRole: String(data.giverRole ?? ''),
        recipients: Array.isArray(data.recipients)
          ? data.recipients.map(String)
          : [],
        participantCount: Number(data.participantCount ?? 0),
        revealedAt: toDateOrNull(data.revealedAt),
        emailedAt: toDateOrNull(data.emailedAt),
        createdAt: toDateOrNull(data.createdAt),
      };
    })
    .sort((a, b) => a.giverName.localeCompare(b.giverName));

  return {
    exchange: activeExchange,
    participants,
    tokens,
    wishlists,
  };
}

export async function initializePangeaExchange(user: User): Promise<void> {
  let useDefaultId = false;
  try {
    const existingDefault = await getDoc(
      doc(db, 'exchanges', DEFAULT_EXCHANGE_ID),
    );
    useDefaultId = !existingDefault.exists();
  } catch {
    useDefaultId = false;
  }

  const exchangeId = useDefaultId ? DEFAULT_EXCHANGE_ID : createDocId('pangea');
  const batch = writeBatch(db);

  const exchangeRef = doc(db, 'exchanges', exchangeId);
  batch.set(exchangeRef, {
    title: 'Pangea Bocas Gift Exchange',
    ownerId: user.uid,
    ownerEmail: user.email ?? '',
    status: 'draft',
    participantCount: PANGEA_BOCAS_TEAM.length,
    oddRuleRecipient: ODD_RULE_RECIPIENT_LABEL,
    lastDrawnAt: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const seededParticipants: ParticipantRecord[] = [];

  for (const member of PANGEA_BOCAS_TEAM) {
    const participantId = createDocId('p');
    const norm = normalizeParticipantName(member.name);
    const participantRef = doc(
      db,
      'exchanges',
      exchangeId,
      'participants',
      participantId,
    );
    batch.set(participantRef, {
      exchangeId,
      ownerId: user.uid,
      name: member.name,
      normalizedName: norm,
      role: member.role,
      email: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    seededParticipants.push({
      id: participantId,
      exchangeId,
      ownerId: user.uid,
      name: member.name,
      normalizedName: norm,
      role: member.role,
      email: '',
      createdAt: null,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `exchanges/${exchangeId}`);
  }

  const createdExchange: ExchangeRecord = {
    id: exchangeId,
    title: 'Pangea Bocas Gift Exchange',
    ownerId: user.uid,
    ownerEmail: user.email ?? '',
    status: 'draft',
    participantCount: PANGEA_BOCAS_TEAM.length,
    oddRuleRecipient: ODD_RULE_RECIPIENT_LABEL,
    lastDrawnAt: null,
    createdAt: null,
    updatedAt: null,
  };

  await executeAndSaveDraw(createdExchange, seededParticipants, []);
}

export async function addParticipant(
  exchange: ExchangeRecord,
  existingParticipants: ParticipantRecord[],
  rawName: string,
  rawRole: string,
  rawEmail = '',
): Promise<void> {
  const cleanName = rawName.trim().replace(/\s+/g, ' ');
  const cleanRole = rawRole.trim().replace(/\s+/g, ' ').slice(0, 60);
  const cleanEmail = rawEmail.trim().slice(0, 200);
  const normalized = normalizeParticipantName(cleanName);

  if (!cleanName || cleanName.length > 80) {
    throw new Error('Participant name must be between 1 and 80 characters.');
  }
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  const duplicate = existingParticipants.find(
    (p) => p.normalizedName === normalized,
  );
  if (duplicate) {
    throw new Error(`"${duplicate.name}" is already on the list. Duplicate names are not allowed.`);
  }

  const participantId = createDocId('p');
  const batch = writeBatch(db);

  batch.set(
    doc(db, 'exchanges', exchange.id, 'participants', participantId),
    {
      exchangeId: exchange.id,
      ownerId: exchange.ownerId,
      name: cleanName,
      normalizedName: normalized,
      role: cleanRole || 'Team',
      email: cleanEmail,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
  );

  batch.update(doc(db, 'exchanges', exchange.id), {
    participantCount: existingParticipants.length + 1,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `exchanges/${exchange.id}/participants/${participantId}`,
    );
  }
}

export async function updateParticipantEmail(
  exchange: ExchangeRecord,
  participantId: string,
  rawEmail: string,
): Promise<void> {
  const cleanEmail = rawEmail.trim().slice(0, 200);
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }

  const path = `exchanges/${exchange.id}/participants/${participantId}`;
  try {
    await updateDoc(doc(db, path), {
      email: cleanEmail,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeParticipant(
  exchange: ExchangeRecord,
  existingParticipants: ParticipantRecord[],
  participantId: string,
): Promise<void> {
  const batch = writeBatch(db);

  batch.delete(doc(db, 'exchanges', exchange.id, 'participants', participantId));
  batch.update(doc(db, 'exchanges', exchange.id), {
    participantCount: Math.max(0, existingParticipants.length - 1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `exchanges/${exchange.id}/participants/${participantId}`,
    );
  }
}

async function fetchClaimSlotIdsForExchange(
  exchange: ExchangeRecord,
): Promise<string[]> {
  try {
    const slotsSnap = await getDocs(
      query(
        collection(db, 'claimSlots'),
        where('ownerId', '==', exchange.ownerId),
        where('exchangeId', '==', exchange.id),
        limit(100),
      ),
    );
    return slotsSnap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'claimSlots');
  }
}

export async function restoreDefaultPangeaRoster(
  exchange: ExchangeRecord,
  existingParticipants: ParticipantRecord[],
  existingTokens: TokenRecord[],
): Promise<void> {
  const existingSlotIds = await fetchClaimSlotIdsForExchange(exchange);

  if (existingTokens.length > 0 || existingSlotIds.length > 0) {
    const cleanupBatch = writeBatch(db);
    for (const oldToken of existingTokens) {
      cleanupBatch.delete(doc(db, 'tokens', oldToken.tokenId));
    }
    for (const oldSlotId of existingSlotIds) {
      cleanupBatch.delete(doc(db, 'claimSlots', oldSlotId));
    }
    try {
      await cleanupBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'claimSlots');
    }
  }

  const batch = writeBatch(db);

  for (const oldParticipant of existingParticipants) {
    batch.delete(
      doc(db, 'exchanges', exchange.id, 'participants', oldParticipant.id),
    );
  }

  const restoredParticipants: ParticipantRecord[] = [];

  for (const member of PANGEA_BOCAS_TEAM) {
    const participantId = createDocId('p');
    const norm = normalizeParticipantName(member.name);
    batch.set(
      doc(db, 'exchanges', exchange.id, 'participants', participantId),
      {
        exchangeId: exchange.id,
        ownerId: exchange.ownerId,
        name: member.name,
        normalizedName: norm,
        role: member.role,
        email: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
    );
    restoredParticipants.push({
      id: participantId,
      exchangeId: exchange.id,
      ownerId: exchange.ownerId,
      name: member.name,
      normalizedName: norm,
      role: member.role,
      email: '',
      createdAt: null,
    });
  }

  batch.update(doc(db, 'exchanges', exchange.id), {
    status: 'draft',
    participantCount: PANGEA_BOCAS_TEAM.length,
    lastDrawnAt: null,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `exchanges/${exchange.id}/participants`,
    );
  }

  await executeAndSaveDraw(exchange, restoredParticipants, []);
}

export async function executeAndSaveDraw(
  exchange: ExchangeRecord,
  participants: ParticipantRecord[],
  existingTokens: TokenRecord[],
): Promise<DrawSummary> {
  const summary = generateGiftExchangeDraw(participants);
  const existingSlotIds = await fetchClaimSlotIdsForExchange(exchange);

  if (existingTokens.length > 0 || existingSlotIds.length > 0) {
    const deleteBatch = writeBatch(db);
    for (const oldToken of existingTokens) {
      deleteBatch.delete(doc(db, 'tokens', oldToken.tokenId));
    }
    for (const oldSlotId of existingSlotIds) {
      deleteBatch.delete(doc(db, 'claimSlots', oldSlotId));
    }
    try {
      await deleteBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'tokens');
    }
  }

  const writeDrawBatch = writeBatch(db);

  for (const assignment of summary.assignments) {
    writeDrawBatch.set(doc(db, 'tokens', assignment.tokenId), {
      exchangeId: exchange.id,
      ownerId: exchange.ownerId,
      giverId: assignment.giverId,
      giverName: assignment.giverName,
      giverRole: assignment.giverRole,
      recipients: assignment.recipients,
      participantCount: participants.length,
      revealedAt: null,
      emailedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    writeDrawBatch.set(doc(db, 'claimSlots', toSlotDocId(assignment.giverName)), {
      exchangeId: exchange.id,
      ownerId: exchange.ownerId,
      participantName: assignment.giverName,
      normalizedName: normalizeParticipantName(assignment.giverName),
      tokenId: assignment.tokenId,
      claimedAt: null,
      claimedEmailHash: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  writeDrawBatch.update(doc(db, 'exchanges', exchange.id), {
    status: 'drawn',
    participantCount: participants.length,
    lastDrawnAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await writeDrawBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'tokens');
  }

  return summary;
}

export async function fetchTokenById(
  tokenId: string,
): Promise<TokenRecord | null> {
  const cleanId = tokenId.trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanId)) {
    return null;
  }

  let snap;
  try {
    snap = await getDoc(doc(db, 'tokens', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `tokens/${cleanId}`);
  }

  if (!snap.exists()) {
    return null;
  }

  const data = snap.data();
  return {
    tokenId: snap.id,
    exchangeId: String(data.exchangeId ?? ''),
    ownerId: String(data.ownerId ?? ''),
    giverId: String(data.giverId ?? ''),
    giverName: String(data.giverName ?? ''),
    giverRole: String(data.giverRole ?? ''),
    recipients: Array.isArray(data.recipients)
      ? data.recipients.map(String)
      : [],
    participantCount: Number(data.participantCount ?? 0),
    revealedAt: toDateOrNull(data.revealedAt),
    emailedAt: toDateOrNull(data.emailedAt),
    createdAt: toDateOrNull(data.createdAt),
  };
}

export async function markTokenRevealed(tokenId: string): Promise<void> {
  const cleanId = tokenId.trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanId)) {
    return;
  }

  try {
    await updateDoc(doc(db, 'tokens', cleanId), {
      revealedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tokens/${cleanId}`);
  }
}

export async function markTokenEmailed(tokenId: string): Promise<void> {
  const cleanId = tokenId.trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanId)) {
    return;
  }

  try {
    await updateDoc(doc(db, 'tokens', cleanId), {
      emailedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tokens/${cleanId}`);
  }
}
