import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  DEAL_CONSTRAINTS,
  DEFAULT_STOREFRONT_SETTINGS,
  generateDealId,
  normalizeCategory,
  normalizeStatus,
  normalizeStore,
  sanitizeHttpUrl,
  SETTINGS_CONSTRAINTS,
  validateDealForm,
  validateStorefrontSettings,
  type Deal,
  type DealFormValues,
  type DealStatus,
  type StorefrontSettings,
  type StorefrontSettingsInput,
} from './types';

const DEALS_COLLECTION = 'deals';
const SETTINGS_COLLECTION = 'settings';
const STOREFRONT_SETTINGS_ID = 'storefront';
const ADMINS_COLLECTION = 'admins';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  return null;
}

function mapDealDoc(snap: QueryDocumentSnapshot<DocumentData>): Deal {
  const data = snap.data();
  return {
    id: snap.id,
    title: String(data.title ?? ''),
    imageUrl: sanitizeHttpUrl(data.imageUrl),
    link: String(data.link ?? ''),
    store: normalizeStore(data.store),
    category: normalizeCategory(data.category),
    originalPrice: Number(data.originalPrice ?? 0),
    dealPrice: Number(data.dealPrice ?? 0),
    couponCode: String(data.couponCode ?? ''),
    status: normalizeStatus(data.status),
    featured: Boolean(data.featured),
    expiresAt: toDate(data.expiresAt),
    authorId: String(data.authorId ?? ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function sortByNewest(deals: Deal[]): Deal[] {
  return [...deals].sort((a, b) => {
    const tA = a.createdAt ? a.createdAt.getTime() : 0;
    const tB = b.createdAt ? b.createdAt.getTime() : 0;
    return tB - tA;
  });
}

function normalizeDealPayload(values: DealFormValues) {
  return {
    title: values.title.trim().slice(0, DEAL_CONSTRAINTS.TITLE_MAX),
    imageUrl: sanitizeHttpUrl(values.imageUrl),
    link: values.link.trim().slice(0, DEAL_CONSTRAINTS.URL_MAX),
    store: normalizeStore(values.store),
    category: normalizeCategory(values.category),
    originalPrice: Number(values.originalPrice),
    dealPrice: Number(values.dealPrice),
    couponCode: values.couponCode.trim().slice(0, DEAL_CONSTRAINTS.COUPON_MAX),
    status: normalizeStatus(values.status),
    featured: Boolean(values.featured),
    expiresAt:
      values.expiresAt && !Number.isNaN(values.expiresAt.getTime())
        ? Timestamp.fromDate(values.expiresAt)
        : null,
  };
}

export async function checkIsAdmin(
  uid: string,
  email: string | null,
  emailVerified: boolean,
): Promise<boolean> {
  if (!uid || !emailVerified) return false;
  if (email && email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  const path = `${ADMINS_COLLECTION}/${uid}`;
  try {
    const snap = await getDoc(doc(db, ADMINS_COLLECTION, uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribePublishedDeals(
  onData: (deals: Deal[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const path = DEALS_COLLECTION;
  const q = query(
    collection(db, DEALS_COLLECTION),
    where('status', '==', 'published'),
    limit(100),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = sortByNewest(snapshot.docs.map(mapDealDoc));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export function subscribeAllDealsForAdmin(
  onData: (deals: Deal[]) => void,
  onError?: (error: Error) => void,
): () => void {
  const path = DEALS_COLLECTION;
  const q = query(collection(db, DEALS_COLLECTION), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = sortByNewest(snapshot.docs.map(mapDealDoc));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    },
  );
}

export function subscribeStorefrontSettings(
  onData: (settings: StorefrontSettings) => void,
  onError?: (error: Error) => void,
): () => void {
  const path = `${SETTINGS_COLLECTION}/${STOREFRONT_SETTINGS_ID}`;
  const ref = doc(db, SETTINGS_COLLECTION, STOREFRONT_SETTINGS_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData({ ...DEFAULT_STOREFRONT_SETTINGS });
        return;
      }
      const data = snap.data();
      onData({
        headline: String(data.headline || DEFAULT_STOREFRONT_SETTINGS.headline),
        subtitle: String(data.subtitle ?? DEFAULT_STOREFRONT_SETTINGS.subtitle),
        bannerText: String(data.bannerText ?? ''),
        bannerEnabled: Boolean(data.bannerEnabled),
        storefrontLive: data.storefrontLive !== false,
        updatedBy: String(data.updatedBy ?? ''),
        updatedAt: toDate(data.updatedAt),
      });
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    },
  );
}

export async function createDeal(values: DealFormValues, authorId: string): Promise<string> {
  const validationError = validateDealForm(values);
  if (validationError) {
    throw new Error(validationError);
  }
  const id = generateDealId();
  const path = `${DEALS_COLLECTION}/${id}`;
  const payload = normalizeDealPayload(values);
  try {
    await setDoc(doc(db, DEALS_COLLECTION, id), {
      ...payload,
      authorId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDeal(id: string, values: DealFormValues): Promise<void> {
  const validationError = validateDealForm(values);
  if (validationError) {
    throw new Error(validationError);
  }
  const path = `${DEALS_COLLECTION}/${id}`;
  const payload = normalizeDealPayload(values);
  try {
    await updateDoc(doc(db, DEALS_COLLECTION, id), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleDealStatus(id: string, nextStatus: DealStatus): Promise<void> {
  const path = `${DEALS_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, DEALS_COLLECTION, id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleDealFeatured(id: string, featured: boolean): Promise<void> {
  const path = `${DEALS_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, DEALS_COLLECTION, id), {
      featured,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDeal(id: string): Promise<void> {
  const path = `${DEALS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, DEALS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveStorefrontSettings(
  input: StorefrontSettingsInput,
  authorId: string,
): Promise<void> {
  const validationError = validateStorefrontSettings(input);
  if (validationError) {
    throw new Error(validationError);
  }
  const path = `${SETTINGS_COLLECTION}/${STOREFRONT_SETTINGS_ID}`;
  try {
    await setDoc(doc(db, SETTINGS_COLLECTION, STOREFRONT_SETTINGS_ID), {
      headline: input.headline.trim().slice(0, SETTINGS_CONSTRAINTS.HEADLINE_MAX),
      subtitle: input.subtitle.trim().slice(0, SETTINGS_CONSTRAINTS.SUBTITLE_MAX),
      bannerText: input.bannerText.trim().slice(0, SETTINGS_CONSTRAINTS.BANNER_MAX),
      bannerEnabled: Boolean(input.bannerEnabled),
      storefrontLive: Boolean(input.storefrontLive),
      updatedBy: authorId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function importDealsBatch(
  items: DealFormValues[],
  authorId: string,
): Promise<number> {
  const validItems = items
    .filter((item) => !validateDealForm(item))
    .map((item) => normalizeDealPayload(item));

  if (validItems.length === 0) {
    throw new Error('No valid deals found to import.');
  }

  // Cap single import to 50 deals per batch for quota safety
  const capped = validItems.slice(0, 50);
  const path = DEALS_COLLECTION;
  try {
    const batch = writeBatch(db);
    for (const item of capped) {
      const id = generateDealId();
      batch.set(doc(db, DEALS_COLLECTION, id), {
        ...item,
        authorId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return capped.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
