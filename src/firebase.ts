import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { createGeneralDefaultConfig } from './factoryPresets';
import { createBlankWorkspaceState } from './seed';
import {
  AppState,
  AuditRecord,
  AuditTrailEntry,
  Batch,
  CcpReading,
  ComplianceRecord,
  FactoryConfig,
  MaterialLot,
  NcrRecord,
  PlanTier,
  Product,
  QualityGateTemplate,
  QualityParameterReading,
  SubscriberRecord,
  Supplier,
  User,
  UserRole,
} from './types';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'maizurah_maizurah_bi24@iluv.ums.edu.my';
const VERCEL_PROD_HOST = 'safelog-nine.vercel.app';
const isVercelProd =
  typeof window !== 'undefined' &&
  window.location.hostname === VERCEL_PROD_HOST;

const app = initializeApp(
  isVercelProd ? { ...firebaseConfig, authDomain: VERCEL_PROD_HOST } : firebaseConfig
);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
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

async function testConnection() {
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
testConnection();

export type WorkspaceRecordKind =
  | 'product'
  | 'supplier'
  | 'materialLot'
  | 'batch'
  | 'ccpReading'
  | 'complianceRecord'
  | 'audit'
  | 'ncr'
  | 'auditTrail'
  | 'qualityReading'
  | 'gateTemplate'
  | 'workspaceUser';

// Tracks document IDs known to exist in the active Firestore workspace so saves use updateDoc vs setDoc cleanly
const existingWorkspaceRecordIds = new Set<string>();

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  return cleaned || `REC-${Date.now()}`;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export function isVerifiedAdminUser(fbUser: FirebaseUser | null): boolean {
  return (
    Boolean(fbUser?.emailVerified) &&
    (fbUser?.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
}

export async function signInWithGooglePopup(): Promise<FirebaseUser> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export function canUseRedirectFallback(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return (
    window.self === window.top &&
    (host === VERCEL_PROD_HOST || host.endsWith('.vercel.app'))
  );
}

export function isPopupBlockedError(error: unknown): boolean {
  return (
    error !== null &&
    typeof error === 'object' &&
    'code' in error &&
    String((error as { code: unknown }).code) === 'auth/popup-blocked'
  );
}

export async function signInWithGoogleRedirect(): Promise<void> {
  await signInWithRedirect(auth, googleProvider);
}

export async function consumeGoogleRedirectResult(): Promise<FirebaseUser | null> {
  const result = await getRedirectResult(auth);
  return result?.user || null;
}

export type GoogleSignInErrorKey =
  | 'googlePopupBlocked'
  | 'googlePopupClosed'
  | 'googleUnauthorizedDomain'
  | 'googleNetworkError'
  | 'googleActivationFailed';

export function getGoogleSignInErrorKey(error: unknown): GoogleSignInErrorKey {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/popup-blocked':
      return 'googlePopupBlocked';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return 'googlePopupClosed';
    case 'auth/unauthorized-domain':
      return 'googleUnauthorizedDomain';
    case 'auth/network-request-failed':
      return 'googleNetworkError';
    default:
      return 'googleActivationFailed';
  }
}

export async function signOutFirebase(): Promise<void> {
  existingWorkspaceRecordIds.clear();
  await signOut(auth);
}

export async function getSubscriberProfile(
  uid: string
): Promise<SubscriberRecord | null> {
  const path = `subscribers/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'subscribers', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid || uid),
      name: String(data.name || ''),
      email: String(data.email || ''),
      factoryName: String(data.factoryName || ''),
      phone: String(data.phone || ''),
      role: data.role as UserRole,
      selectedPlan: data.selectedPlan as PlanTier,
      trialStartedAt: String(data.trialStartedAt || ''),
      trialEndsAt: String(data.trialEndsAt || ''),
      workspaceId: String(data.workspaceId || uid),
      certifications: Array.isArray(data.certifications)
        ? data.certifications.map((c) => String(c))
        : [],
      referralSource: String(data.referralSource || ''),
      quoteNotes: String(data.quoteNotes || ''),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createTrialSubscriberAndWorkspace(params: {
  fbUser: FirebaseUser;
  name: string;
  factoryName: string;
  contactEmail?: string;
  phone?: string;
  role: UserRole;
  selectedPlan: PlanTier;
  certifications?: string[];
  referralSource?: string;
  quoteNotes?: string;
}): Promise<{ subscriber: SubscriberRecord; ownerUser: User }> {
  const uid = sanitizeId(params.fbUser.uid);
  const start = new Date();
  const end = new Date(start.getTime() + 14 * 24 * 60 * 60 * 1000);
  const trialStartedAt = start.toISOString().slice(0, 10);
  const trialEndsAt = end.toISOString().slice(0, 10);

  const sanitizedCerts = (params.certifications || [])
    .map((c) => c.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 15);
  const sanitizedReferral = (params.referralSource || '').trim().slice(0, 60);
  const sanitizedQuoteNotes = (params.quoteNotes || '').trim().slice(0, 500);

  const subscriber: SubscriberRecord = {
    uid,
    name: params.name.trim().slice(0, 120) || params.fbUser.displayName || 'Factory Admin',
    email: (params.contactEmail?.trim() || params.fbUser.email || '').slice(0, 160),
    factoryName: params.factoryName.trim().slice(0, 160),
    phone: (params.phone || '').trim().slice(0, 40),
    role: params.role,
    selectedPlan: params.selectedPlan,
    trialStartedAt,
    trialEndsAt,
    workspaceId: uid,
    certifications: sanitizedCerts,
    referralSource: sanitizedReferral,
    quoteNotes: sanitizedQuoteNotes,
  };

  const batch = writeBatch(db);
  const wsRef = doc(db, 'workspaces', uid);
  const subRef = doc(db, 'subscribers', uid);

  batch.set(wsRef, {
    ownerId: uid,
    factoryName: subscriber.factoryName,
    selectedPlan: subscriber.selectedPlan,
    offlineMode: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(subRef, {
    ...subscriber,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `subscribers/${uid}`);
  }

  const ownerUser: User = {
    id: uid,
    uid,
    workspaceId: uid,
    workspaceMode: 'cloud',
    name: subscriber.name,
    email: subscriber.email,
    password: '',
    role: subscriber.role,
    status: 'Active',
    failedAttempts: 0,
    factoryName: subscriber.factoryName,
    phone: subscriber.phone || undefined,
    selectedPlan: subscriber.selectedPlan,
    trialStartedAt,
    trialEndsAt,
    commitmentConfirmed: true,
    certifications: sanitizedCerts,
    referralSource: sanitizedReferral || undefined,
    quoteNotes: sanitizedQuoteNotes || undefined,
  };

  return { subscriber, ownerUser };
}

export async function loadWorkspaceFromFirestore(
  workspaceId: string,
  ownerUser: User
): Promise<AppState> {
  const wsPath = `workspaces/${workspaceId}`;
  const recordsPath = `workspaces/${workspaceId}/records`;
  existingWorkspaceRecordIds.clear();

  let offlineMode = false;
  try {
    const wsSnap = await getDoc(doc(db, 'workspaces', workspaceId));
    if (wsSnap.exists()) {
      offlineMode = Boolean(wsSnap.data().offlineMode);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, wsPath);
  }

  const base = createBlankWorkspaceState(ownerUser);
  base.offlineMode = offlineMode;

  try {
    const q = query(
      collection(db, 'workspaces', workspaceId, 'records'),
      where('ownerId', '==', workspaceId),
      limit(250)
    );
    const snap = await getDocs(q);

    const extraUsers: User[] = [];
    const customGateTemplates = new Map<string, QualityGateTemplate>();

    snap.docs.forEach((docSnap) => {
      const docData = docSnap.data();
      const id = String(docData.id || docSnap.id);
      const kind = docData.kind as WorkspaceRecordKind;
      const payload = docData.payload as Record<string, unknown>;
      existingWorkspaceRecordIds.add(id);

      switch (kind) {
        case 'product':
          base.products.push(payload as unknown as Product);
          break;
        case 'supplier':
          base.suppliers.push(payload as unknown as Supplier);
          break;
        case 'materialLot':
          base.materialLots.push(payload as unknown as MaterialLot);
          break;
        case 'batch':
          base.batches.push(payload as unknown as Batch);
          break;
        case 'ccpReading':
          base.ccpReadings.push(payload as unknown as CcpReading);
          break;
        case 'complianceRecord':
          base.complianceRecords.push(payload as unknown as ComplianceRecord);
          break;
        case 'audit':
          base.audits.push(payload as unknown as AuditRecord);
          break;
        case 'ncr':
          base.ncrs.push(payload as unknown as NcrRecord);
          break;
        case 'auditTrail':
          base.auditTrail.push(payload as unknown as AuditTrailEntry);
          break;
        case 'qualityReading':
          base.qualityReadings.push(payload as unknown as QualityParameterReading);
          break;
        case 'gateTemplate': {
          if (id === 'FACTORY-CONFIG') {
            const defaults = createGeneralDefaultConfig();
            const incoming = payload as Partial<FactoryConfig>;
            base.factoryConfig = {
              ...defaults,
              ...incoming,
              checklists: {
                ...defaults.checklists,
                ...(incoming.checklists || {}),
              },
              supplierVerification: {
                ...defaults.supplierVerification,
                ...(incoming.supplierVerification || {}),
              },
            };
          } else {
            const tpl = payload as unknown as QualityGateTemplate;
            if (tpl?.productType) {
              customGateTemplates.set(tpl.productType, tpl);
            }
          }
          break;
        }
        case 'workspaceUser': {
          const usr = payload as unknown as User;
          if (usr.id !== ownerUser.id) {
            extraUsers.push(usr);
          }
          break;
        }
      }
    });

    // Sort newest-first consistently
    base.ccpReadings.sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
    base.complianceRecords.sort((a, b) =>
      b.submittedAt.localeCompare(a.submittedAt)
    );
    base.materialLots.sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
    base.batches.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    base.auditTrail.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    base.users = [ownerUser, ...extraUsers];

    if (customGateTemplates.size > 0) {
      const mergedTemplates = base.gateTemplates.map(
        (tpl) => customGateTemplates.get(tpl.productType) || tpl
      );
      customGateTemplates.forEach((tpl, pt) => {
        if (!mergedTemplates.some((existing) => existing.productType === pt)) {
          mergedTemplates.push(tpl);
        }
      });
      base.gateTemplates = mergedTemplates;
    }

    return base;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, recordsPath);
  }
}

export async function saveWorkspaceRecord(params: {
  workspaceId: string;
  ownerId: string;
  kind: WorkspaceRecordKind;
  recordId: string;
  status?: string;
  payload: object;
}): Promise<void> {
  const safeId = sanitizeId(params.recordId);
  const path = `workspaces/${params.workspaceId}/records/${safeId}`;
  const docRef = doc(db, 'workspaces', params.workspaceId, 'records', safeId);
  const cleanPayload = stripUndefined(
    params.payload as Record<string, unknown>
  );
  const safeStatus = String(params.status || '').slice(0, 40);

  try {
    if (
      params.kind !== 'auditTrail' &&
      existingWorkspaceRecordIds.has(safeId)
    ) {
      await updateDoc(docRef, {
        status: safeStatus,
        payload: cleanPayload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        id: safeId,
        workspaceId: params.workspaceId,
        ownerId: params.ownerId,
        kind: params.kind,
        status: safeStatus,
        payload: cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      existingWorkspaceRecordIds.add(safeId);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateWorkspaceOfflineFlag(
  workspaceId: string,
  offlineMode: boolean
): Promise<void> {
  const path = `workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      offlineMode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadAllSubscribersForAdmin(): Promise<SubscriberRecord[]> {
  const path = 'subscribers';
  try {
    const q = query(
      collection(db, 'subscribers'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        name: String(data.name || ''),
        email: String(data.email || ''),
        factoryName: String(data.factoryName || ''),
        phone: String(data.phone || ''),
        role: data.role as UserRole,
        selectedPlan: data.selectedPlan as PlanTier,
        trialStartedAt: String(data.trialStartedAt || ''),
        trialEndsAt: String(data.trialEndsAt || ''),
        workspaceId: String(data.workspaceId || d.id),
        certifications: Array.isArray(data.certifications)
          ? data.certifications.map((c) => String(c))
          : [],
        referralSource: String(data.referralSource || ''),
        quoteNotes: String(data.quoteNotes || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
