import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDocFromServer,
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
  try {
    return initializeFirestore(
      slotApp,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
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

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
