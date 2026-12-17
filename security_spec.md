# SafeLog Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity & Email Verification**: All Firestore reads and writes require an authenticated user (`request.auth != null`) with a verified email (`request.auth.token.email_verified == true`).
2. **Blank Workspace Isolation (Master Gate)**: Every `/workspaces/{workspaceId}` document is strictly owned by `ownerId == request.auth.uid`. Every `/workspaces/{workspaceId}/records/{recordId}` subcollection document must verify its parent workspace exists and belongs to `request.auth.uid` via `get(/databases/$(database)/documents/workspaces/$(workspaceId)).data.ownerId == request.auth.uid`.
3. **Subscriber Atomicity**: A `/subscribers/{userId}` profile can only be created when `userId == request.auth.uid`, `workspaceId == userId`, and the parent `/workspaces/{workspaceId}` document exists atomically in the same batch (`existsAfter(...)`).
4. **PII Isolation**: `/subscribers/{userId}` contains `email` and `phone`. Only the owning subscriber (`userId == request.auth.uid`) or a verified platform Admin (`isAdmin()`) may `get` or `list` subscriber records.
5. **Admin Privilege Separation**: Platform Admin status (`isAdmin()`) is strictly derived from `/admins/{request.auth.uid}` or the verified bootstrap owner email (`maizurah_maizurah_bi24@iluv.ums.edu.my` with `email_verified == true`), never from client claims or `subscribers.role`.
6. **Temporal Integrity & Immutability**: `createdAt` and `updatedAt` must equal `request.time` on creation. On update, `createdAt`, `uid`, `ownerId`, and `workspaceId` are immutable and `updatedAt == request.time`.
7. **Immutable Audit Trail & Terminal Locking**: Subcollection records with `kind == 'auditTrail'` are write-once (updates/deletes blocked). Records in terminal status (`Closed`, `Resolved`) cannot be modified except by a platform Admin.
8. **Strict Key & Size Allowlisting**: Every entity enforces `keys().hasAll(...)` + `keys().hasOnly(...)`, regex-validated document IDs (`^[a-zA-Z0-9_\-]+$`, max 128 chars), bounded strings, and bounded map sizes.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Write**: Creating `/subscribers/attacker` with `request.auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Request with `request.auth.token.email == 'maizurah_maizurah_bi24@iluv.ums.edu.my'` and `email_verified == false` listing `/subscribers` -> `PERMISSION_DENIED`.
3. **UID Spoofing on Subscriber Create**: User `uidA` creating `/subscribers/uidA` with `uid: 'uidB'` or `workspaceId: 'uidB'` -> `PERMISSION_DENIED`.
4. **Orphan Subscriber Without Workspace**: Creating `/subscribers/uidA` without creating `/workspaces/uidA` in the same atomic batch -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field Injection**: Creating `/subscribers/uidA` with extra field `isAdmin: true` or `tierOverride: 'free'` -> `PERMISSION_DENIED` (`keys().hasOnly(...)`).
6. **Client Timestamp Forgery**: Creating `/workspaces/uidA` with `createdAt: '2020-01-01T00:00:00Z'` instead of `request.time` -> `PERMISSION_DENIED`.
7. **Cross-Tenant PII Snooping**: User `uidB` calling `get` on `/subscribers/uidA` -> `PERMISSION_DENIED`.
8. **Blanket List Query Scraping**: User `uidB` querying `/subscribers` without filtering `where('uid', '==', 'uidB')` -> `PERMISSION_DENIED`.
9. **ID Poisoning**: Creating `/workspaces/uidA/records/${'x'.repeat(300)}` or `bad/id$!` -> `PERMISSION_DENIED` (`isValidId()`).
10. **Cross-Workspace Record Injection**: User `uidB` writing `/workspaces/uidA/records/BAT-1` -> `PERMISSION_DENIED` (Master Gate `get(...)` fails).
11. **Audit Trail Tampering**: Owner `uidA` updating an existing `kind: 'auditTrail'` document in `/workspaces/uidA/records/TRL-1` -> `PERMISSION_DENIED`.
12. **Terminal State Bypass & Value Poisoning**: Owner `uidA` modifying a `Closed` audit or injecting a non-map `payload` / >160-char `factoryName` -> `PERMISSION_DENIED`.
