import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { AuditTrailPage } from './components/AuditTrailPage';
import { AuditsPage, NcrPage } from './components/AuditsNcrPage';
import { BatchesPage } from './components/BatchesPage';
import { ComplianceTemplatesPage } from './components/ComplianceTemplatesPage';
import { DashboardPage } from './components/DashboardPage';
import { FactoryConfigPage } from './components/FactoryConfigPage';
import { InventoryPage } from './components/InventoryPage';
import { LogCcpPage } from './components/LogCcpPage';
import { LoginPage } from './components/LoginPage';
import { ProcessCapabilityPage } from './components/ProcessCapabilityPage';
import { ProductionPerformancePage } from './components/ProductionPerformancePage';
import { ProductsPage, UsersPage } from './components/ProductsUsersPage';
import { QualityGatesPage } from './components/QualityGatesPage';
import { QualityTrendsPage } from './components/QualityTrendsPage';
import { ReceiveMaterialsPage } from './components/ReceiveMaterialsPage';
import { ReportsPage } from './components/ReportsPage';
import { getWorkspaceLabelKey, Sidebar } from './components/Sidebar';
import { SuppliersPage } from './components/SuppliersPage';
import { ToastContainer } from './components/ToastContainer';
import { TraceabilityPage } from './components/TraceabilityPage';
import {
  acceptWorkspaceInvite,
  auth,
  canUseRedirectFallback,
  consumeGoogleRedirectResult,
  createTrialSubscriberAndWorkspace,
  createWorkspaceInvite,
  findAcceptedInvitesForEmail,
  findPendingInviteForEmail,
  getAuthErrorCode,
  getGoogleSignInErrorKey,
  getSubscriberProfile,
  getWorkspaceMemberProfile,
  isPopupBlockedError,
  isVerifiedAdminUser,
  loadAdminWorkspaceOrBlank,
  loadAllSubscribersForAdmin,
  loadWorkspaceFromFirestore,
  saveWorkspaceRecord,
  signInWithFirebaseEmail,
  signInWithGooglePopup,
  signInWithGoogleRedirect,
  signOutFirebase,
  updateWorkspaceInvite,
  updateWorkspaceMember,
  updateWorkspaceOfflineFlag,
  WorkspaceRecordKind,
} from './firebase';
import {
  buildDefaultGateTemplate,
  createGeneralDefaultConfig,
} from './factoryPresets';
import { tr } from './i18n';
import { createBlankWorkspaceState, createSeedState } from './seed';
import {
  AppState,
  AuditRecord,
  AuditStatus,
  AuditTrailEntry,
  Batch,
  BatchGateRecord,
  BatchMaterialLink,
  BatchStatus,
  CcpCheckpointKey,
  CcpReading,
  ComplianceRecord,
  ComplianceStandard,
  FactoryConfig,
  GateParameterTemplate,
  GateStageKey,
  InspectionAnswer,
  Language,
  MaterialLot,
  NcrRecord,
  NcrStatus,
  OfflineQueueItem,
  PageKey,
  PlanTier,
  Product,
  ProductType,
  QualityGateTemplate,
  SubscriberRecord,
  Supplier,
  SupplierStatus,
  ThemeMode,
  ToastMessage,
  User,
  UserRole,
  UserStatus,
  WorkspaceMode,
} from './types';
import {
  canAccessPage,
  daysUntil,
  findCcpCheckpointRule,
  generateBatchId,
  generateGenericId,
  generateLogId,
  generateMatId,
  todayIsoDate,
} from './utils/helpers';

const STORAGE_SAMPLE_KEY = 'safelog_sample_state_v2';
const STORAGE_LANG_KEY = 'safelog_lang_v1';
const STORAGE_THEME_KEY = 'safelog_theme_v1';
const STORAGE_REMEMBER_KEY = 'safelog_remember_v1';
const STORAGE_SESSION_KEY = 'safelog_session_v1';

function loadSampleState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_SAMPLE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.batches)) {
        if (!parsed.factoryConfig) {
          parsed.factoryConfig = createSeedState().factoryConfig;
        }
        return parsed;
      }
    }
  } catch {
    // Fallback to seed
  }
  return createSeedState();
}

const STORAGE_PENDING_REDIRECT_KEY = 'safelog_pending_google_redirect_v1';

type MemberAccessResult =
  | { status: 'member'; user: User }
  | { status: 'deactivated'; factoryName: string }
  | { status: 'none' };

async function resolveCloudMemberAccess(
  fbUser: FirebaseUser
): Promise<MemberAccessResult> {
  const email = (fbUser.email || '').trim().toLowerCase();
  if (!email || !fbUser.emailVerified) {
    return { status: 'none' };
  }

  // First check if user already belongs to a workspace via an accepted invite
  const acceptedInvites = await findAcceptedInvitesForEmail(email);
  let deactivatedFactory = '';
  for (const inv of acceptedInvites) {
    const member = await getWorkspaceMemberProfile(inv.workspaceId, fbUser.uid);
    if (!member) continue;
    if (member.status === 'Active') {
      return {
        status: 'member',
        user: {
          id: member.uid,
          uid: member.uid,
          workspaceId: member.workspaceId,
          workspaceMode: 'cloud',
          name: member.name,
          email: member.email,
          password: '',
          role: member.role,
          status: member.status,
          failedAttempts: 0,
          factoryName: inv.factoryName || undefined,
          inviteId: member.inviteId,
          isPendingInvite: false,
          isWorkspaceOwner: false,
        },
      };
    }
    deactivatedFactory = inv.factoryName || 'this factory workspace';
  }

  // Otherwise check for a pending invite and atomically accept it
  const pendingInvite = await findPendingInviteForEmail(email);
  if (pendingInvite) {
    const member = await acceptWorkspaceInvite(fbUser, pendingInvite);
    return {
      status: 'member',
      user: {
        id: member.uid,
        uid: member.uid,
        workspaceId: member.workspaceId,
        workspaceMode: 'cloud',
        name: member.name,
        email: member.email,
        password: '',
        role: member.role,
        status: member.status,
        failedAttempts: 0,
        factoryName: pendingInvite.factoryName || undefined,
        inviteId: member.inviteId,
        isPendingInvite: false,
        isWorkspaceOwner: false,
      },
    };
  }

  if (deactivatedFactory) {
    return { status: 'deactivated', factoryName: deactivatedFactory };
  }
  return { status: 'none' };
}

export default function App() {
  const [sampleState, setSampleState] = useState<AppState>(loadSampleState);
  const [cloudState, setCloudState] = useState<AppState | null>(null);
  const [cloudOwnerId, setCloudOwnerId] = useState<string | null>(null);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('sample');
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [pendingConfirmedCloud, setPendingConfirmedCloud] = useState(false);
  const [redirectOnboarding, setRedirectOnboarding] = useState<{
    email: string;
    name: string;
  } | null>(null);
  const [redirectConfirmedUser, setRedirectConfirmedUser] =
    useState<User | null>(null);
  const [redirectError, setRedirectError] = useState('');
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [subscribers, setSubscribers] = useState<SubscriberRecord[]>([]);
  const [subscribersLoading, setSubscribersLoading] = useState(false);
  const [subscribersError, setSubscribersError] = useState('');

  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem(STORAGE_LANG_KEY);
    return saved === 'ms' || saved === 'zh' ? saved : 'en';
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [rememberedEmail, setRememberedEmail] = useState<string>(
    () => localStorage.getItem(STORAGE_REMEMBER_KEY) || ''
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    localStorage.getItem(STORAGE_SESSION_KEY)
  );
  const [activePage, setActivePage] = useState<PageKey>('dashboard');
  const [reportBatchId, setReportBatchId] = useState<string | undefined>(
    undefined
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [syncedQueueIds, setSyncedQueueIds] = useState<Set<string>>(new Set());

  if (fatalError) {
    throw fatalError;
  }

  const state: AppState =
    workspaceMode === 'cloud' && cloudState ? cloudState : sampleState;

  const setActiveState = useCallback(
    (updater: (prev: AppState) => AppState) => {
      if (workspaceMode === 'cloud') {
        setCloudState((prev) => (prev ? updater(prev) : prev));
      } else {
        setSampleState(updater);
      }
    },
    [workspaceMode]
  );

  // Persist sample workspace only in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAMPLE_KEY, JSON.stringify(sampleState));
    } catch {
      // Ignore storage quota errors
    }
  }, [sampleState]);

  useEffect(() => {
    localStorage.setItem(STORAGE_LANG_KEY, lang);
  }, [lang]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-bs-theme', theme);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Listen to Firebase Auth state for returning cloud subscribers & owner admin
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);

      const savedDemoSession = localStorage.getItem(STORAGE_SESSION_KEY);
      if (fbUser && !savedDemoSession && !pendingConfirmedCloud) {
        try {
          const sub = await getSubscriberProfile(fbUser.uid);
          if (sub) {
            const ownerUser: User = {
              id: sub.uid,
              uid: sub.uid,
              workspaceId: sub.workspaceId,
              workspaceMode: 'cloud',
              name: sub.name,
              email: sub.email,
              password: '',
              role: sub.role,
              status: 'Active',
              failedAttempts: 0,
              factoryName: sub.factoryName,
              phone: sub.phone || undefined,
              selectedPlan: sub.selectedPlan,
              trialStartedAt: sub.trialStartedAt,
              trialEndsAt: sub.trialEndsAt,
              commitmentConfirmed: true,
              certifications: sub.certifications,
              referralSource: sub.referralSource,
              quoteNotes: sub.quoteNotes,
              isWorkspaceOwner: true,
            };
            const loaded = await loadWorkspaceFromFirestore(
              sub.workspaceId,
              ownerUser
            );
            setCloudState(loaded);
            setCloudOwnerId(ownerUser.id);
            setWorkspaceMode('cloud');
            setCurrentUserId(ownerUser.id);
          } else {
            const memberAccess = await resolveCloudMemberAccess(fbUser);
            if (memberAccess.status === 'member') {
              const memberUser = memberAccess.user;
              const loaded = await loadWorkspaceFromFirestore(
                memberUser.workspaceId!,
                memberUser
              );
              setCloudState(loaded);
              setCloudOwnerId(memberUser.id);
              setWorkspaceMode('cloud');
              setCurrentUserId(memberUser.id);
            } else if (memberAccess.status === 'deactivated') {
              await signOutFirebase();
              setRedirectError(
                `Your access to ${memberAccess.factoryName} has been deactivated by the workspace owner.`
              );
            } else if (isVerifiedAdminUser(fbUser)) {
              const adminUser: User = {
                id: fbUser.uid,
                uid: fbUser.uid,
                workspaceId: fbUser.uid,
                workspaceMode: 'cloud',
                name: fbUser.displayName || 'SafeLog Owner Admin',
                email: fbUser.email || '',
                password: '',
                role: 'Admin',
                status: 'Active',
                failedAttempts: 0,
                factoryName: 'SafeLog Platform HQ',
                isWorkspaceOwner: true,
              };
              const loadedAdmin = await loadAdminWorkspaceOrBlank(adminUser);
              setCloudState(loadedAdmin);
              setCloudOwnerId(adminUser.id);
              setWorkspaceMode('cloud');
              setCurrentUserId(adminUser.id);
            }
          }
        } catch (err) {
          setFatalError(
            err instanceof Error ? err : new Error(String(err))
          );
        }
      }
    });
    return unsub;
  }, [pendingConfirmedCloud]);

  // Complete Google Sign-In when returning from a mobile/Vercel redirect fallback
  useEffect(() => {
    let active = true;
    const finishRedirect = async () => {
      const rawPending = sessionStorage.getItem(STORAGE_PENDING_REDIRECT_KEY);
      if (rawPending) {
        sessionStorage.removeItem(STORAGE_PENDING_REDIRECT_KEY);
      }
      try {
        const fbUser = await consumeGoogleRedirectResult();
        if (!active || !fbUser) return;
        setFirebaseUser(fbUser);
        localStorage.removeItem(STORAGE_SESSION_KEY);

        const pending = rawPending ? JSON.parse(rawPending) : null;
        if (pending?.type === 'signup' && pending.payload) {
          setPendingConfirmedCloud(true);
          const existing = await getSubscriberProfile(fbUser.uid);
          if (!existing) {
            const p = pending.payload;
            const { ownerUser } = await createTrialSubscriberAndWorkspace({
              fbUser,
              name: p.name,
              factoryName: p.factoryName,
              contactEmail: p.email,
              phone: p.phone,
              role: p.role,
              selectedPlan: p.selectedPlan,
              certifications: p.certifications,
              referralSource: p.referralSource,
              quoteNotes: p.quoteNotes,
            });
            const certNote =
              p.certifications && p.certifications.length > 0
                ? ` · Certs: ${p.certifications.join(', ')}`
                : '';
            const refNote = p.referralSource ? ` · Source: ${p.referralSource}` : '';
            const signupTrail = makeTrail(
              ownerUser,
              'Pilot Trial Signup',
              'Create',
              ownerUser.id,
              '—',
              `${p.factoryName} · ${p.role} · Plan: ${p.selectedPlan}${certNote}${refNote} · 14d trial (${ownerUser.trialStartedAt} to ${ownerUser.trialEndsAt})`
            );
            await saveWorkspaceRecord({
              workspaceId: ownerUser.workspaceId!,
              ownerId: fbUser.uid,
              kind: 'auditTrail',
              recordId: signupTrail.id,
              status: 'Create',
              payload: signupTrail,
            });
            const blank = createBlankWorkspaceState(ownerUser);
            blank.auditTrail = [signupTrail];
            setCloudState(blank);
            setCloudOwnerId(ownerUser.id);
            setRememberedEmail(ownerUser.email);
            localStorage.setItem(STORAGE_REMEMBER_KEY, ownerUser.email);
            setRedirectConfirmedUser(ownerUser);
            pushToast(tr(lang, 'pilotCreatedToast'));
            return;
          }
        }

        if (pending?.type === 'connectAdmin') {
          if (isVerifiedAdminUser(fbUser)) {
            setActivePage('users');
            pushToast('Owner Admin connected.');
          }
          return;
        }

        const sub = await getSubscriberProfile(fbUser.uid);
        if (!sub) {
          const memberAccess = await resolveCloudMemberAccess(fbUser);
          if (memberAccess.status === 'member') {
            const memberUser = memberAccess.user;
            const loaded = await loadWorkspaceFromFirestore(
              memberUser.workspaceId!,
              memberUser
            );
            setCloudState(loaded);
            setCloudOwnerId(memberUser.id);
            setWorkspaceMode('cloud');
            setCurrentUserId(memberUser.id);
            setActivePage('dashboard');
            pushToast(`Joined ${memberUser.factoryName || 'workspace'} as ${memberUser.role}.`);
          } else if (memberAccess.status === 'deactivated') {
            await signOutFirebase();
            setRedirectError(
              `Your access to ${memberAccess.factoryName} has been deactivated by the workspace owner.`
            );
          } else if (!isVerifiedAdminUser(fbUser)) {
            setRedirectOnboarding({
              email: fbUser.email || '',
              name: fbUser.displayName || '',
            });
          }
        }
      } catch (err) {
        if (!active) return;
        setPendingConfirmedCloud(false);
        setRedirectError(googleSignInErrorMessage(err));
      }
    };
    finishRedirect();
    return () => {
      active = false;
    };
  }, []);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === currentUserId) || null,
    [state.users, currentUserId]
  );

  const isCloudAdmin = Boolean(
    currentUser?.role === 'Admin' && isVerifiedAdminUser(firebaseUser)
  );

  const refreshSubscribers = useCallback(async () => {
    if (!authReady || !isVerifiedAdminUser(auth.currentUser)) return;
    setSubscribersLoading(true);
    setSubscribersError('');
    try {
      const list = await loadAllSubscribersForAdmin();
      setSubscribers(list);
    } catch (err) {
      setSubscribersError(
        err instanceof Error ? err.message : 'Unable to load subscribers.'
      );
    } finally {
      setSubscribersLoading(false);
    }
  }, [authReady]);

  useEffect(() => {
    if (isCloudAdmin && activePage === 'users') {
      refreshSubscribers();
    }
  }, [isCloudAdmin, activePage, refreshSubscribers]);

  const persistCloudRecord = useCallback(
    (
      kind: WorkspaceRecordKind,
      recordId: string,
      payload: object,
      status = ''
    ) => {
      if (
        workspaceMode !== 'cloud' ||
        !currentUser?.workspaceId ||
        !firebaseUser?.uid
      ) {
        return;
      }
      saveWorkspaceRecord({
        workspaceId: currentUser.workspaceId,
        ownerId: firebaseUser.uid,
        kind,
        recordId,
        status,
        payload,
      }).catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED') || msg.includes('Missing or insufficient permissions')) {
          pushToast('Blocked by server security rules: your role cannot modify this record.');
          return;
        }
        setFatalError(err instanceof Error ? err : new Error(String(err)));
      });
    },
    [workspaceMode, currentUser?.workspaceId, firebaseUser?.uid]
  );

  const googleSignInErrorMessage = (err: unknown) => {
    console.error('Google sign-in failed:', err);
    const code = getAuthErrorCode(err);
    const base = tr(lang, getGoogleSignInErrorKey(err)).replace(
      '{host}',
      window.location.hostname
    );
    return code ? `${base} (${code})` : base;
  };

  const pushToast = (text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  };

  const makeTrail = (
    user: User,
    module: string,
    action: AuditTrailEntry['action'],
    recordId: string,
    oldValue: string,
    newValue: string
  ): AuditTrailEntry => ({
    id: generateGenericId('TRL-'),
    timestamp: new Date().toISOString(),
    userName: user.name,
    userRole: user.role,
    module,
    action,
    recordId,
    oldValue,
    newValue,
  });

  // Alert count for Dashboard sidebar badge
  const alertCount = useMemo(() => {
    const today = todayIsoDate();
    const warnDays =
      state.factoryConfig?.supplierVerification?.expiryWarningDays ?? 30;
    const failedCcp = state.ccpReadings.filter((r) => !r.passed).length;
    const openNcrs = state.ncrs.filter((n) => n.status !== 'Resolved').length;
    const missingToday = state.batches.filter(
      (b) =>
        b.status === 'In Progress' &&
        !state.ccpReadings.some(
          (r) =>
            r.batchId === b.id &&
            (r.capturedAt || r.recordedAt).slice(0, 10) === today
        )
    ).length;
    const expiringSuppliers = state.suppliers.filter((s) => {
      const d = daysUntil(s.expiryDate);
      return s.status === 'Expired' || d <= warnDays;
    }).length;
    return failedCcp + openNcrs + missingToday + expiringSuppliers;
  }, [
    state.ccpReadings,
    state.ncrs,
    state.batches,
    state.suppliers,
    state.factoryConfig?.supplierVerification?.expiryWarningDays,
  ]);

  // Sample / Demo Auth handlers
  const handleLoginSuccess = (user: User, remember: boolean) => {
    setWorkspaceMode('sample');
    setSampleState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === user.id ? { ...u, failedAttempts: 0 } : u
      ),
    }));
    setCurrentUserId(user.id);
    localStorage.setItem(STORAGE_SESSION_KEY, user.id);
    if (remember) {
      setRememberedEmail(user.email);
      localStorage.setItem(STORAGE_REMEMBER_KEY, user.email);
    } else {
      setRememberedEmail('');
      localStorage.removeItem(STORAGE_REMEMBER_KEY);
    }
    setActivePage('dashboard');
  };

  const handleFailedAttempt = (email: string): { lockedNow: boolean } => {
    const target = sampleState.users.find(
      (u) =>
        u.email.toLowerCase() === email.toLowerCase() ||
        u.name.toLowerCase() === email.toLowerCase()
    );
    if (!target || target.isDemo) {
      return { lockedNow: false };
    }
    const nextAttempts = target.failedAttempts + 1;
    const lockedNow = nextAttempts >= 5;
    setSampleState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === target.id
          ? {
              ...u,
              failedAttempts: nextAttempts,
              status: lockedNow ? 'Locked' : u.status,
            }
          : u
      ),
    }));
    return { lockedNow };
  };

  // Cloud Google Sign-In handler
  const handleGoogleLogin = async (): Promise<{
    ok: boolean;
    needsOnboarding?: boolean;
    email?: string;
    name?: string;
    error?: string;
  }> => {
    setAuthBusy(true);
    try {
      const fbUser = await signInWithGooglePopup();
      setFirebaseUser(fbUser);
      localStorage.removeItem(STORAGE_SESSION_KEY);

      const sub = await getSubscriberProfile(fbUser.uid);
      if (sub) {
        const ownerUser: User = {
          id: sub.uid,
          uid: sub.uid,
          workspaceId: sub.workspaceId,
          workspaceMode: 'cloud',
          name: sub.name,
          email: sub.email,
          password: '',
          role: sub.role,
          status: 'Active',
          failedAttempts: 0,
          factoryName: sub.factoryName,
          phone: sub.phone || undefined,
          selectedPlan: sub.selectedPlan,
          trialStartedAt: sub.trialStartedAt,
          trialEndsAt: sub.trialEndsAt,
          commitmentConfirmed: true,
          certifications: sub.certifications,
          referralSource: sub.referralSource,
          quoteNotes: sub.quoteNotes,
          isWorkspaceOwner: true,
        };
        const loaded = await loadWorkspaceFromFirestore(
          sub.workspaceId,
          ownerUser
        );
        setCloudState(loaded);
        setCloudOwnerId(ownerUser.id);
        setWorkspaceMode('cloud');
        setCurrentUserId(ownerUser.id);
        setActivePage('dashboard');
        return { ok: true };
      }

      const memberAccess = await resolveCloudMemberAccess(fbUser);
      if (memberAccess.status === 'member') {
        const memberUser = memberAccess.user;
        const loaded = await loadWorkspaceFromFirestore(
          memberUser.workspaceId!,
          memberUser
        );
        setCloudState(loaded);
        setCloudOwnerId(memberUser.id);
        setWorkspaceMode('cloud');
        setCurrentUserId(memberUser.id);
        setActivePage('dashboard');
        pushToast(`Joined ${memberUser.factoryName || 'workspace'} as ${memberUser.role}.`);
        return { ok: true };
      }
      if (memberAccess.status === 'deactivated') {
        await signOutFirebase();
        return {
          ok: false,
          error: `Your access to ${memberAccess.factoryName} has been deactivated by the workspace owner.`,
        };
      }

      if (isVerifiedAdminUser(fbUser)) {
        const adminUser: User = {
          id: fbUser.uid,
          uid: fbUser.uid,
          workspaceId: fbUser.uid,
          workspaceMode: 'cloud',
          name: fbUser.displayName || 'SafeLog Owner Admin',
          email: fbUser.email || '',
          password: '',
          role: 'Admin',
          status: 'Active',
          failedAttempts: 0,
          factoryName: 'SafeLog Platform HQ',
          isWorkspaceOwner: true,
        };
        const loadedAdmin = await loadAdminWorkspaceOrBlank(adminUser);
        setCloudState(loadedAdmin);
        setCloudOwnerId(adminUser.id);
        setWorkspaceMode('cloud');
        setCurrentUserId(adminUser.id);
        setActivePage('users');
        return { ok: true };
      }

      // New Google user -> take them to plan + factory onboarding
      return {
        ok: true,
        needsOnboarding: true,
        email: fbUser.email || '',
        name: fbUser.displayName || '',
      };
    } catch (err) {
      if (isPopupBlockedError(err) && canUseRedirectFallback()) {
        sessionStorage.setItem(
          STORAGE_PENDING_REDIRECT_KEY,
          JSON.stringify({ type: 'login' })
        );
        await signInWithGoogleRedirect();
        return { ok: true };
      }
      return {
        ok: false,
        error: googleSignInErrorMessage(err),
      };
    } finally {
      setAuthBusy(false);
    }
  };

  // Cloud Email/Password Sign-In (requires Email/Password enabled in Firebase Console)
  const handleFirebaseEmailLogin = async (
    email: string,
    password: string
  ): Promise<{
    ok: boolean;
    needsOnboarding?: boolean;
    email?: string;
    name?: string;
    error?: string;
  }> => {
    setAuthBusy(true);
    try {
      const { user: fbUser, needsVerification } = await signInWithFirebaseEmail(
        email.trim(),
        password
      );
      if (needsVerification) {
        return {
          ok: false,
          error:
            'Please verify your email first — we sent a verification link to your inbox. After clicking it, sign in again.',
        };
      }
      setFirebaseUser(fbUser);
      localStorage.removeItem(STORAGE_SESSION_KEY);

      const sub = await getSubscriberProfile(fbUser.uid);
      if (sub) {
        const ownerUser: User = {
          id: sub.uid,
          uid: sub.uid,
          workspaceId: sub.workspaceId,
          workspaceMode: 'cloud',
          name: sub.name,
          email: sub.email,
          password: '',
          role: sub.role,
          status: 'Active',
          failedAttempts: 0,
          factoryName: sub.factoryName,
          phone: sub.phone || undefined,
          selectedPlan: sub.selectedPlan,
          trialStartedAt: sub.trialStartedAt,
          trialEndsAt: sub.trialEndsAt,
          commitmentConfirmed: true,
          certifications: sub.certifications,
          referralSource: sub.referralSource,
          quoteNotes: sub.quoteNotes,
          isWorkspaceOwner: true,
        };
        const loaded = await loadWorkspaceFromFirestore(
          sub.workspaceId,
          ownerUser
        );
        setCloudState(loaded);
        setCloudOwnerId(ownerUser.id);
        setWorkspaceMode('cloud');
        setCurrentUserId(ownerUser.id);
        setActivePage('dashboard');
        return { ok: true };
      }

      const memberAccess = await resolveCloudMemberAccess(fbUser);
      if (memberAccess.status === 'member') {
        const memberUser = memberAccess.user;
        const loaded = await loadWorkspaceFromFirestore(
          memberUser.workspaceId!,
          memberUser
        );
        setCloudState(loaded);
        setCloudOwnerId(memberUser.id);
        setWorkspaceMode('cloud');
        setCurrentUserId(memberUser.id);
        setActivePage('dashboard');
        pushToast(`Joined ${memberUser.factoryName || 'workspace'} as ${memberUser.role}.`);
        return { ok: true };
      }
      if (memberAccess.status === 'deactivated') {
        await signOutFirebase();
        return {
          ok: false,
          error: `Your access to ${memberAccess.factoryName} has been deactivated by the workspace owner.`,
        };
      }

      if (isVerifiedAdminUser(fbUser)) {
        const adminUser: User = {
          id: fbUser.uid,
          uid: fbUser.uid,
          workspaceId: fbUser.uid,
          workspaceMode: 'cloud',
          name: fbUser.displayName || 'SafeLog Platform Admin',
          email: fbUser.email || '',
          password: '',
          role: 'Admin',
          status: 'Active',
          failedAttempts: 0,
          factoryName: 'SafeLog Platform HQ',
          isWorkspaceOwner: true,
        };
        const loadedAdmin = await loadAdminWorkspaceOrBlank(adminUser);
        setCloudState(loadedAdmin);
        setCloudOwnerId(adminUser.id);
        setWorkspaceMode('cloud');
        setCurrentUserId(adminUser.id);
        setActivePage('users');
        return { ok: true };
      }

      return {
        ok: true,
        needsOnboarding: true,
        email: fbUser.email || '',
        name: fbUser.displayName || '',
      };
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/operation-not-allowed') {
        return {
          ok: false,
          error:
            'Email/Password login is not enabled yet in Firebase Console. Enable it under Authentication → Sign-in method, or click Sign in with Google.',
        };
      }
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password'
      ) {
        return { ok: false, error: tr(lang, 'invalidCredentials') };
      }
      if (code === 'auth/too-many-requests') {
        return {
          ok: false,
          error: 'Too many failed attempts. Please wait a moment or use Google Sign-In.',
        };
      }
      return { ok: false, error: googleSignInErrorMessage(err) };
    } finally {
      setAuthBusy(false);
    }
  };

  // Cloud 14-Day Free Trial Creation (Blank Workspace)
  const handleCreateCloudPilot = async (payload: {
    name: string;
    factoryName: string;
    email: string;
    phone?: string;
    role: UserRole;
    selectedPlan: PlanTier;
    certifications?: string[];
    referralSource?: string;
    quoteNotes?: string;
  }): Promise<{ ok: boolean; error?: string; createdUser?: User }> => {
    setAuthBusy(true);
    setPendingConfirmedCloud(true);
    try {
      let fbUser = auth.currentUser;
      if (!fbUser) {
        try {
          fbUser = await signInWithGooglePopup();
        } catch (popupErr) {
          if (isPopupBlockedError(popupErr) && canUseRedirectFallback()) {
            sessionStorage.setItem(
              STORAGE_PENDING_REDIRECT_KEY,
              JSON.stringify({ type: 'signup', payload })
            );
            await signInWithGoogleRedirect();
            return { ok: true };
          }
          throw popupErr;
        }
      }
      setFirebaseUser(fbUser);
      localStorage.removeItem(STORAGE_SESSION_KEY);

      const { ownerUser } = await createTrialSubscriberAndWorkspace({
        fbUser,
        name: payload.name,
        factoryName: payload.factoryName,
        contactEmail: payload.email,
        phone: payload.phone,
        role: payload.role,
        selectedPlan: payload.selectedPlan,
        certifications: payload.certifications,
        referralSource: payload.referralSource,
        quoteNotes: payload.quoteNotes,
      });

      const certNote =
        payload.certifications && payload.certifications.length > 0
          ? ` · Certs: ${payload.certifications.join(', ')}`
          : '';
      const refNote = payload.referralSource
        ? ` · Source: ${payload.referralSource}`
        : '';

      const signupTrail = makeTrail(
        ownerUser,
        'Pilot Trial Signup',
        'Create',
        ownerUser.id,
        '—',
        `${payload.factoryName} · ${payload.role} · Plan: ${payload.selectedPlan}${certNote}${refNote} · 14d trial (${ownerUser.trialStartedAt} to ${ownerUser.trialEndsAt})`
      );

      // Save initial trail into the blank workspace in Firestore
      await saveWorkspaceRecord({
        workspaceId: ownerUser.workspaceId!,
        ownerId: fbUser.uid,
        kind: 'auditTrail',
        recordId: signupTrail.id,
        status: 'Create',
        payload: signupTrail,
      });

      const blank = createBlankWorkspaceState(ownerUser);
      blank.auditTrail = [signupTrail];

      setCloudState(blank);
      setCloudOwnerId(ownerUser.id);
      setRememberedEmail(ownerUser.email);
      localStorage.setItem(STORAGE_REMEMBER_KEY, ownerUser.email);
      pushToast(tr(lang, 'pilotCreatedToast'));
      return { ok: true, createdUser: ownerUser };
    } catch (err) {
      setPendingConfirmedCloud(false);
      return {
        ok: false,
        error: googleSignInErrorMessage(err),
      };
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEnterConfirmedWorkspace = (user: User) => {
    setPendingConfirmedCloud(false);
    setCloudOwnerId(user.id);
    setWorkspaceMode('cloud');
    setCurrentUserId(user.id);
    setActivePage('dashboard');
  };

  const handleSwitchToDemo = () => {
    setPendingConfirmedCloud(false);
    const demoUser =
      sampleState.users.find((u) => u.email === 'qa.demo@safelog.test') ||
      sampleState.users[0];
    if (demoUser) {
      setWorkspaceMode('sample');
      setCurrentUserId(demoUser.id);
      setActivePage('dashboard');
    }
  };

  const handleSwitchToCloud = () => {
    if (cloudState && cloudOwnerId) {
      setWorkspaceMode('cloud');
      setCurrentUserId(cloudOwnerId);
      setActivePage('dashboard');
    }
  };

  const handleGoogleRedirectLogin = async () => {
    setAuthBusy(true);
    try {
      sessionStorage.setItem(
        STORAGE_PENDING_REDIRECT_KEY,
        JSON.stringify({ type: 'login' })
      );
      await signInWithGoogleRedirect();
    } catch (err) {
      setAuthBusy(false);
      setRedirectError(googleSignInErrorMessage(err));
    }
  };

  const handleGoogleRedirectSignup = async (payload: {
    name: string;
    factoryName: string;
    email: string;
    phone?: string;
    role: UserRole;
    selectedPlan: PlanTier;
    certifications?: string[];
    referralSource?: string;
    quoteNotes?: string;
  }) => {
    setAuthBusy(true);
    setPendingConfirmedCloud(true);
    try {
      sessionStorage.setItem(
        STORAGE_PENDING_REDIRECT_KEY,
        JSON.stringify({ type: 'signup', payload })
      );
      await signInWithGoogleRedirect();
    } catch (err) {
      setPendingConfirmedCloud(false);
      setAuthBusy(false);
      setRedirectError(googleSignInErrorMessage(err));
    }
  };

  const handleConnectOwnerGoogle = async () => {
    try {
      const fbUser = await signInWithGooglePopup();
      setFirebaseUser(fbUser);
      if (isVerifiedAdminUser(fbUser)) {
        await refreshSubscribers();
        pushToast('Platform Admin connected.');
      } else {
        pushToast('Signed-in account is not an authorized platform admin email.');
      }
    } catch (err) {
      if (isPopupBlockedError(err) && canUseRedirectFallback()) {
        sessionStorage.setItem(
          STORAGE_PENDING_REDIRECT_KEY,
          JSON.stringify({ type: 'connectAdmin' })
        );
        await signInWithGoogleRedirect();
        return;
      }
      pushToast(googleSignInErrorMessage(err));
    }
  };

  const handleLogout = async () => {
    setCurrentUserId(null);
    setPendingConfirmedCloud(false);
    localStorage.removeItem(STORAGE_SESSION_KEY);
    if (workspaceMode === 'cloud' || auth.currentUser) {
      setCloudState(null);
      setCloudOwnerId(null);
      setWorkspaceMode('sample');
      try {
        await signOutFirebase();
      } catch {
        // Ignore signOut cleanup errors
      }
    }
  };

  // Offline toggle & automatic deduplicated sync
  const handleToggleOfflineMode = (nextOffline: boolean) => {
    if (!currentUser) return;
    if (
      workspaceMode === 'cloud' &&
      currentUser.isWorkspaceOwner &&
      currentUser.workspaceId &&
      currentUser.factoryName !== 'SafeLog Platform HQ'
    ) {
      updateWorkspaceOfflineFlag(currentUser.workspaceId, nextOffline).catch(
        (err) =>
          console.warn('Could not sync offline flag to workspace:', err)
      );
    }
    if (!nextOffline && state.offlineQueue.length > 0) {
      const toSync = state.offlineQueue.filter(
        (item) => !syncedQueueIds.has(item.queueId)
      );
      if (toSync.length > 0) {
        const newIds = new Set(syncedQueueIds);
        toSync.forEach((i) => newIds.add(i.queueId));
        setSyncedQueueIds(newIds);

        const addedCcps: CcpReading[] = [];
        const addedChecklists: ComplianceRecord[] = [];
        const addedTrails: AuditTrailEntry[] = [];

        toSync.forEach((item) => {
          if (item.type === 'ccp') {
            const p = item.payload as Extract<
              OfflineQueueItem['payload'],
              { checkpoint: CcpCheckpointKey }
            >;
            const logId = generateLogId();
            const rec: CcpReading = {
              id: logId,
              batchId: p.batchId,
              checkpoint: p.checkpoint,
              measuredValue: p.measuredValue,
              passed: p.passed,
              recordedBy: p.recordedBy,
              recordedAt: item.capturedAt,
              capturedAt: item.capturedAt,
              syncedFromOffline: true,
            };
            const cpRule = findCcpCheckpointRule(
              p.checkpoint,
              state.factoryConfig
            );
            const trl = makeTrail(
              currentUser,
              'Log CCP Reading',
              'Sync',
              logId,
              'Offline Queue',
              `${cpRule.label}: ${p.measuredValue.toFixed(2)} ${cpRule.unit} (${
                p.passed ? 'Pass' : 'Fail'
              })`
            );
            addedCcps.unshift(rec);
            addedTrails.unshift(trl);
            persistCloudRecord('ccpReading', rec.id, rec, rec.passed ? 'Pass' : 'Fail');
            persistCloudRecord('auditTrail', trl.id, trl, 'Sync');
          } else {
            const p = item.payload as Extract<
              OfflineQueueItem['payload'],
              { standard: ComplianceStandard }
            >;
            const chkId = generateGenericId('CHK-');
            const rec: ComplianceRecord = {
              id: chkId,
              standard: p.standard,
              batchId: p.batchId,
              answers: p.answers,
              notes: p.notes,
              status: p.status,
              passedCount: p.passedCount,
              applicableCount: p.applicableCount,
              submittedBy: p.submittedBy,
              submittedAt: item.capturedAt,
              capturedAt: item.capturedAt,
              syncedFromOffline: true,
            };
            const trl = makeTrail(
              currentUser,
              'Compliance Templates',
              'Sync',
              chkId,
              'Offline Queue',
              `${p.standard}: ${p.status} (${p.passedCount}/${p.applicableCount})`
            );
            addedChecklists.unshift(rec);
            addedTrails.unshift(trl);
            persistCloudRecord('complianceRecord', rec.id, rec, rec.status);
            persistCloudRecord('auditTrail', trl.id, trl, 'Sync');
          }
        });

        setActiveState((prev) => ({
          ...prev,
          offlineMode: false,
          offlineQueue: [],
          ccpReadings: [...addedCcps, ...prev.ccpReadings],
          complianceRecords: [...addedChecklists, ...prev.complianceRecords],
          auditTrail: [...addedTrails, ...prev.auditTrail],
        }));
        pushToast(tr(lang, 'syncedToast'));
        return;
      }
    }
    setActiveState((prev) => ({ ...prev, offlineMode: nextOffline }));
  };

  // Domain mutations
  const handleAddCcpReading = (payload: {
    batchId: string;
    checkpoint: CcpCheckpointKey;
    measuredValue: number;
    passed: boolean;
  }) => {
    if (!currentUser) return;
    const nowIso = new Date().toISOString();

    if (state.offlineMode) {
      const queueItem: OfflineQueueItem = {
        queueId: generateGenericId('Q-'),
        type: 'ccp',
        capturedAt: nowIso,
        payload: {
          ...payload,
          recordedBy: currentUser.name,
        },
      };
      setActiveState((prev) => ({
        ...prev,
        offlineQueue: [...prev.offlineQueue, queueItem],
      }));
      pushToast(tr(lang, 'queuedOfflineToast'));
      return;
    }

    const logId = generateLogId();
    const rec: CcpReading = {
      id: logId,
      batchId: payload.batchId,
      checkpoint: payload.checkpoint,
      measuredValue: payload.measuredValue,
      passed: payload.passed,
      recordedBy: currentUser.name,
      recordedAt: nowIso,
    };
    const cpRule = findCcpCheckpointRule(
      payload.checkpoint,
      state.factoryConfig
    );
    const trl = makeTrail(
      currentUser,
      'Log CCP Reading',
      'Create',
      logId,
      '—',
      `${payload.batchId} · ${cpRule.label}: ${payload.measuredValue.toFixed(
        2
      )} ${cpRule.unit} (${payload.passed ? 'Pass' : 'Fail'})`
    );

    setActiveState((prev) => ({
      ...prev,
      ccpReadings: [rec, ...prev.ccpReadings],
      auditTrail: [trl, ...prev.auditTrail],
    }));
    persistCloudRecord('ccpReading', rec.id, rec, rec.passed ? 'Pass' : 'Fail');
    persistCloudRecord('auditTrail', trl.id, trl, 'Create');
    pushToast(tr(lang, 'ccpSavedToast'));
  };

  const handleSubmitChecklist = (payload: {
    standard: ComplianceStandard;
    batchId?: string;
    answers: InspectionAnswer[];
    notes: string;
    status: 'Compliant' | 'Non-Compliant';
    passedCount: number;
    applicableCount: number;
  }) => {
    if (!currentUser) return;
    const nowIso = new Date().toISOString();

    if (state.offlineMode) {
      const queueItem: OfflineQueueItem = {
        queueId: generateGenericId('Q-'),
        type: 'compliance',
        capturedAt: nowIso,
        payload: {
          ...payload,
          submittedBy: currentUser.name,
        },
      };
      setActiveState((prev) => ({
        ...prev,
        offlineQueue: [...prev.offlineQueue, queueItem],
      }));
      pushToast(tr(lang, 'queuedOfflineToast'));
      return;
    }

    const chkId = generateGenericId('CHK-');
    const rec: ComplianceRecord = {
      id: chkId,
      ...payload,
      submittedBy: currentUser.name,
      submittedAt: nowIso,
    };
    const trl = makeTrail(
      currentUser,
      'Compliance Templates',
      'Create',
      chkId,
      '—',
      `${payload.standard}: ${payload.status} (${payload.passedCount}/${payload.applicableCount})`
    );

    setActiveState((prev) => ({
      ...prev,
      complianceRecords: [rec, ...prev.complianceRecords],
      auditTrail: [trl, ...prev.auditTrail],
    }));
    persistCloudRecord('complianceRecord', rec.id, rec, rec.status);
    persistCloudRecord('auditTrail', trl.id, trl, 'Create');
    pushToast(tr(lang, 'complianceSavedToast'));
  };

  const handleAddMaterialLot = (
    lot: Omit<MaterialLot, 'id' | 'usedQty' | 'recordedBy' | 'recordedAt'>
  ) => {
    if (!currentUser) return;
    const matId = generateMatId();
    const newLot: MaterialLot = {
      ...lot,
      id: matId,
      usedQty: 0,
      recordedBy: currentUser.name,
      recordedAt: new Date().toISOString(),
    };
    const trl = makeTrail(
      currentUser,
      'Receive Materials',
      'Create',
      matId,
      '—',
      `${lot.lotNumber} · ${lot.materialName} (${lot.decision})`
    );
    setActiveState((prev) => ({
      ...prev,
      materialLots: [newLot, ...prev.materialLots],
      auditTrail: [trl, ...prev.auditTrail],
    }));
    persistCloudRecord('materialLot', newLot.id, newLot, newLot.decision);
    persistCloudRecord('auditTrail', trl.id, trl, 'Create');
    pushToast(tr(lang, 'materialSavedToast'));
  };

  const handleCreateBatch = (payload: {
    productId: string;
    productionDate: string;
    status: BatchStatus;
    materials: BatchMaterialLink[];
  }) => {
    if (!currentUser) return;
    const batId = generateBatchId();
    const product = state.products.find((p) => p.id === payload.productId);
    const prodType =
      product?.type || state.factoryConfig?.productTypes?.[0] || 'Packaged Food';
    const tpl =
      state.gateTemplates.find((t) => t.productType === prodType) ||
      buildDefaultGateTemplate(prodType);
    const gates: BatchGateRecord[] = (tpl?.stages || []).map((st) => ({
      stageKey: st.stageKey,
      status: 'Pending',
      firstPass: true,
      values: st.parameters.map((p) => ({
        paramId: p.id,
        value: '',
        passed: false,
      })),
    }));

    const newBatch: Batch = {
      id: batId,
      productId: payload.productId,
      productionDate: payload.productionDate,
      status: payload.status,
      materials: payload.materials,
      yieldPercent: 96.0,
      reworkCount: 0,
      gates,
      createdBy: currentUser.name,
      createdAt: new Date().toISOString(),
    };
    const trl = makeTrail(
      currentUser,
      'Batches',
      'Create',
      batId,
      '—',
      `${product?.name || payload.productId} (${payload.status})`
    );

    const updatedLots = state.materialLots.map((lot) => {
      const usedHere = payload.materials
        .filter((m) => m.lotId === lot.id)
        .reduce((s, m) => s + m.quantityUsed, 0);
      if (usedHere > 0) {
        const nextLot = { ...lot, usedQty: lot.usedQty + usedHere };
        persistCloudRecord('materialLot', nextLot.id, nextLot, nextLot.decision);
        return nextLot;
      }
      return lot;
    });

    setActiveState((prev) => ({
      ...prev,
      materialLots: updatedLots,
      batches: [newBatch, ...prev.batches],
      auditTrail: [trl, ...prev.auditTrail],
    }));
    persistCloudRecord('batch', newBatch.id, newBatch, newBatch.status);
    persistCloudRecord('auditTrail', trl.id, trl, 'Create');
    pushToast(`${batId} created.`);
  };

  const handleUpdateBatchStatus = (batchId: string, status: BatchStatus) => {
    if (!currentUser) return;
    const target = state.batches.find((b) => b.id === batchId);
    const old = target?.status || '—';
    const trl = makeTrail(
      currentUser,
      'Batches',
      'Update',
      batchId,
      `Status: ${old}`,
      `Status: ${status}`
    );

    setActiveState((prev) => ({
      ...prev,
      batches: prev.batches.map((b) =>
        b.id === batchId ? { ...b, status } : b
      ),
      auditTrail: [trl, ...prev.auditTrail],
    }));

    if (target) {
      persistCloudRecord('batch', batchId, { ...target, status }, status);
    }
    persistCloudRecord('auditTrail', trl.id, trl, 'Update');
    pushToast(`${batchId} → ${tr(lang, status)}`);
  };

  const handleLinkMaterialToBatch = (
    batchId: string,
    lotId: string,
    qty: number
  ) => {
    if (!currentUser) return;
    const targetBatch = state.batches.find((b) => b.id === batchId);
    const targetLot = state.materialLots.find((l) => l.id === lotId);
    const trl = makeTrail(
      currentUser,
      'Batches',
      'Update',
      batchId,
      'Material links',
      `Linked ${lotId} (${qty})`
    );

    setActiveState((prev) => ({
      ...prev,
      materialLots: prev.materialLots.map((l) =>
        l.id === lotId ? { ...l, usedQty: l.usedQty + qty } : l
      ),
      batches: prev.batches.map((b) =>
        b.id === batchId
          ? { ...b, materials: [...b.materials, { lotId, quantityUsed: qty }] }
          : b
      ),
      auditTrail: [trl, ...prev.auditTrail],
    }));

    if (targetLot) {
      persistCloudRecord(
        'materialLot',
        targetLot.id,
        { ...targetLot, usedQty: targetLot.usedQty + qty },
        targetLot.decision
      );
    }
    if (targetBatch) {
      persistCloudRecord(
        'batch',
        targetBatch.id,
        {
          ...targetBatch,
          materials: [...targetBatch.materials, { lotId, quantityUsed: qty }],
        },
        targetBatch.status
      );
    }
    persistCloudRecord('auditTrail', trl.id, trl, 'Update');
    pushToast(`${lotId} linked to ${batchId}.`);
  };

  const handleAddSupplier = (sup: Omit<Supplier, 'id'>) => {
    if (!currentUser) return;
    const id = generateGenericId('SUP-');
    const rec: Supplier = { id, ...sup };
    const trl = makeTrail(
      currentUser,
      'Suppliers',
      'Create',
      id,
      '—',
      `${sup.company} (${sup.certificateRef})`
    );
    setActiveState((prev) => ({
      ...prev,
      suppliers: [rec, ...prev.suppliers],
      auditTrail: [trl, ...prev.auditTrail],
    }));
    persistCloudRecord('supplier', rec.id, rec, rec.status);
    persistCloudRecord('auditTrail', trl.id, trl, 'Create');
    pushToast(`${sup.company} added.`);
  };

  const handleUpdateSupplierStatus = (id: string, status: SupplierStatus) => {
    if (!currentUser) return;
    const target = state.suppliers.find((s) => s.id === id);
    const old = target?.status || '—';
    const trl = makeTrail(
      currentUser,
      'Suppliers',
      'Update',
      id,
      `Status: ${old}`,
      `Status: ${status}`
    );
    setActiveState((prev) => ({
      ...prev,
      suppliers: prev.suppliers.map((s) =>
        s.id === id ? { ...s, status } : s
      ),
      auditTrail: [trl, ...prev.auditTrail],
    }));
    if (target) {
      persistCloudRecord('supplier', id, { ...target, status }, status);
    }
    persistCloudRecord('auditTrail', trl.id, trl, 'Update');
    pushToast(tr(lang, status));
  };

  const handleAddAudit = (audit: Omit<AuditRecord, 'id'>) => {
    if (!currentUser) return;
    const id = generateGenericId('AUD-');
    const rec: AuditRecord = { id, ...audit };
    const trl = makeTrail(
      currentUser,
      'Audits',
      'Create',
      id,
      '—',
      `${audit.auditType} (${audit.status})`
    );
    setActiveState((prev) => ({
      ...prev,
      audits: [rec, ...prev.audits],
      auditTrail: [trl, ...prev.auditTrail],
    }));
    persistCloudRecord('audit', rec.id, rec, rec.status);
    persistCloudRecord('auditTrail', trl.id, trl, 'Create');
    pushToast(`${id} recorded.`);
  };

  const handleUpdateAuditStatus = (id: string, status: AuditStatus) => {
    if (!currentUser) return;
    const target = state.audits.find((a) => a.id === id);
    const old = target?.status || '—';
    const trl = makeTrail(
      currentUser,
      'Audits',
      'Update',
      id,
      `Status: ${old}`,
      `Status: ${status}`
    );
    setActiveState((prev) => ({
      ...prev,
      audits: prev.audits.map((a) => (a.id === id ? { ...a, status } : a)),
      auditTrail: [trl, ...prev.auditTrail],
    }));
    if (target) {
      persistCloudRecord('audit', id, { ...target, status }, status);
    }
    persistCloudRecord('auditTrail', trl.id, trl, 'Update');
  };

  const handleAddNcr = (
    ncr: Omit<NcrRecord, 'id' | 'createdDate' | 'reportedBy'>
  ) => {
    if (!currentUser) return;
    const id = generateGenericId('NCR-');
    const rec: NcrRecord = {
      id,
      ...ncr,
      createdDate: todayIsoDate(),
      reportedBy: currentUser.name,
    };
    const trl = makeTrail(
      currentUser,
      'NCR',
      'Create',
      id,
      '—',
      `${ncr.title} (${ncr.severity})`
    );
    setActiveState((prev) => ({
      ...prev,
      ncrs: [rec, ...prev.ncrs],
      auditTrail: [trl, ...prev.auditTrail],
    }));
    persistCloudRecord('ncr', rec.id, rec, rec.status);
    persistCloudRecord('auditTrail', trl.id, trl, 'Create');
    pushToast(`${id} created.`);
  };

  const handleUpdateNcrStatus = (
    id: string,
    status: NcrStatus,
    resolutionStatus: string
  ) => {
    if (!currentUser) return;
    const target = state.ncrs.find((n) => n.id === id);
    const old = target?.status || '—';
    const trl = makeTrail(
      currentUser,
      'NCR',
      'Update',
      id,
      `Status: ${old}`,
      `Status: ${status}`
    );
    setActiveState((prev) => ({
      ...prev,
      ncrs: prev.ncrs.map((n) =>
        n.id === id ? { ...n, status, resolutionStatus } : n
      ),
      auditTrail: [trl, ...prev.auditTrail],
    }));
    if (target) {
      persistCloudRecord(
        'ncr',
        id,
        { ...target, status, resolutionStatus },
        status
      );
    }
    persistCloudRecord('auditTrail', trl.id, trl, 'Update');
  };

  const handleAddProduct = (prod: Omit<Product, 'id'>) => {
    if (!currentUser) return;
    const id = generateGenericId('PRD-');
    const rec: Product = { id, ...prod };
    const trl = makeTrail(
      currentUser,
      'Products',
      'Create',
      id,
      '—',
      `${prod.name} (${prod.type})`
    );
    setActiveState((prev) => ({
      ...prev,
      products: [...prev.products, rec],
      auditTrail: [trl, ...prev.auditTrail],
    }));
    persistCloudRecord('product', rec.id, rec, 'Active');
    persistCloudRecord('auditTrail', trl.id, trl, 'Create');
    pushToast(`${prod.name} added.`);
  };

  const handleAddUser = (u: Omit<User, 'id' | 'failedAttempts'>) => {
    if (!currentUser) return;
    if (workspaceMode === 'cloud' && firebaseUser && currentUser.workspaceId) {
      if (!currentUser.isWorkspaceOwner) {
        pushToast('Only the workspace owner can invite new team members.');
        return;
      }
      const normalizedEmail = u.email.trim().toLowerCase();
      createWorkspaceInvite({
        workspaceId: currentUser.workspaceId,
        factoryName: currentUser.factoryName || 'SafeLog Factory',
        invitedBy: firebaseUser.uid,
        name: u.name.trim(),
        email: normalizedEmail,
        role: u.role,
      })
        .then((invite) => {
          const rec: User = {
            id: invite.id,
            workspaceId: invite.workspaceId,
            workspaceMode: 'cloud',
            name: invite.name,
            email: invite.email,
            password: '',
            role: invite.role,
            status: 'Active',
            failedAttempts: 0,
            factoryName: invite.factoryName,
            inviteId: invite.id,
            isPendingInvite: true,
            isWorkspaceOwner: false,
          };
          const trl = makeTrail(
            currentUser,
            'Users',
            'Create',
            invite.id,
            '—',
            `Invited ${invite.email} (${invite.role})`
          );
          setActiveState((prev) => ({
            ...prev,
            users: [...prev.users, rec],
            auditTrail: [trl, ...prev.auditTrail],
          }));
          persistCloudRecord('auditTrail', trl.id, trl, 'Create');
          pushToast(
            `Invite created for ${invite.email} — they can now sign in with Google or verified Email/Password.`
          );
        })
        .catch((err) => {
          console.error('Invite creation failed:', err);
          pushToast('Could not create invite. Check your workspace owner permissions.');
        });
      return;
    }

    const id = generateGenericId('USR-');
    const rec: User = { id, ...u, failedAttempts: 0 };
    const trl = makeTrail(
      currentUser,
      'Users',
      'Create',
      id,
      '—',
      `${u.email} (${u.role})`
    );
    setActiveState((prev) => ({
      ...prev,
      users: [...prev.users, rec],
      auditTrail: [trl, ...prev.auditTrail],
    }));
    pushToast(`${u.name} added.`);
  };

  const handleUpdateUserRole = (id: string, role: UserRole) => {
    if (!currentUser) return;
    const target = state.users.find((u) => u.id === id);
    if (!target) return;

    if (workspaceMode === 'cloud' && firebaseUser && currentUser.workspaceId) {
      if (!currentUser.isWorkspaceOwner || target.isWorkspaceOwner) {
        pushToast('Workspace owner role cannot be modified here.');
        return;
      }
      const old = target.role;
      const updateOp =
        target.isPendingInvite && target.inviteId
          ? updateWorkspaceInvite({
              inviteId: target.inviteId,
              role,
              name: target.name,
              status: target.status === 'Active' ? 'Pending' : 'Revoked',
            })
          : target.uid && target.uid !== target.workspaceId
          ? updateWorkspaceMember({
              workspaceId: currentUser.workspaceId,
              memberUid: target.uid,
              role,
              status: target.status,
              name: target.name,
            })
          : null;

      if (!updateOp) return;
      updateOp
        .then(() => {
          const trl = makeTrail(
            currentUser,
            'Users',
            'Update',
            id,
            `Role: ${old}`,
            `Role: ${role}`
          );
          setActiveState((prev) => ({
            ...prev,
            users: prev.users.map((u) => (u.id === id ? { ...u, role } : u)),
            auditTrail: [trl, ...prev.auditTrail],
          }));
          persistCloudRecord('auditTrail', trl.id, trl, 'Update');
          pushToast(`${target.name}: ${role}`);
        })
        .catch(() => {
          pushToast('Could not update role in Firestore.');
        });
      return;
    }

    const old = target.role;
    const trl = makeTrail(
      currentUser,
      'Users',
      'Update',
      id,
      `Role: ${old}`,
      `Role: ${role}`
    );
    setActiveState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === id ? { ...u, role } : u)),
      auditTrail: [trl, ...prev.auditTrail],
    }));
  };

  const handleUpdateUserStatus = (id: string, status: UserStatus) => {
    if (!currentUser) return;
    const target = state.users.find((u) => u.id === id);
    if (!target) return;

    if (workspaceMode === 'cloud' && firebaseUser && currentUser.workspaceId) {
      if (!currentUser.isWorkspaceOwner || target.isWorkspaceOwner) {
        pushToast('Workspace owner cannot be deactivated.');
        return;
      }
      const old = target.status;
      const updateOp =
        target.isPendingInvite && target.inviteId
          ? updateWorkspaceInvite({
              inviteId: target.inviteId,
              role: target.role,
              name: target.name,
              status: status === 'Active' ? 'Pending' : 'Revoked',
            })
          : target.uid && target.uid !== target.workspaceId
          ? updateWorkspaceMember({
              workspaceId: currentUser.workspaceId,
              memberUid: target.uid,
              role: target.role,
              status,
              name: target.name,
            })
          : null;

      if (!updateOp) return;
      updateOp
        .then(() => {
          const trl = makeTrail(
            currentUser,
            'Users',
            old === 'Locked' && status === 'Active' ? 'Unlock' : 'Update',
            id,
            `Status: ${old}`,
            `Status: ${status}`
          );
          setActiveState((prev) => ({
            ...prev,
            users: prev.users.map((u) =>
              u.id === id
                ? {
                    ...u,
                    status,
                    failedAttempts: status === 'Active' ? 0 : u.failedAttempts,
                  }
                : u
            ),
            auditTrail: [trl, ...prev.auditTrail],
          }));
          persistCloudRecord('auditTrail', trl.id, trl, 'Update');
          pushToast(`${target.name}: ${tr(lang, status)}`);
        })
        .catch(() => {
          pushToast('Could not update member status in Firestore.');
        });
      return;
    }

    const old = target.status;
    const trl = makeTrail(
      currentUser,
      'Users',
      old === 'Locked' && status === 'Active' ? 'Unlock' : 'Update',
      id,
      `Status: ${old}`,
      `Status: ${status}`
    );
    setActiveState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === id
          ? {
              ...u,
              status,
              failedAttempts: status === 'Active' ? 0 : u.failedAttempts,
            }
          : u
      ),
      auditTrail: [trl, ...prev.auditTrail],
    }));
    pushToast(`${target.name}: ${tr(lang, status)}`);
  };

  const handleSaveGateEvaluation = (
    batchId: string,
    stageKey: GateStageKey,
    record: BatchGateRecord
  ) => {
    if (!currentUser) return;
    const target = state.batches.find((b) => b.id === batchId);
    const trl = makeTrail(
      currentUser,
      'Quality Gates',
      'Update',
      batchId,
      `Gate ${stageKey}`,
      `Status: ${record.status}`
    );

    let updatedBatch: Batch | undefined;
    if (target) {
      updatedBatch = {
        ...target,
        reworkCount:
          record.status === 'Deviation'
            ? target.reworkCount + 1
            : target.reworkCount,
        gates: target.gates.map((g) =>
          g.stageKey === stageKey ? record : g
        ),
      };
    }

    setActiveState((prev) => ({
      ...prev,
      batches: prev.batches.map((b) =>
        b.id === batchId && updatedBatch ? updatedBatch : b
      ),
      auditTrail: [trl, ...prev.auditTrail],
    }));
    if (updatedBatch) {
      persistCloudRecord('batch', batchId, updatedBatch, updatedBatch.status);
    }
    persistCloudRecord('auditTrail', trl.id, trl, 'Update');
    pushToast(
      `${batchId} · ${tr(lang, `stage_${stageKey}`)}: ${tr(lang, record.status)}`
    );
  };

  const handleAddGateParam = (
    productType: ProductType,
    stageKey: GateStageKey,
    param: GateParameterTemplate
  ) => {
    if (!currentUser) return;
    const baseTpl =
      state.gateTemplates.find((tpl) => tpl.productType === productType) ||
      buildDefaultGateTemplate(productType);
    const updatedTpl: QualityGateTemplate = {
      ...baseTpl,
      stages: baseTpl.stages.map((st) =>
        st.stageKey === stageKey
          ? { ...st, parameters: [...st.parameters, param] }
          : st
      ),
    };

    const trl = makeTrail(
      currentUser,
      'Quality Gates',
      'Update',
      productType,
      stageKey,
      `Added param: ${param.name}`
    );

    setActiveState((prev) => {
      const exists = prev.gateTemplates.some(
        (tpl) => tpl.productType === productType
      );
      return {
        ...prev,
        gateTemplates: exists
          ? prev.gateTemplates.map((tpl) =>
              tpl.productType === productType ? updatedTpl : tpl
            )
          : [...prev.gateTemplates, updatedTpl],
        auditTrail: [trl, ...prev.auditTrail],
      };
    });
    persistCloudRecord(
      'gateTemplate',
      `TPL-${productType}`,
      updatedTpl,
      'Active'
    );
    persistCloudRecord('auditTrail', trl.id, trl, 'Update');
    pushToast(`${param.name} added to ${productType}.`);
  };

  const handleSaveFactoryConfig = (nextConfig: FactoryConfig) => {
    if (!currentUser) return;
    const newlyAddedTemplates: QualityGateTemplate[] = [];
    const existingTypes = new Set(
      state.gateTemplates.map((t) => t.productType)
    );
    nextConfig.productTypes.forEach((pt) => {
      const trimmed = pt.trim();
      if (trimmed && !existingTypes.has(trimmed)) {
        const newTpl = buildDefaultGateTemplate(trimmed);
        newlyAddedTemplates.push(newTpl);
        existingTypes.add(trimmed);
        persistCloudRecord('gateTemplate', `TPL-${trimmed}`, newTpl, 'Active');
      }
    });

    const trl = makeTrail(
      currentUser,
      'Factory Configuration',
      'Update',
      'FACTORY-CONFIG',
      state.factoryConfig?.manufacturingCategory || '—',
      `${nextConfig.manufacturingCategory} (${nextConfig.inventoryMethod}, ${nextConfig.ccpCheckpoints.length} CCPs)`
    );

    setActiveState((prev) => ({
      ...prev,
      factoryConfig: nextConfig,
      gateTemplates:
        newlyAddedTemplates.length > 0
          ? [...prev.gateTemplates, ...newlyAddedTemplates]
          : prev.gateTemplates,
      auditTrail: [trl, ...prev.auditTrail],
    }));

    persistCloudRecord('gateTemplate', 'FACTORY-CONFIG', nextConfig, 'Active');
    persistCloudRecord('auditTrail', trl.id, trl, 'Update');
    pushToast(tr(lang, 'configSavedToast'));
  };

  const handleUpdateReorderLevel = (lotId: string, level: number) => {
    if (!currentUser) return;
    const target = state.materialLots.find((l) => l.id === lotId);
    const old = target?.reorderLevel ?? 0;
    const trl = makeTrail(
      currentUser,
      'Inventory',
      'Update',
      lotId,
      `Reorder: ${old}`,
      `Reorder: ${level}`
    );
    setActiveState((prev) => ({
      ...prev,
      materialLots: prev.materialLots.map((l) =>
        l.id === lotId ? { ...l, reorderLevel: level } : l
      ),
      auditTrail: [trl, ...prev.auditTrail],
    }));
    if (target) {
      persistCloudRecord(
        'materialLot',
        lotId,
        { ...target, reorderLevel: level },
        target.decision
      );
    }
    persistCloudRecord('auditTrail', trl.id, trl, 'Update');
  };

  const handleOpenReport = (batchId: string) => {
    setReportBatchId(batchId);
    setActivePage('reports');
  };

  if (!currentUser) {
    return (
      <>
        <LoginPage
          lang={lang}
          onChangeLang={setLang}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          users={sampleState.users}
          onLoginSuccess={handleLoginSuccess}
          onFailedAttempt={handleFailedAttempt}
          onGoogleLogin={handleGoogleLogin}
          onGoogleRedirectLogin={handleGoogleRedirectLogin}
          onGoogleRedirectSignup={handleGoogleRedirectSignup}
          canUseRedirect={canUseRedirectFallback()}
          onFirebaseEmailLogin={handleFirebaseEmailLogin}
          onCreateCloudPilot={handleCreateCloudPilot}
          onEnterConfirmedWorkspace={handleEnterConfirmedWorkspace}
          onExploreDemoFromConfirm={(_user) => handleSwitchToDemo()}
          rememberedEmail={rememberedEmail}
          authBusy={authBusy}
          redirectOnboarding={redirectOnboarding}
          redirectConfirmedUser={redirectConfirmedUser}
          redirectError={redirectError}
        />
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) =>
            setToasts((prev) => prev.filter((t) => t.id !== id))
          }
        />
      </>
    );
  }

  const safePage: PageKey = canAccessPage(currentUser.role, activePage)
    ? activePage
    : 'dashboard';

  const pageLabelKeyMap: Record<PageKey, string> = {
    dashboard: 'navDashboard',
    'log-ccp': 'navLogCcp',
    'receive-materials': 'navReceiveMaterials',
    batches: 'navBatches',
    suppliers: 'navSuppliers',
    'compliance-templates': 'navComplianceTemplates',
    traceability: 'navTraceability',
    audits: 'navAudits',
    ncr: 'navNcr',
    reports: 'navReports',
    'audit-trail': 'navAuditTrail',
    'quality-trends': 'navQualityTrends',
    'quality-gates': 'navQualityGates',
    'process-capability': 'navProcessCapability',
    'production-performance': 'navProductionPerformance',
    inventory: 'navInventory',
    products: 'navProducts',
    'factory-config': 'navFactoryConfig',
    users: 'navUsers',
  };

  return (
    <div>
      <Sidebar
        lang={lang}
        onChangeLang={setLang}
        user={currentUser}
        activePage={safePage}
        onNavigate={(p) => {
          if (canAccessPage(currentUser.role, p)) {
            setActivePage(p);
          }
        }}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        alertCount={alertCount}
        onLogout={handleLogout}
      />

      <main
        className={`sl-main ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}
      >
        {/* Clean 3-Zone Top Bar */}
        <header className="sl-topbar sl-no-print d-flex align-items-center justify-content-between gap-2 pb-3 mb-4">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <button
              type="button"
              className="btn btn-outline-primary btn-sm d-lg-none d-inline-flex align-items-center justify-content-center"
              style={{ minWidth: '38px', minHeight: '36px' }}
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <i className="bi bi-list" style={{ fontSize: '18px' }} />
            </button>
            <div
              className="d-flex align-items-center gap-2 min-w-0"
              style={{ fontSize: '13.5px' }}
            >
              <span
                className="d-none d-lg-inline text-truncate"
                style={{ color: 'var(--muted)', maxWidth: '180px' }}
              >
                {currentUser.factoryName || 'SafeLog'}
              </span>
              <span
                className="d-none d-lg-inline"
                style={{ color: 'var(--muted)' }}
                aria-hidden="true"
              >
                /
              </span>
              <span
                className="fw-semibold text-truncate"
                style={{ color: 'var(--ink)' }}
              >
                {tr(lang, pageLabelKeyMap[safePage])}
              </span>
            </div>
          </div>

          <div
            className="d-none d-xl-flex align-items-center gap-2"
            style={{ fontSize: '13px', color: 'var(--muted)' }}
          >
            <span className="fw-medium" style={{ color: 'var(--ink)' }}>
              {currentUser.role}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {workspaceMode === 'cloud'
                ? tr(lang, 'cloudWorkspaceTag')
                : tr(lang, 'sampleWorkspaceTag')}
            </span>
            <span aria-hidden="true">·</span>
            <span>{tr(lang, getWorkspaceLabelKey(currentUser.role))}</span>
            {currentUser.trialEndsAt && (
              <>
                <span aria-hidden="true">·</span>
                <span className="mono" style={{ color: 'var(--pass)' }}>
                  {Math.max(0, daysUntil(currentUser.trialEndsAt))}d pilot
                </span>
              </>
            )}
          </div>

          <div className="d-flex align-items-center gap-2 flex-shrink-0">
            {state.offlineQueue.length > 0 && (
              <span
                className="sl-badge sl-badge-warning mono"
                title={`${state.offlineQueue.length} ${tr(lang, 'waitingToSync')}`}
              >
                <i className="bi bi-cloud-arrow-up" />
                {state.offlineQueue.length}
              </span>
            )}
            <button
              type="button"
              className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1"
              style={{ minHeight: '34px' }}
              onClick={handleToggleTheme}
              aria-label={
                theme === 'dark' ? tr(lang, 'switchToLight') : tr(lang, 'switchToDark')
              }
              title={
                theme === 'dark' ? tr(lang, 'switchToLight') : tr(lang, 'switchToDark')
              }
            >
              <i
                className={`bi ${
                  theme === 'dark' ? 'bi-sun' : 'bi-moon-stars'
                }`}
              />
              <span className="d-none d-sm-inline">
                {theme === 'dark' ? tr(lang, 'lightMode') : tr(lang, 'darkMode')}
              </span>
            </button>
            <button
              type="button"
              role="switch"
              id="offlineModeSwitch"
              aria-checked={state.offlineMode}
              className={`sl-offline-btn ${state.offlineMode ? 'active' : ''}`}
              onClick={() => handleToggleOfflineMode(!state.offlineMode)}
              title={tr(lang, 'offlineModeTooltip')}
            >
              <i
                className={`bi ${
                  state.offlineMode ? 'bi-wifi-off' : 'bi-wifi'
                }`}
              />
              <span className="d-sm-none">{tr(lang, 'offlineModeShort')}</span>
              <span className="d-none d-sm-inline">{tr(lang, 'offlineMode')}</span>
              <span className="sl-offline-state">
                {state.offlineMode
                  ? tr(lang, 'offlineStatusOn')
                  : tr(lang, 'offlineStatusOff')}
              </span>
            </button>
          </div>
        </header>

        {state.offlineMode && (
          <div
            className="sl-alert sl-alert-warning sl-no-print mb-3 d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2"
            role="status"
          >
            <div style={{ fontSize: '13.5px' }}>
              <strong className="me-2">
                <i className="bi bi-wifi-off me-1" />
                {tr(lang, 'offlineBannerTitle')}
              </strong>
              <span>{tr(lang, 'offlineBannerDesc')}</span>
              {state.offlineQueue.length > 0 && (
                <span className="mono fw-semibold ms-2">
                  ({state.offlineQueue.length} {tr(lang, 'waitingToSync')})
                </span>
              )}
            </div>
            <button
              type="button"
              className="btn btn-outline-primary btn-sm text-nowrap flex-shrink-0"
              onClick={() => handleToggleOfflineMode(false)}
            >
              <i className="bi bi-cloud-check me-1" />
              {tr(lang, 'offlineSyncNowBtn')}
            </button>
          </div>
        )}

        {/* Active Page */}
        {safePage === 'dashboard' && (
          <DashboardPage
            lang={lang}
            user={currentUser}
            state={state}
            onNavigate={setActivePage}
            workspaceMode={workspaceMode}
            hasCloudWorkspace={Boolean(cloudState && cloudOwnerId)}
            onSwitchToDemo={handleSwitchToDemo}
            onSwitchToCloud={handleSwitchToCloud}
          />
        )}
        {safePage === 'log-ccp' && (
          <LogCcpPage
            lang={lang}
            user={currentUser}
            state={state}
            onAddCcpReading={handleAddCcpReading}
          />
        )}
        {safePage === 'receive-materials' && (
          <ReceiveMaterialsPage
            lang={lang}
            user={currentUser}
            state={state}
            onAddMaterialLot={handleAddMaterialLot}
          />
        )}
        {safePage === 'batches' && (
          <BatchesPage
            lang={lang}
            user={currentUser}
            state={state}
            onCreateBatch={handleCreateBatch}
            onUpdateBatchStatus={handleUpdateBatchStatus}
            onLinkMaterialToBatch={handleLinkMaterialToBatch}
            onOpenReport={handleOpenReport}
          />
        )}
        {safePage === 'suppliers' && (
          <SuppliersPage
            lang={lang}
            user={currentUser}
            state={state}
            onAddSupplier={handleAddSupplier}
            onUpdateSupplierStatus={handleUpdateSupplierStatus}
          />
        )}
        {safePage === 'compliance-templates' && (
          <ComplianceTemplatesPage
            lang={lang}
            user={currentUser}
            state={state}
            onSubmitChecklist={handleSubmitChecklist}
          />
        )}
        {safePage === 'traceability' && (
          <TraceabilityPage
            lang={lang}
            user={currentUser}
            state={state}
            onOpenReport={handleOpenReport}
          />
        )}
        {safePage === 'audits' && (
          <AuditsPage
            lang={lang}
            user={currentUser}
            state={state}
            onAddAudit={handleAddAudit}
            onUpdateAuditStatus={handleUpdateAuditStatus}
          />
        )}
        {safePage === 'ncr' && (
          <NcrPage
            lang={lang}
            user={currentUser}
            state={state}
            onAddNcr={handleAddNcr}
            onUpdateNcrStatus={handleUpdateNcrStatus}
          />
        )}
        {safePage === 'reports' && (
          <ReportsPage
            lang={lang}
            user={currentUser}
            state={state}
            initialBatchId={reportBatchId}
          />
        )}
        {safePage === 'audit-trail' && (
          <AuditTrailPage lang={lang} state={state} />
        )}
        {safePage === 'quality-trends' && (
          <QualityTrendsPage lang={lang} state={state} />
        )}
        {safePage === 'quality-gates' && (
          <QualityGatesPage
            lang={lang}
            user={currentUser}
            state={state}
            onSaveGateEvaluation={handleSaveGateEvaluation}
            onAddGateParam={handleAddGateParam}
          />
        )}
        {safePage === 'process-capability' && (
          <ProcessCapabilityPage lang={lang} state={state} />
        )}
        {safePage === 'production-performance' && (
          <ProductionPerformancePage lang={lang} state={state} />
        )}
        {safePage === 'inventory' && (
          <InventoryPage
            lang={lang}
            user={currentUser}
            state={state}
            onUpdateReorderLevel={handleUpdateReorderLevel}
            onNavigate={setActivePage}
          />
        )}
        {safePage === 'products' && (
          <ProductsPage
            lang={lang}
            user={currentUser}
            state={state}
            onAddProduct={handleAddProduct}
          />
        )}
        {safePage === 'factory-config' && (
          <FactoryConfigPage
            lang={lang}
            user={currentUser}
            config={state.factoryConfig || createGeneralDefaultConfig()}
            onSaveConfig={handleSaveFactoryConfig}
          />
        )}
        {safePage === 'users' && (
          <UsersPage
            lang={lang}
            user={currentUser}
            state={state}
            onAddUser={handleAddUser}
            onUpdateUserRole={handleUpdateUserRole}
            onUpdateUserStatus={handleUpdateUserStatus}
            subscribers={subscribers}
            subscribersLoading={subscribersLoading}
            subscribersError={subscribersError}
            isCloudAdmin={isCloudAdmin}
            onRefreshSubscribers={refreshSubscribers}
            onConnectOwnerGoogle={handleConnectOwnerGoogle}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb Navigation (<= 56px, role-aware) */}
      <nav
        className="sl-mobile-bottom-nav d-lg-none sl-no-print"
        aria-label="Mobile quick navigation"
      >
        <button
          type="button"
          className={`sl-mobile-bottom-btn ${
            safePage === 'dashboard' ? 'active' : ''
          }`}
          onClick={() => setActivePage('dashboard')}
        >
          <i className="bi bi-grid-1x2" />
          <span>{tr(lang, 'navDashboard')}</span>
        </button>

        {canAccessPage(currentUser.role, 'log-ccp') ? (
          <button
            type="button"
            className={`sl-mobile-bottom-btn ${
              safePage === 'log-ccp' ? 'active' : ''
            }`}
            onClick={() => setActivePage('log-ccp')}
          >
            <i className="bi bi-thermometer-half" />
            <span>CCP</span>
          </button>
        ) : (
          <button
            type="button"
            className={`sl-mobile-bottom-btn ${
              safePage === 'audits' ? 'active' : ''
            }`}
            onClick={() => setActivePage('audits')}
          >
            <i className="bi bi-clipboard-check" />
            <span>{tr(lang, 'navAudits')}</span>
          </button>
        )}

        {canAccessPage(currentUser.role, 'batches') ? (
          <button
            type="button"
            className={`sl-mobile-bottom-btn ${
              safePage === 'batches' ? 'active' : ''
            }`}
            onClick={() => setActivePage('batches')}
          >
            <i className="bi bi-diagram-3" />
            <span>{tr(lang, 'navBatches')}</span>
          </button>
        ) : (
          <button
            type="button"
            className={`sl-mobile-bottom-btn ${
              safePage === 'reports' ? 'active' : ''
            }`}
            onClick={() => setActivePage('reports')}
          >
            <i className="bi bi-file-earmark-text" />
            <span>{tr(lang, 'navReports')}</span>
          </button>
        )}

        <button
          type="button"
          className={`sl-mobile-bottom-btn ${mobileMenuOpen ? 'active' : ''}`}
          onClick={() => setMobileMenuOpen(true)}
        >
          <i className="bi bi-list" />
          <span>{tr(lang, 'navMore')}</span>
        </button>
      </nav>

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) =>
          setToasts((prev) => prev.filter((t) => t.id !== id))
        }
      />
    </div>
  );
}
