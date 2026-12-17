// TDD Security Rules Verification Harness (Dirty Dozen Assertions)
// Documents expected PERMISSION_DENIED outcomes against firestore.rules.

export interface DirtyDozenCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_TESTS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated subscriber create',
    collectionPath: 'subscribers/attacker',
    operation: 'create',
    auth: null,
    payload: { uid: 'attacker', name: 'Evil', email: 'a@b.com' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified admin email spoof list',
    collectionPath: 'subscribers',
    operation: 'list',
    auth: {
      uid: 'spoof-uid',
      email: 'maizurah_maizurah_bi24@iluv.ums.edu.my',
      email_verified: false,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'UID spoofing on subscriber create',
    collectionPath: 'subscribers/uidA',
    operation: 'create',
    auth: { uid: 'uidA', email: 'a@factory.my', email_verified: true },
    payload: { uid: 'uidB', workspaceId: 'uidB', selectedPlan: 'Starter RM150' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Orphan subscriber without atomic workspace batch',
    collectionPath: 'subscribers/uidA',
    operation: 'create',
    auth: { uid: 'uidA', email: 'a@factory.my', email_verified: true },
    payload: { uid: 'uidA', workspaceId: 'uidA', selectedPlan: 'Starter RM150' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow ghost field injection (isAdmin: true)',
    collectionPath: 'subscribers/uidA',
    operation: 'create',
    auth: { uid: 'uidA', email: 'a@factory.my', email_verified: true },
    payload: { uid: 'uidA', isAdmin: true, selectedPlan: 'Starter RM150' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client timestamp forgery on workspace create',
    collectionPath: 'workspaces/uidA',
    operation: 'create',
    auth: { uid: 'uidA', email: 'a@factory.my', email_verified: true },
    payload: { ownerId: 'uidA', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Cross-tenant PII read on subscriber',
    collectionPath: 'subscribers/uidA',
    operation: 'get',
    auth: { uid: 'uidB', email: 'b@other.my', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Unscoped blanket list query on subscribers',
    collectionPath: 'subscribers',
    operation: 'list',
    auth: { uid: 'uidB', email: 'b@other.my', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'ID poisoning with oversized invalid record ID',
    collectionPath: `workspaces/uidA/records/${'x'.repeat(200)}`,
    operation: 'create',
    auth: { uid: 'uidA', email: 'a@factory.my', email_verified: true },
    payload: { id: 'x'.repeat(200), kind: 'batch' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Cross-workspace record injection (Master Gate violation)',
    collectionPath: 'workspaces/uidA/records/BAT-999',
    operation: 'create',
    auth: { uid: 'uidB', email: 'b@other.my', email_verified: true },
    payload: { id: 'BAT-999', workspaceId: 'uidA', ownerId: 'uidB', kind: 'batch' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Audit trail mutation attempt',
    collectionPath: 'workspaces/uidA/records/TRL-001',
    operation: 'update',
    auth: { uid: 'uidA', email: 'a@factory.my', email_verified: true },
    payload: { status: 'Edited' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Terminal state bypass on Closed audit or oversized factoryName',
    collectionPath: 'workspaces/uidA/records/AUD-001',
    operation: 'update',
    auth: { uid: 'uidA', email: 'a@factory.my', email_verified: true },
    payload: { status: 'Open' },
    expected: 'PERMISSION_DENIED',
  },
];
