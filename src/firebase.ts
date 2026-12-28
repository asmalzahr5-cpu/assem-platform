import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import {
  disableNetwork,
  doc,
  enableNetwork,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const ACTIVE_SLOT_STORAGE_KEY = 'assem_active_slot_v1';
export const DEFAULT_FIREBASE_SLOT = '[DEFAULT]';

interface SlotBundle {
  app: FirebaseApp;
  db: Firestore;
  auth: Auth;
}

const slotCache = new Map<string, SlotBundle>();

// Proactively clear any legacy Firestore IndexedDB stores from prior sessions
// so stale Watch target metadata can never trigger FIRESTORE INTERNAL ASSERTION (ca9/b815).
// Only targets databases starting with "firestore/" — preserves app media/PDF stores.
function cleanupLegacyFirestoreIndexedDb(): void {
  try {
    if (typeof window === 'undefined' || !('indexedDB' in window)) return;
    const idb = window.indexedDB as IDBFactory & {
      databases?: () => Promise<Array<{ name?: string }>>;
    };
    if (typeof idb.databases === 'function') {
      void idb
        .databases()
        .then((dbs) => {
          dbs.forEach((entry) => {
            if (entry.name && entry.name.startsWith('firestore/')) {
              try {
                idb.deleteDatabase(entry.name);
              } catch {
                // Ignore locked/transient store
              }
            }
          });
        })
        .catch(() => {});
    }
  } catch {
    // Ignore environments without indexedDB.databases()
  }
}

cleanupLegacyFirestoreIndexedDb();

function readInitialSlotId(): string {
  try {
    const saved = localStorage.getItem(ACTIVE_SLOT_STORAGE_KEY);
    if (saved && saved.trim()) return saved;
  } catch {
    // Ignore
  }
  return DEFAULT_FIREBASE_SLOT;
}

function createFirestoreInstance(slotApp: FirebaseApp): Firestore {
  try {
    return initializeFirestore(
      slotApp,
      {
        experimentalAutoDetectLongPolling: true,
        localCache: memoryLocalCache(),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(slotApp, firebaseConfig.firestoreDatabaseId);
  }
}

function getOrInitSlot(slotId: string): SlotBundle {
  const cached = slotCache.get(slotId);
  if (cached) return cached;

  let slotApp: FirebaseApp;
  const existingApps = getApps();
  if (slotId === DEFAULT_FIREBASE_SLOT) {
    slotApp = existingApps.some((a) => a.name === '[DEFAULT]')
      ? getApp()
      : initializeApp(firebaseConfig);
  } else {
    slotApp = existingApps.some((a) => a.name === slotId)
      ? getApp(slotId)
      : initializeApp(firebaseConfig, slotId);
  }

  const slotAuth = getAuth(slotApp);
  slotAuth.languageCode = 'ar';
  const slotDb = createFirestoreInstance(slotApp);

  const bundle = { app: slotApp, db: slotDb, auth: slotAuth };
  slotCache.set(slotId, bundle);
  return bundle;
}

let currentSlotId = readInitialSlotId();
const initialBundle = getOrInitSlot(currentSlotId);

export let app: FirebaseApp = initialBundle.app;
export let db: Firestore = initialBundle.db;
export let auth: Auth = initialBundle.auth;
export const googleProvider = new GoogleAuthProvider();

export function getActiveSlotId(): string {
  return currentSlotId;
}

export function createFreshSlotId(): string {
  return `slot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function switchFirebaseSlot(slotId: string): SlotBundle {
  const targetId = slotId.trim() || DEFAULT_FIREBASE_SLOT;
  const bundle = getOrInitSlot(targetId);
  currentSlotId = targetId;
  app = bundle.app;
  db = bundle.db;
  auth = bundle.auth;
  try {
    localStorage.setItem(ACTIVE_SLOT_STORAGE_KEY, targetId);
  } catch {
    // Ignore
  }
  return bundle;
}

export async function setFirestoreNetworkOnline(online: boolean): Promise<void> {
  try {
    if (online) {
      await enableNetwork(db);
    } else {
      await disableNetwork(db);
    }
  } catch {
    // Ignore transient toggle errors
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let inFlightTest: Promise<void> | null = null;
let lastSuccessfulTestMs = 0;

export async function testConnection(throwOnError = false): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    if (throwOnError) throw new Error('Device is offline');
    return;
  }
  if (!firebaseConfig.projectId || !firebaseConfig.firestoreDatabaseId) {
    if (throwOnError) throw new Error('Invalid Firebase configuration');
    return;
  }
  // /test/connection requires authentication; skip unauthenticated startup probes
  if (!throwOnError && !auth.currentUser) {
    return;
  }
  // Skip redundant probes within 30s of a confirmed healthy connection
  if (!throwOnError && lastSuccessfulTestMs > 0 && Date.now() - lastSuccessfulTestMs < 30_000) {
    return;
  }
  if (inFlightTest) return inFlightTest;

  inFlightTest = (async () => {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      lastSuccessfulTestMs = Date.now();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (
        msg.includes('permission-denied') ||
        msg.includes('Missing or insufficient permissions') ||
        msg.includes('not-found')
      ) {
        // Server responded cleanly (reached backend)
        lastSuccessfulTestMs = Date.now();
        return;
      }
      if (msg.includes('offline') || msg.includes('unavailable')) {
        return;
      }
      if (throwOnError) throw error;
    } finally {
      inFlightTest = null;
    }
  })();

  return inFlightTest;
}

export async function authFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const user = auth.currentUser;
  const headers = new Headers(init.headers);
  if (user) {
    try {
      const token = await user.getIdToken();
      headers.set('Authorization', `Bearer ${token}`);
    } catch {
      // Proceed without Bearer token if getIdToken fails
    }
  }
  return fetch(input, { ...init, headers });
}

