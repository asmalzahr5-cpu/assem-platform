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
  persistentLocalCache,
  persistentMultipleTabManager,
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

function readInitialSlotId(): string {
  try {
    const saved = localStorage.getItem(ACTIVE_SLOT_STORAGE_KEY);
    if (saved && saved.trim()) return saved;
  } catch {
    // Ignore
  }
  return DEFAULT_FIREBASE_SLOT;
}

function createPersistentDb(slotApp: FirebaseApp): Firestore {
  let instance: Firestore;
  try {
    instance = initializeFirestore(
      slotApp,
      {
        experimentalForceLongPolling: true,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    try {
      instance = initializeFirestore(
        slotApp,
        {
          experimentalForceLongPolling: true,
          localCache: memoryLocalCache(),
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      instance = getFirestore(slotApp, firebaseConfig.firestoreDatabaseId);
    }
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    void disableNetwork(instance).catch(() => {});
  }
  return instance;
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
  const slotDb = createPersistentDb(slotApp);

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

export async function testConnection(throwOnError = false): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    if (throwOnError) throw new Error('Device is offline');
    return;
  }
  if (!firebaseConfig.projectId || !firebaseConfig.firestoreDatabaseId) {
    console.error('Please check your Firebase configuration.');
    if (throwOnError) throw new Error('Invalid Firebase configuration');
    return;
  }
  if (inFlightTest) return inFlightTest;

  inFlightTest = (async () => {
    try {
      await enableNetwork(db).catch(() => {});
      await getDocFromServer(doc(db, 'test', 'connection'));
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
        // Server responded cleanly (connection is healthy)
        return;
      }
      if (msg.includes('the client is offline')) {
        // One brief retry in case network transport was still warming up
        await new Promise((r) => setTimeout(r, 1200));
        if (typeof navigator !== 'undefined' && !navigator.onLine) return;
        try {
          await getDocFromServer(doc(db, 'test', 'connection'));
          return;
        } catch (retryErr) {
          const retryMsg =
            retryErr instanceof Error ? retryErr.message : String(retryErr);
          if (
            retryMsg.includes('permission-denied') ||
            retryMsg.includes('Missing or insufficient permissions')
          ) {
            return;
          }
          if (retryMsg.includes('the client is offline')) {
            console.error('Please check your Firebase configuration.');
          }
          if (throwOnError) throw retryErr;
        }
      } else if (throwOnError) {
        throw error;
      }
    } finally {
      inFlightTest = null;
    }
  })();

  return inFlightTest;
}
