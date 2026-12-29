import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  sendEmailVerification,
  signInWithEmailAndPassword,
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
  UserStatus,
  WorkspaceInvite,
  WorkspaceMember,
} from './types';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'maizurah_maizurah_bi24@iluv.ums.edu.my';
export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'maizurah_maizurah_bi24@iluv.ums.edu.my',
  'hemaxhxx@gmail.com',
  'shikinabdula@gmail.com',
] as const;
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

export const IMMUTABLE_RECORD_KINDS = new Set<WorkspaceRecordKind>([
  'auditTrail',
  'ccpReading',
  'complianceRecord',
  'qualityReading',
]);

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
  const email = (fbUser?.email || '').toLowerCase();
  return (
    Boolean(fbUser?.emailVerified) &&
    BOOTSTRAPPED_ADMIN_EMAILS.some((adminEmail) => adminEmail.toLowerCase() === email)
  );
}

let activeGooglePopupPromise: Promise<FirebaseUser> | null = null;

export async function signInWithGooglePopup(): Promise<FirebaseUser> {
  if (activeGooglePopupPromise) {
    return activeGooglePopupPromise;
  }
  activeGooglePopupPromise = signInWithPopup(auth, googleProvider)
    .then((cred) => cred.user)
    .finally(() => {
      activeGooglePopupPromise = null;
    });
  return activeGooglePopupPromise;
}

export async function signInWithFirebaseEmail(
  email: string,
  password: string
): Promise<{ user: FirebaseUser; needsVerification: boolean }> {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  if (!cred.user.emailVerified) {
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Ignore rate-limit / transient verification email errors
    }
    await signOut(auth);
    return { user: cred.user, needsVerification: true };
  }
  return { user: cred.user, needsVerification: false };
}

export function canUseRedirectFallback(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return (
    window.self === window.top &&
    (host === VERCEL_PROD_HOST || host.endsWith('.vercel.app'))
  );
}

export function getAuthErrorCode(error: unknown): string {
  if (error !== null && typeof error === 'object' && 'code' in error) {
    return String((error as { code: unknown }).code);
  }
  return '';
}

export function isPopupBlockedError(error: unknown): boolean {
  const code = getAuthErrorCode(error);
  return code === 'auth/popup-blocked' || code === 'auth/web-storage-unsupported';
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
  const code = getAuthErrorCode(error);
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

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase().slice(0, 160);
}

function parseWorkspaceInvite(
  id: string,
  data: Record<string, unknown>
): WorkspaceInvite {
  const statusRaw = String(data.status || 'Pending');
  const status: WorkspaceInvite['status'] =
    statusRaw === 'Accepted' || statusRaw === 'Revoked' ? statusRaw : 'Pending';
  return {
    id: String(data.id || id),
    workspaceId: String(data.workspaceId || ''),
    factoryName: String(data.factoryName || ''),
    email: normalizeEmail(String(data.email || '')),
    name: String(data.name || ''),
    role: data.role as UserRole,
    status,
    invitedBy: String(data.invitedBy || ''),
    acceptedBy: String(data.acceptedBy || ''),
  };
}

function parseWorkspaceMember(
  uid: string,
  data: Record<string, unknown>
): WorkspaceMember {
  const statusRaw = String(data.status || 'Active');
  const status: UserStatus =
    statusRaw === 'Inactive' || statusRaw === 'Locked' ? statusRaw : 'Active';
  return {
    uid: String(data.uid || uid),
    workspaceId: String(data.workspaceId || ''),
    email: normalizeEmail(String(data.email || '')),
    name: String(data.name || ''),
    role: data.role as UserRole,
    status,
    inviteId: String(data.inviteId || ''),
  };
}

export async function ensureWorkspaceExists(params: {
  workspaceId: string;
  ownerUid: string;
  factoryName: string;
}): Promise<void> {
  const wsId = sanitizeId(params.workspaceId);
  const ownerUid = sanitizeId(params.ownerUid);
  if (wsId !== ownerUid) return;
  const wsRef = doc(db, 'workspaces', wsId);
  try {
    const snap = await getDoc(wsRef);
    if (!snap.exists()) {
      await setDoc(wsRef, {
        ownerId: ownerUid,
        factoryName: params.factoryName.trim().slice(0, 160) || 'SafeLog Platform HQ',
        selectedPlan: 'Pro RM450',
        offlineMode: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${wsId}`);
  }
}

export async function loadAdminWorkspaceOrBlank(adminUser: User): Promise<AppState> {
  const wsId = sanitizeId(adminUser.workspaceId || adminUser.uid || adminUser.id);
  try {
    const snap = await getDoc(doc(db, 'workspaces', wsId));
    if (snap.exists()) {
      return loadWorkspaceFromFirestore(wsId, adminUser);
    }
  } catch {
    // Fallback to blank Platform HQ state if workspace doc cannot be checked yet
  }
  return createBlankWorkspaceState(adminUser);
}

export async function createWorkspaceInvite(params: {
  workspaceId: string;
  factoryName: string;
  invitedBy: string;
  name: string;
  email: string;
  role: UserRole;
}): Promise<WorkspaceInvite> {
  await ensureWorkspaceExists({
    workspaceId: params.workspaceId,
    ownerUid: params.invitedBy,
    factoryName: params.factoryName,
  });
  const id = sanitizeId(
    `INV-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  );
  const invite: WorkspaceInvite = {
    id,
    workspaceId: sanitizeId(params.workspaceId),
    factoryName: params.factoryName.trim().slice(0, 160) || 'SafeLog Factory',
    email: normalizeEmail(params.email),
    name: params.name.trim().slice(0, 120),
    role: params.role,
    status: 'Pending',
    invitedBy: sanitizeId(params.invitedBy),
    acceptedBy: '',
  };
  const path = `workspaceInvites/${id}`;
  try {
    await setDoc(doc(db, 'workspaceInvites', id), {
      ...invite,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return invite;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWorkspaceInvite(params: {
  inviteId: string;
  role: UserRole;
  name: string;
  status: 'Pending' | 'Revoked';
}): Promise<void> {
  const safeId = sanitizeId(params.inviteId);
  const path = `workspaceInvites/${safeId}`;
  try {
    await updateDoc(doc(db, 'workspaceInvites', safeId), {
      role: params.role,
      name: params.name.trim().slice(0, 120),
      status: params.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function findPendingInviteForEmail(
  email: string
): Promise<WorkspaceInvite | null> {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;
  const path = 'workspaceInvites';
  try {
    const q = query(
      collection(db, 'workspaceInvites'),
      where('email', '==', normalized),
      where('status', '==', 'Pending'),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return parseWorkspaceInvite(d.id, d.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function findAcceptedInvitesForEmail(
  email: string
): Promise<WorkspaceInvite[]> {
  const normalized = normalizeEmail(email);
  if (!normalized) return [];
  const path = 'workspaceInvites';
  try {
    const q = query(
      collection(db, 'workspaceInvites'),
      where('email', '==', normalized),
      where('status', '==', 'Accepted'),
      limit(5)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => parseWorkspaceInvite(d.id, d.data()));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getWorkspaceMemberProfile(
  workspaceId: string,
  memberUid: string
): Promise<WorkspaceMember | null> {
  const wsId = sanitizeId(workspaceId);
  const uid = sanitizeId(memberUid);
  const path = `workspaces/${wsId}/members/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'workspaces', wsId, 'members', uid));
    if (!snap.exists()) return null;
    return parseWorkspaceMember(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function acceptWorkspaceInvite(
  fbUser: FirebaseUser,
  invite: WorkspaceInvite
): Promise<WorkspaceMember> {
  const uid = sanitizeId(fbUser.uid);
  const wsId = sanitizeId(invite.workspaceId);
  const inviteId = sanitizeId(invite.id);
  const email = normalizeEmail(fbUser.email || invite.email);
  const member: WorkspaceMember = {
    uid,
    workspaceId: wsId,
    email,
    name: invite.name.trim().slice(0, 120) || fbUser.displayName || 'Team Member',
    role: invite.role,
    status: 'Active',
    inviteId,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'workspaces', wsId, 'members', uid), {
    ...member,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'workspaceInvites', inviteId), {
    status: 'Accepted',
    acceptedBy: uid,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return member;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${wsId}/members/${uid}`);
  }
}

export async function updateWorkspaceMember(params: {
  workspaceId: string;
  memberUid: string;
  role: UserRole;
  status: UserStatus;
  name: string;
}): Promise<void> {
  const wsId = sanitizeId(params.workspaceId);
  const uid = sanitizeId(params.memberUid);
  const path = `workspaces/${wsId}/members/${uid}`;
  try {
    await updateDoc(doc(db, 'workspaces', wsId, 'members', uid), {
      role: params.role,
      status: params.status,
      name: params.name.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadWorkspaceTeam(
  workspaceId: string,
  ownerUid: string
): Promise<{ members: WorkspaceMember[]; invites: WorkspaceInvite[] }> {
  const wsId = sanitizeId(workspaceId);
  const uid = sanitizeId(ownerUid);
  try {
    const [membersSnap, invitesSnap] = await Promise.all([
      getDocs(query(collection(db, 'workspaces', wsId, 'members'), limit(100))),
      getDocs(
        query(
          collection(db, 'workspaceInvites'),
          where('invitedBy', '==', uid),
          limit(100)
        )
      ),
    ]);
    return {
      members: membersSnap.docs.map((d) => parseWorkspaceMember(d.id, d.data())),
      invites: invitesSnap.docs.map((d) => parseWorkspaceInvite(d.id, d.data())),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `workspaces/${wsId}/members`);
  }
}

export async function loadWorkspaceFromFirestore(
  workspaceId: string,
  ownerUser: User
): Promise<AppState> {
  const wsPath = `workspaces/${workspaceId}`;
  const recordsPath = `workspaces/${workspaceId}/records`;
  existingWorkspaceRecordIds.clear();

  let offlineMode = false;
  let workspaceFactoryName = ownerUser.factoryName || '';
  try {
    const wsSnap = await getDoc(doc(db, 'workspaces', workspaceId));
    if (wsSnap.exists()) {
      const wsData = wsSnap.data();
      offlineMode = Boolean(wsData.offlineMode);
      if (wsData.factoryName && !workspaceFactoryName) {
        workspaceFactoryName = String(wsData.factoryName);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, wsPath);
  }

  const normalizedOwnerUser: User = {
    ...ownerUser,
    factoryName: workspaceFactoryName || ownerUser.factoryName,
    isWorkspaceOwner:
      ownerUser.isWorkspaceOwner ?? ownerUser.uid === workspaceId,
  };

  const base = createBlankWorkspaceState(normalizedOwnerUser);
  base.offlineMode = offlineMode;

  try {
    const q = query(
      collection(db, 'workspaces', workspaceId, 'records'),
      where('workspaceId', '==', workspaceId),
      limit(250)
    );
    const snap = await getDocs(q);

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
          // Legacy local user records are superseded by server-verified /members and /workspaceInvites.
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

    if (normalizedOwnerUser.isWorkspaceOwner && normalizedOwnerUser.uid) {
      const { members, invites } = await loadWorkspaceTeam(
        workspaceId,
        normalizedOwnerUser.uid
      );
      const memberUsers: User[] = members
        .filter((m) => m.uid !== normalizedOwnerUser.id)
        .map((m) => ({
          id: m.uid,
          uid: m.uid,
          workspaceId: m.workspaceId,
          workspaceMode: 'cloud',
          name: m.name,
          email: m.email,
          password: '',
          role: m.role,
          status: m.status,
          failedAttempts: 0,
          factoryName: workspaceFactoryName || undefined,
          inviteId: m.inviteId,
          isPendingInvite: false,
          isWorkspaceOwner: false,
        }));
      const pendingInviteUsers: User[] = invites
        .filter((inv) => inv.status !== 'Accepted')
        .map((inv) => ({
          id: inv.id,
          workspaceId: inv.workspaceId,
          workspaceMode: 'cloud',
          name: inv.name,
          email: inv.email,
          password: '',
          role: inv.role,
          status: inv.status === 'Revoked' ? 'Inactive' : 'Active',
          failedAttempts: 0,
          factoryName: inv.factoryName,
          inviteId: inv.id,
          isPendingInvite: true,
          isWorkspaceOwner: false,
        }));
      base.users = [normalizedOwnerUser, ...memberUsers, ...pendingInviteUsers];
    } else {
      base.users = [normalizedOwnerUser];
    }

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
      !IMMUTABLE_RECORD_KINDS.has(params.kind) &&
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
