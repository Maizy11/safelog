import React, { useMemo, useState } from 'react';
import { tr } from '../i18n';
import {
  AppState,
  Language,
  Supplier,
  SupplierStatus,
  User,
} from '../types';
import {
  canManageSetup,
  daysUntil,
  downloadCSV,
} from '../utils/helpers';
import { TableToolbar } from './TableToolbar';

interface SuppliersPageProps {
  lang: Language;
  user: User;
  state: AppState;
  onAddSupplier: (sup: Omit<Supplier, 'id'>) => void;
  onUpdateSupplierStatus: (id: string, status: SupplierStatus) => void;
}

export const SuppliersPage: React.FC<SuppliersPageProps> = ({
  lang,
  user,
  state,
  onAddSupplier,
  onUpdateSupplierStatus,
}) => {
  const canEdit = canManageSetup(user.role);
  const [company, setCompany] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [certificateRef, setCertificateRef] = useState('');
  const [status, setStatus] = useState<SupplierStatus>('Active');
  const [expiryDate, setExpiryDate] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [quickFilter, setQuickFilter] = useState('');
  const [mobileTab, setMobileTab] = useState<'form' | 'list'>(
    canEdit ? 'list' : 'list'
  );

  const svConfig = state.factoryConfig?.supplierVerification;
  const warnDays = svConfig?.expiryWarningDays ?? 30;
  const requireCert = svConfig?.requireHalalCert ?? true;
  const blockExpired = svConfig?.blockExpiredCertOnReceive ?? true;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (
      !company.trim() ||
      !contactPerson.trim() ||
      (requireCert && !certificateRef.trim()) ||
      !expiryDate
    ) {
      setErrorMsg(tr(lang, 'requiredField'));
      return;
    }
    onAddSupplier({
      company: company.trim(),
      contactPerson: contactPerson.trim(),
      certificateRef: certificateRef.trim() || 'N/A',
      status,
      expiryDate,
    });
    setCompany('');
    setContactPerson('');
    setCertificateRef('');
    setExpiryDate('');
  };

  const filtered = useMemo(() => {
    return state.suppliers.filter((s) => {
      if (!quickFilter.trim()) return true;
      const q = quickFilter.toLowerCase();
      return (
        s.company.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q) ||
        s.certificateRef.toLowerCase().includes(q) ||
        s.status.toLowerCase().includes(q)
      );
    });
  }, [state.suppliers, quickFilter]);

  const handleExport = () => {
    downloadCSV(
      'safelog-suppliers.csv',
      ['ID', 'Company', 'Contact Person', 'Certificate Ref', 'Status', 'Expiry Date'],
      filtered.map((s) => [
        s.id,
        s.company,
        s.contactPerson,
        s.certificateRef,
        tr(lang, s.status),
        s.expiryDate,
      ])
    );
  };

  return (
    <div>
      <div className="sl-page-header">
        <h2>{tr(lang, 'suppliersTitle')}</h2>
        <p className="d-flex flex-wrap align-items-center gap-2 mb-0">
          <span>{tr(lang, 'suppliersSubtitle')}</span>
          <span aria-hidden="true">·</span>
          <span className="mono" style={{ fontSize: '12.5px' }}>
            Halal Cert: {requireCert ? 'Required' : 'Optional'} · Block Expired:{' '}
            {blockExpired ? 'Yes' : 'No'} · Warning: {warnDays}d
          </span>
        </p>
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
            {tr(lang, 'addSupplier')}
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
            <h5 className="mb-3">{tr(lang, 'addSupplier')}</h5>
            {errorMsg && (
              <div className="sl-alert sl-alert-danger mb-3">{errorMsg}</div>
            )}
            <div className="row g-3 align-items-end">
              <div className="col-12 col-md-6 col-lg-4">
                <label className="form-label fw-medium">
                  {tr(lang, 'companyLabel')}
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                />
              </div>
              <div className="col-12 col-sm-6 col-lg-3">
                <label className="form-label fw-medium">
                  {tr(lang, 'contactPersonLabel')}
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                />
              </div>
              <div className="col-12 col-sm-6 col-md-4 col-lg-3">
                <label className="form-label fw-medium">
                  {tr(lang, 'certRefLabel')}
                  {!requireCert ? ' (Optional)' : ''}
                </label>
                <input
                  type="text"
                  className="form-control mono"
                  placeholder="HALAL-MYS-..."
                  value={certificateRef}
                  onChange={(e) => setCertificateRef(e.target.value)}
                />
              </div>
              <div className="col-6 col-md-4 col-lg-2">
                <label className="form-label fw-medium">
                  {tr(lang, 'status')}
                </label>
                <select
                  className="form-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as SupplierStatus)}
                >
                  <option value="Active">{tr(lang, 'Active')}</option>
                  <option value="Inactive">{tr(lang, 'Inactive')}</option>
                  <option value="Expired">{tr(lang, 'Expired')}</option>
                </select>
              </div>
              <div className="col-6 col-md-4 col-lg-3">
                <label className="form-label fw-medium">
                  {tr(lang, 'certExpiryLabel')}
                </label>
                <input
                  type="date"
                  className="form-control"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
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
          title={tr(lang, 'navSuppliers')}
          filterText={quickFilter}
          onFilterChange={setQuickFilter}
          onDownloadCsv={handleExport}
        />
        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>{tr(lang, 'companyLabel')}</th>
                <th>{tr(lang, 'contactPersonLabel')}</th>
                <th>{tr(lang, 'certRefLabel')}</th>
                <th>{tr(lang, 'certExpiryLabel')}</th>
                <th>{tr(lang, 'status')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="text-center py-4"
                    style={{ color: 'var(--muted)' }}
                  >
                    {tr(lang, 'noRecordsFound')}
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const d = daysUntil(s.expiryDate);
                  const isExpiringSoon =
                    s.status === 'Active' && d >= 0 && d <= warnDays;
                  const badgeCls =
                    s.status === 'Active'
                      ? isExpiringSoon
                        ? 'sl-badge-warning'
                        : 'sl-badge-success'
                      : s.status === 'Expired'
                      ? 'sl-badge-danger'
                      : 'sl-badge-secondary';
                  return (
                    <tr key={s.id}>
                      <td className="fw-medium">{s.company}</td>
                      <td>{s.contactPerson}</td>
                      <td className="mono">{s.certificateRef}</td>
                      <td>
                        <div className="mono">{s.expiryDate}</div>
                        {isExpiringSoon && (
                          <span className="sl-badge sl-badge-warning mt-1">
                            {warnDays === 30
                              ? tr(lang, 'expiringWithin30')
                              : `≤ ${warnDays}d`}{' '}
                            ({d}d)
                          </span>
                        )}
                      </td>
                      <td>
                        {canEdit ? (
                          <select
                            className="form-select form-select-sm"
                            style={{ width: '130px' }}
                            value={s.status}
                            onChange={(e) =>
                              onUpdateSupplierStatus(
                                s.id,
                                e.target.value as SupplierStatus
                              )
                            }
                            aria-label={`Status for ${s.company}`}
                          >
                            <option value="Active">{tr(lang, 'Active')}</option>
                            <option value="Inactive">
                              {tr(lang, 'Inactive')}
                            </option>
                            <option value="Expired">
                              {tr(lang, 'Expired')}
                            </option>
                          </select>
                        ) : (
                          <span className={`sl-badge ${badgeCls}`}>
                            {tr(lang, s.status)}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
