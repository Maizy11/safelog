import React, { useMemo, useState } from 'react';
import { tr } from '../i18n';
import {
  AppState,
  Language,
  Product,
  ProductType,
  SubscriberRecord,
  User,
  UserRole,
  UserStatus,
} from '../types';
import {
  canManageSetup,
  canManageUsers,
  downloadCSV,
  getProductTypeOptions,
} from '../utils/helpers';
import { TableToolbar } from './TableToolbar';

interface ProductsPageProps {
  lang: Language;
  user: User;
  state: AppState;
  onAddProduct: (prod: Omit<Product, 'id'>) => void;
}

export const ProductsPage: React.FC<ProductsPageProps> = ({
  lang,
  user,
  state,
  onAddProduct,
}) => {
  const canEdit = canManageSetup(user.role);
  const productTypes = useMemo(() => getProductTypeOptions(state), [state]);
  const [name, setName] = useState('');
  const [type, setType] = useState<ProductType>(() => productTypes[0] || 'Packaged Food');
  const [shelfLifeMonths, setShelfLifeMonths] = useState('12');
  const [err, setErr] = useState('');
  const [quickFilter, setQuickFilter] = useState('');
  const [mobileTab, setMobileTab] = useState<'form' | 'list'>('list');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!name.trim() || !shelfLifeMonths || Number(shelfLifeMonths) <= 0) {
      setErr(tr(lang, 'requiredField'));
      return;
    }
    onAddProduct({
      name: name.trim(),
      type,
      shelfLifeMonths: Number(shelfLifeMonths),
    });
    setName('');
  };

  const filtered = useMemo(() => {
    return state.products.filter((p) => {
      if (!quickFilter.trim()) return true;
      const q = quickFilter.toLowerCase();
      return (
        p.id.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q)
      );
    });
  }, [state.products, quickFilter]);

  const handleExport = () => {
    downloadCSV(
      'safelog-products.csv',
      ['ID', 'Name', 'Type', 'Shelf Life (months)'],
      filtered.map((p) => [p.id, p.name, tr(lang, p.type), p.shelfLifeMonths])
    );
  };

  return (
    <div>
      <div className="sl-page-header">
        <h2>{tr(lang, 'productsTitle')}</h2>
        <p>{tr(lang, 'productsSubtitle')}</p>
      </div>

      {canEdit && (
        <div className="sl-mobile-tabs d-md-none">
          <button
            type="button"
            className={`sl-mobile-tab-btn ${mobileTab === 'list' ? 'active' : ''}`}
            onClick={() => setMobileTab('list')}
          >
            {tr(lang, 'tabRecords')} ({filtered.length})
          </button>
          <button
            type="button"
            className={`sl-mobile-tab-btn ${mobileTab === 'form' ? 'active' : ''}`}
            onClick={() => setMobileTab('form')}
          >
            {tr(lang, 'addProduct')}
          </button>
        </div>
      )}

      <div
        className={`dashboard-card mb-3 mb-md-4 ${
          canEdit && mobileTab !== 'form' ? 'd-none d-md-block' : ''
        }`}
      >
        {!canEdit ? (
          <div className="sl-alert sl-alert-info mb-0">
            <i className="bi bi-info-circle me-2" />
            {tr(lang, 'readOnlyAlert')}
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <h5 className="mb-3">{tr(lang, 'addProduct')}</h5>
            {err && <div className="sl-alert sl-alert-danger mb-3">{err}</div>}
            <div className="row g-3 align-items-end">
              <div className="col-12 col-md-6 col-lg-5">
                <label className="form-label fw-medium">
                  {tr(lang, 'productNameLabel')}
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="col-6 col-md-3">
                <label className="form-label fw-medium">
                  {tr(lang, 'productType')}
                </label>
                <select
                  className="form-select"
                  value={productTypes.includes(type) ? type : productTypes[0] || ''}
                  onChange={(e) => setType(e.target.value as ProductType)}
                >
                  {productTypes.map((pt) => (
                    <option key={pt} value={pt}>
                      {tr(lang, pt)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-6 col-md-3 col-lg-2">
                <label className="form-label fw-medium">
                  {tr(lang, 'shelfLifeLabel')}
                </label>
                <input
                  type="number"
                  min="1"
                  className="form-control mono"
                  value={shelfLifeMonths}
                  onChange={(e) => setShelfLifeMonths(e.target.value)}
                />
              </div>
              <div className="col-12 col-lg-2">
                <button type="submit" className="btn btn-primary w-100">
                  {tr(lang, 'save')}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      <div
        className={`dashboard-card ${
          mobileTab !== 'list' ? 'd-none d-md-block' : ''
        }`}
      >
        <TableToolbar
          lang={lang}
          title={tr(lang, 'productsTitle')}
          filterText={quickFilter}
          onFilterChange={setQuickFilter}
          onDownloadCsv={handleExport}
        />
        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{tr(lang, 'productNameLabel')}</th>
                <th>{tr(lang, 'productType')}</th>
                <th>{tr(lang, 'shelfLifeLabel')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id}>
                  <td className="mono">{p.id}</td>
                  <td className="fw-medium">{p.name}</td>
                  <td>
                    <span className="sl-badge sl-badge-info">
                      {tr(lang, p.type)}
                    </span>
                  </td>
                  <td className="mono">{p.shelfLifeMonths}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

interface UsersPageProps {
  lang: Language;
  user: User;
  state: AppState;
  onAddUser: (u: Omit<User, 'id' | 'failedAttempts'>) => void;
  onUpdateUserRole: (id: string, role: UserRole) => void;
  onUpdateUserStatus: (id: string, status: UserStatus) => void;
  subscribers?: SubscriberRecord[];
  subscribersLoading?: boolean;
  subscribersError?: string;
  isCloudAdmin?: boolean;
  onRefreshSubscribers?: () => void;
  onConnectOwnerGoogle?: () => void;
}

export const UsersPage: React.FC<UsersPageProps> = ({
  lang,
  user,
  state,
  onAddUser,
  onUpdateUserRole,
  onUpdateUserStatus,
  subscribers = [],
  subscribersLoading = false,
  subscribersError = '',
  isCloudAdmin = false,
  onRefreshSubscribers,
  onConnectOwnerGoogle,
}) => {
  const isAdmin = canManageUsers(user.role);
  const isCloudMode = user.workspaceMode === 'cloud';
  const canManageCloudTeam = !isCloudMode || Boolean(user.isWorkspaceOwner);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('Demo@1234');
  const [role, setRole] = useState<UserRole>('Production Staff');
  const [err, setErr] = useState('');
  const [quickFilter, setQuickFilter] = useState('');
  const [subFilter, setSubFilter] = useState('');
  const [mobileTab, setMobileTab] = useState<'form' | 'list'>('list');

  if (!isAdmin) {
    return (
      <div className="sl-alert sl-alert-info">
        <i className="bi bi-info-circle me-2" />
        {tr(lang, 'readOnlyAlert')}
      </div>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!name.trim() || !email.trim() || (!isCloudMode && !password.trim())) {
      setErr(tr(lang, 'requiredField'));
      return;
    }
    onAddUser({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: isCloudMode ? '' : password.trim(),
      role,
      status: 'Active',
    });
    setName('');
    setEmail('');
  };

  const filtered = state.users.filter((u) => {
    if (!quickFilter.trim()) return true;
    const q = quickFilter.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q) ||
      u.status.toLowerCase().includes(q)
    );
  });

  const filteredSubscribers = subscribers.filter((s) => {
    if (!subFilter.trim()) return true;
    const q = subFilter.toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.factoryName.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      s.selectedPlan.toLowerCase().includes(q) ||
      s.role.toLowerCase().includes(q) ||
      (s.certifications || []).some((c) => c.toLowerCase().includes(q)) ||
      (s.referralSource || '').toLowerCase().includes(q) ||
      (s.quoteNotes || '').toLowerCase().includes(q)
    );
  });

  const planCounts = {
    starter: subscribers.filter((s) => s.selectedPlan === 'Starter RM150').length,
    standard: subscribers.filter((s) => s.selectedPlan === 'Standard RM300').length,
    pro: subscribers.filter((s) => s.selectedPlan === 'Pro RM450').length,
    custom: subscribers.filter((s) => s.selectedPlan === 'Custom').length,
  };

  const handleExport = () => {
    downloadCSV(
      'safelog-users.csv',
      ['Name', 'Email', 'Role', 'Status'],
      filtered.map((u) => [u.name, u.email, u.role, tr(lang, u.status)])
    );
  };

  const handleExportSubscribers = () => {
    downloadCSV(
      'safelog-pilot-subscribers.csv',
      [
        'Name',
        'Factory Name',
        'Email',
        'WhatsApp',
        'Role',
        'Selected Plan',
        'Certifications',
        'Heard From',
        'Quote Notes',
        'Trial Start',
        'Trial End',
      ],
      filteredSubscribers.map((s) => [
        s.name,
        s.factoryName,
        s.email,
        s.phone || '—',
        s.role,
        s.selectedPlan,
        s.certifications && s.certifications.length > 0
          ? s.certifications.join('; ')
          : '—',
        s.referralSource || '—',
        s.quoteNotes || '—',
        s.trialStartedAt,
        s.trialEndsAt,
      ])
    );
  };

  const roles: UserRole[] = [
    'Admin',
    'Production Staff',
    'QA/QC Manager',
    'Auditor',
    'Lead Auditor',
    'Top Management',
  ];

  return (
    <div>
      <div className="sl-page-header">
        <h2>{tr(lang, 'usersTitle')}</h2>
        <p>{tr(lang, 'usersSubtitle')}</p>
      </div>

      {/* Pilot Trial Subscribers (Cloud Tracking) */}
      <div className="dashboard-card mb-3 mb-md-4">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
          <div>
            <h5 className="mb-0">{tr(lang, 'subscribersTitle')}</h5>
            <p className="mb-0" style={{ fontSize: '13px', color: 'var(--muted)' }}>
              {tr(lang, 'subscribersSubtitle')}
            </p>
          </div>
          {isCloudAdmin && onRefreshSubscribers && (
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              onClick={onRefreshSubscribers}
              disabled={subscribersLoading}
            >
              <i className="bi bi-arrow-clockwise me-1" />
              {tr(lang, 'refreshSubscribers')}
            </button>
          )}
        </div>

        {!isCloudAdmin ? (
          <div className="sl-alert sl-alert-info mb-0 d-flex flex-wrap align-items-center justify-content-between gap-2">
            <span>
              <i className="bi bi-shield-lock me-2" />
              {tr(lang, 'adminGooglePrompt')}
            </span>
            {onConnectOwnerGoogle && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onConnectOwnerGoogle}
              >
                <i className="bi bi-google me-1" />
                {tr(lang, 'googleSignInBtn')}
              </button>
            )}
          </div>
        ) : (
          <>
            {subscribersError && (
              <div className="sl-alert sl-alert-danger mb-3">
                {subscribersError}
              </div>
            )}

            <div className="row g-2 mb-3">
              <div className="col-6 col-md-3">
                <div className="p-2" style={{ border: '1px solid var(--line)', borderRadius: '6px' }}>
                  <div style={{ fontSize: '12px', color: 'var(--muted)' }}>Starter RM150</div>
                  <div className="mono fw-semibold" style={{ fontSize: '18px' }}>{planCounts.starter}</div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="p-2" style={{ border: '1px solid var(--line)', borderRadius: '6px' }}>
                  <div style={{ fontSize: '12px', color: 'var(--muted)' }}>Standard RM300</div>
                  <div className="mono fw-semibold" style={{ fontSize: '18px' }}>{planCounts.standard}</div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="p-2" style={{ border: '1px solid var(--line)', borderRadius: '6px' }}>
                  <div style={{ fontSize: '12px', color: 'var(--muted)' }}>Pro RM450</div>
                  <div className="mono fw-semibold" style={{ fontSize: '18px' }}>{planCounts.pro}</div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div className="p-2" style={{ border: '1px solid var(--line)', borderRadius: '6px' }}>
                  <div style={{ fontSize: '12px', color: 'var(--muted)' }}>Custom</div>
                  <div className="mono fw-semibold" style={{ fontSize: '18px' }}>{planCounts.custom}</div>
                </div>
              </div>
            </div>

            <TableToolbar
              lang={lang}
              title={`${tr(lang, 'subscribersTitle')} (${filteredSubscribers.length})`}
              filterText={subFilter}
              onFilterChange={setSubFilter}
              onDownloadCsv={handleExportSubscribers}
            />
            <div className="table-responsive">
              <table className="table sl-table">
                <thead>
                  <tr>
                    <th>{tr(lang, 'factoryNameLabel')}</th>
                    <th>{tr(lang, 'fullNameLabel')}</th>
                    <th>{tr(lang, 'emailLabel')}</th>
                    <th>WhatsApp</th>
                    <th>{tr(lang, 'selectedPlanLabel')}</th>
                    <th>{tr(lang, 'certificationsCol')}</th>
                    <th>{tr(lang, 'heardFromCol')}</th>
                    <th>{tr(lang, 'roleLabel')}</th>
                    <th>Trial Window</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSubscribers.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center py-3" style={{ color: 'var(--muted)' }}>
                        {subscribersLoading ? tr(lang, 'signingIn') : tr(lang, 'noRecordsFound')}
                      </td>
                    </tr>
                  ) : (
                    filteredSubscribers.map((s) => (
                      <tr key={s.uid}>
                        <td className="fw-medium">{s.factoryName}</td>
                        <td>{s.name}</td>
                        <td className="mono">{s.email}</td>
                        <td className="mono">{s.phone || '—'}</td>
                        <td>
                          <span className="sl-badge sl-badge-info mono">
                            {s.selectedPlan}
                          </span>
                          {s.quoteNotes && (
                            <div
                              style={{
                                fontSize: '11.5px',
                                color: 'var(--muted)',
                                maxWidth: '220px',
                                marginTop: '4px',
                              }}
                            >
                              {s.quoteNotes}
                            </div>
                          )}
                        </td>
                        <td style={{ fontSize: '12.5px', maxWidth: '200px' }}>
                          {s.certifications && s.certifications.length > 0
                            ? s.certifications.join(', ')
                            : '—'}
                        </td>
                        <td>{s.referralSource || '—'}</td>
                        <td>{s.role}</td>
                        <td className="mono" style={{ fontSize: '12.5px' }}>
                          {s.trialStartedAt} → {s.trialEndsAt}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <div className="sl-mobile-tabs d-md-none">
        <button
          type="button"
          className={`sl-mobile-tab-btn ${mobileTab === 'list' ? 'active' : ''}`}
          onClick={() => setMobileTab('list')}
        >
          {tr(lang, 'tabRecords')} ({filtered.length})
        </button>
        <button
          type="button"
          className={`sl-mobile-tab-btn ${mobileTab === 'form' ? 'active' : ''}`}
          onClick={() => setMobileTab('form')}
        >
          {tr(lang, 'addUser')}
        </button>
      </div>

      <div
        className={`dashboard-card mb-3 mb-md-4 ${
          mobileTab !== 'form' ? 'd-none d-md-block' : ''
        }`}
      >
        {!canManageCloudTeam ? (
          <div className="sl-alert sl-alert-info mb-0">
            <i className="bi bi-shield-lock me-2" />
            Only the workspace owner can invite team members or change cloud roles.
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            <h5 className="mb-1">
              {isCloudMode ? 'Invite Team Member' : tr(lang, 'addUser')}
            </h5>
            {isCloudMode && (
              <p className="mb-3" style={{ fontSize: '13px', color: 'var(--muted)' }}>
                No shared passwords. Invited staff sign in with their own verified Google or Email/Password account, and roles plus immutable past logs are enforced by Firestore rules.
              </p>
            )}
            {err && <div className="sl-alert sl-alert-danger mb-3">{err}</div>}
            <div className="row g-3 align-items-end">
              <div className={isCloudMode ? 'col-12 col-md-4' : 'col-12 col-md-6 col-lg-3'}>
                <label className="form-label fw-medium">
                  {tr(lang, 'fullNameLabel')}
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className={isCloudMode ? 'col-12 col-md-4' : 'col-12 col-md-6 col-lg-3'}>
                <label className="form-label fw-medium">
                  {tr(lang, 'emailLabel')}
                </label>
                <input
                  type="email"
                  className="form-control"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              {!isCloudMode && (
                <div className="col-6 col-md-4 col-lg-2">
                  <label className="form-label fw-medium">
                    {tr(lang, 'passwordLabel')}
                  </label>
                  <input
                    type="text"
                    className="form-control mono"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              )}
              <div className="col-6 col-md-4 col-lg-2">
                <label className="form-label fw-medium">
                  {tr(lang, 'roleLabel')}
                </label>
                <select
                  className="form-select"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                >
                  {roles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-12 col-md-4 col-lg-2">
                <button type="submit" className="btn btn-primary w-100">
                  {isCloudMode ? 'Send Invite' : tr(lang, 'save')}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      <div
        className={`dashboard-card ${
          mobileTab !== 'list' ? 'd-none d-md-block' : ''
        }`}
      >
        <TableToolbar
          lang={lang}
          title={tr(lang, 'usersTitle')}
          filterText={quickFilter}
          onFilterChange={setQuickFilter}
          onDownloadCsv={handleExport}
        />
        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>{tr(lang, 'fullNameLabel')}</th>
                <th>{tr(lang, 'emailLabel')}</th>
                <th>{tr(lang, 'roleLabel')}</th>
                <th>{tr(lang, 'status')}</th>
                <th>{tr(lang, 'actions')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => {
                const isProtectedOwner = Boolean(isCloudMode && u.isWorkspaceOwner);
                const disableRowControls = isProtectedOwner || !canManageCloudTeam;
                const statusLabel = u.isPendingInvite
                  ? u.status === 'Active'
                    ? 'Pending Invite'
                    : 'Revoked'
                  : tr(lang, u.status);
                return (
                  <tr key={u.id}>
                    <td className="fw-medium">
                      {u.name}
                      {isProtectedOwner && (
                        <span
                          className="ms-2 sl-badge sl-badge-info"
                          style={{ fontSize: '11px' }}
                        >
                          Owner
                        </span>
                      )}
                    </td>
                    <td className="mono">{u.email}</td>
                    <td>
                      <select
                        className="form-select form-select-sm"
                        style={{ width: '170px' }}
                        value={u.role}
                        disabled={disableRowControls}
                        onChange={(e) =>
                          onUpdateUserRole(u.id, e.target.value as UserRole)
                        }
                        aria-label={`Role for ${u.name}`}
                      >
                        {roles.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <span
                        className={`sl-badge ${
                          u.isPendingInvite
                            ? u.status === 'Active'
                              ? 'sl-badge-warning'
                              : 'sl-badge-secondary'
                            : u.status === 'Active'
                            ? 'sl-badge-success'
                            : u.status === 'Locked'
                            ? 'sl-badge-danger'
                            : 'sl-badge-secondary'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </td>
                    <td>
                      <div className="d-flex gap-2">
                        {!disableRowControls && u.status === 'Locked' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onUpdateUserStatus(u.id, 'Active')}
                          >
                            {tr(lang, 'unlockAccount')}
                          </button>
                        )}
                        {!disableRowControls &&
                          u.status === 'Active' &&
                          u.id !== user.id && (
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm"
                              onClick={() => onUpdateUserStatus(u.id, 'Inactive')}
                            >
                              {u.isPendingInvite ? 'Revoke' : tr(lang, 'Inactive')}
                            </button>
                          )}
                        {!disableRowControls && u.status === 'Inactive' && (
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            onClick={() => onUpdateUserStatus(u.id, 'Active')}
                          >
                            {u.isPendingInvite ? 'Re-enable' : tr(lang, 'Active')}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
