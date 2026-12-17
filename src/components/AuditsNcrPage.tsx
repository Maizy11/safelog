import React, { useMemo, useState } from 'react';
import { tr } from '../i18n';
import {
  AppState,
  AuditRecord,
  AuditStatus,
  Language,
  NcrRecord,
  NcrSeverity,
  NcrStatus,
  User,
} from '../types';
import {
  canManageAuditsNcr,
  downloadCSV,
  todayIsoDate,
} from '../utils/helpers';
import { TableToolbar } from './TableToolbar';

interface AuditsPageProps {
  lang: Language;
  user: User;
  state: AppState;
  onAddAudit: (audit: Omit<AuditRecord, 'id'>) => void;
  onUpdateAuditStatus: (id: string, status: AuditStatus) => void;
}

export const AuditsPage: React.FC<AuditsPageProps> = ({
  lang,
  user,
  state,
  onAddAudit,
  onUpdateAuditStatus,
}) => {
  const canEdit = canManageAuditsNcr(user.role);
  const [auditType, setAuditType] = useState('Halal Internal Audit');
  const [auditDate, setAuditDate] = useState(todayIsoDate());
  const [status, setStatus] = useState<AuditStatus>('Open');
  const [summary, setSummary] = useState('');
  const [err, setErr] = useState('');
  const [quickFilter, setQuickFilter] = useState('');
  const [mobileTab, setMobileTab] = useState<'form' | 'list'>(
    canEdit ? 'form' : 'list'
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!auditType.trim() || !auditDate || !summary.trim()) {
      setErr(tr(lang, 'requiredField'));
      return;
    }
    onAddAudit({
      auditType: auditType.trim(),
      auditDate,
      status,
      auditorName: user.name,
      summary: summary.trim(),
    });
    setSummary('');
  };

  const filtered = useMemo(() => {
    return state.audits.filter((a) => {
      if (!quickFilter.trim()) return true;
      const q = quickFilter.toLowerCase();
      return (
        a.id.toLowerCase().includes(q) ||
        a.auditType.toLowerCase().includes(q) ||
        a.auditorName.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q)
      );
    });
  }, [state.audits, quickFilter]);

  const handleExport = () => {
    downloadCSV(
      'safelog-audits.csv',
      ['ID', 'Type', 'Date', 'Status', 'Auditor', 'Summary'],
      filtered.map((a) => [
        a.id,
        a.auditType,
        a.auditDate,
        tr(lang, a.status),
        a.auditorName,
        a.summary,
      ])
    );
  };

  return (
    <div>
      <div className="sl-page-header">
        <h2>{tr(lang, 'auditsTitle')}</h2>
        <p>{tr(lang, 'auditsSubtitle')}</p>
      </div>

      {canEdit && (
        <div className="sl-mobile-tabs d-md-none">
          <button
            type="button"
            className={`sl-mobile-tab-btn ${mobileTab === 'form' ? 'active' : ''}`}
            onClick={() => setMobileTab('form')}
          >
            {tr(lang, 'addAudit')}
          </button>
          <button
            type="button"
            className={`sl-mobile-tab-btn ${mobileTab === 'list' ? 'active' : ''}`}
            onClick={() => setMobileTab('list')}
          >
            {tr(lang, 'tabRecords')} ({filtered.length})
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
            <h5 className="mb-3">{tr(lang, 'addAudit')}</h5>
            {err && <div className="sl-alert sl-alert-danger mb-3">{err}</div>}
            <div className="row g-3">
              <div className="col-12 col-md-6 col-lg-4">
                <label className="form-label fw-medium">
                  {tr(lang, 'auditTypeLabel')}
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={auditType}
                  onChange={(e) => setAuditType(e.target.value)}
                />
              </div>
              <div className="col-6 col-md-3 col-lg-4">
                <label className="form-label fw-medium">
                  {tr(lang, 'auditDateLabel')}
                </label>
                <input
                  type="date"
                  className="form-control"
                  value={auditDate}
                  onChange={(e) => setAuditDate(e.target.value)}
                />
              </div>
              <div className="col-6 col-md-3 col-lg-4">
                <label className="form-label fw-medium">
                  {tr(lang, 'status')}
                </label>
                <select
                  className="form-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AuditStatus)}
                >
                  <option value="Open">{tr(lang, 'Open')}</option>
                  <option value="In Review">{tr(lang, 'In Review')}</option>
                  <option value="Closed">{tr(lang, 'Closed')}</option>
                </select>
              </div>
              <div className="col-12">
                <label className="form-label fw-medium">
                  {tr(lang, 'summaryLabel')}
                </label>
                <textarea
                  rows={2}
                  className="form-control"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                />
              </div>
              <div className="col-12">
                <button type="submit" className="btn btn-primary">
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
          title={tr(lang, 'auditsTitle')}
          filterText={quickFilter}
          onFilterChange={setQuickFilter}
          onDownloadCsv={handleExport}
        />
        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{tr(lang, 'auditTypeLabel')}</th>
                <th>{tr(lang, 'auditDateLabel')}</th>
                <th>{tr(lang, 'auditorLabel')}</th>
                <th>{tr(lang, 'summaryLabel')}</th>
                <th>{tr(lang, 'status')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="text-center py-4"
                    style={{ color: 'var(--muted)' }}
                  >
                    {tr(lang, 'noRecordsFound')}
                  </td>
                </tr>
              ) : (
                filtered.map((a) => (
                  <tr key={a.id}>
                    <td className="mono">{a.id}</td>
                    <td className="fw-medium">{a.auditType}</td>
                    <td className="mono">{a.auditDate}</td>
                    <td>{a.auditorName}</td>
                    <td>{a.summary}</td>
                    <td>
                      {canEdit ? (
                        <select
                          className="form-select form-select-sm"
                          style={{ width: '130px' }}
                          value={a.status}
                          onChange={(e) =>
                            onUpdateAuditStatus(
                              a.id,
                              e.target.value as AuditStatus
                            )
                          }
                        >
                          <option value="Open">{tr(lang, 'Open')}</option>
                          <option value="In Review">
                            {tr(lang, 'In Review')}
                          </option>
                          <option value="Closed">{tr(lang, 'Closed')}</option>
                        </select>
                      ) : (
                        <span
                          className={`sl-badge ${
                            a.status === 'Closed'
                              ? 'sl-badge-success'
                              : a.status === 'In Review'
                              ? 'sl-badge-warning'
                              : 'sl-badge-info'
                          }`}
                        >
                          {tr(lang, a.status)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

interface NcrPageProps {
  lang: Language;
  user: User;
  state: AppState;
  onAddNcr: (ncr: Omit<NcrRecord, 'id' | 'createdDate' | 'reportedBy'>) => void;
  onUpdateNcrStatus: (id: string, status: NcrStatus, resolutionStatus: string) => void;
}

export const NcrPage: React.FC<NcrPageProps> = ({
  lang,
  user,
  state,
  onAddNcr,
  onUpdateNcrStatus,
}) => {
  const canEdit = canManageAuditsNcr(user.role);
  const [batchId, setBatchId] = useState('');
  const [title, setTitle] = useState('');
  const [severity, setSeverity] = useState<NcrSeverity>('Major');
  const [status, setStatus] = useState<NcrStatus>('Open');
  const [correctiveAction, setCorrectiveAction] = useState('');
  const [resolutionStatus, setResolutionStatus] = useState('');
  const [err, setErr] = useState('');
  const [quickFilter, setQuickFilter] = useState('');
  const [mobileTab, setMobileTab] = useState<'form' | 'list'>(
    canEdit ? 'form' : 'list'
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    if (!title.trim() || !correctiveAction.trim()) {
      setErr(tr(lang, 'requiredField'));
      return;
    }
    onAddNcr({
      batchId: batchId || undefined,
      title: title.trim(),
      severity,
      status,
      correctiveAction: correctiveAction.trim(),
      resolutionStatus: resolutionStatus.trim() || tr(lang, status),
    });
    setTitle('');
    setCorrectiveAction('');
    setResolutionStatus('');
  };

  const filtered = useMemo(() => {
    return state.ncrs.filter((n) => {
      if (!quickFilter.trim()) return true;
      const q = quickFilter.toLowerCase();
      return (
        n.id.toLowerCase().includes(q) ||
        n.title.toLowerCase().includes(q) ||
        (n.batchId?.toLowerCase().includes(q) ?? false) ||
        n.severity.toLowerCase().includes(q) ||
        n.status.toLowerCase().includes(q)
      );
    });
  }, [state.ncrs, quickFilter]);

  const handleExport = () => {
    downloadCSV(
      'safelog-ncr.csv',
      [
        'ID',
        'Batch ID',
        'Title',
        'Severity',
        'Status',
        'Corrective Action',
        'Resolution Status',
        'Date',
      ],
      filtered.map((n) => [
        n.id,
        n.batchId || '—',
        n.title,
        tr(lang, n.severity),
        tr(lang, n.status),
        n.correctiveAction,
        n.resolutionStatus,
        n.createdDate,
      ])
    );
  };

  return (
    <div>
      <div className="sl-page-header">
        <h2>{tr(lang, 'ncrTitle')}</h2>
        <p>{tr(lang, 'ncrSubtitle')}</p>
      </div>

      {canEdit && (
        <div className="sl-mobile-tabs d-md-none">
          <button
            type="button"
            className={`sl-mobile-tab-btn ${mobileTab === 'form' ? 'active' : ''}`}
            onClick={() => setMobileTab('form')}
          >
            {tr(lang, 'addNcr')}
          </button>
          <button
            type="button"
            className={`sl-mobile-tab-btn ${mobileTab === 'list' ? 'active' : ''}`}
            onClick={() => setMobileTab('list')}
          >
            {tr(lang, 'tabRecords')} ({filtered.length})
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
            <h5 className="mb-3">{tr(lang, 'addNcr')}</h5>
            {err && <div className="sl-alert sl-alert-danger mb-3">{err}</div>}
            <div className="row g-3">
              <div className="col-12 col-md-6 col-lg-5">
                <label className="form-label fw-medium">
                  {tr(lang, 'ncrTitleLabel')}
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="col-12 col-sm-4 col-md-6 col-lg-3">
                <label className="form-label fw-medium">
                  {tr(lang, 'optionalBatchLabel')}
                </label>
                <select
                  className="form-select mono"
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                >
                  <option value="">{tr(lang, 'selectOption')}</option>
                  {state.batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.id}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-6 col-sm-4 col-md-6 col-lg-2">
                <label className="form-label fw-medium">
                  {tr(lang, 'severityLabel')}
                </label>
                <select
                  className="form-select"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as NcrSeverity)}
                >
                  <option value="Minor">{tr(lang, 'Minor')}</option>
                  <option value="Major">{tr(lang, 'Major')}</option>
                  <option value="Critical">{tr(lang, 'Critical')}</option>
                </select>
              </div>
              <div className="col-6 col-sm-4 col-md-6 col-lg-2">
                <label className="form-label fw-medium">
                  {tr(lang, 'status')}
                </label>
                <select
                  className="form-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as NcrStatus)}
                >
                  <option value="Open">{tr(lang, 'Open')}</option>
                  <option value="In Progress">{tr(lang, 'In Progress')}</option>
                  <option value="Resolved">{tr(lang, 'Resolved')}</option>
                </select>
              </div>
              <div className="col-12 col-md-6">
                <label className="form-label fw-medium">
                  {tr(lang, 'correctiveActionLabel')}
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={correctiveAction}
                  onChange={(e) => setCorrectiveAction(e.target.value)}
                />
              </div>
              <div className="col-12 col-md-6">
                <label className="form-label fw-medium">
                  {tr(lang, 'resolutionStatusLabel')}
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={resolutionStatus}
                  onChange={(e) => setResolutionStatus(e.target.value)}
                />
              </div>
              <div className="col-12">
                <button type="submit" className="btn btn-primary">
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
          title="NCR"
          filterText={quickFilter}
          onFilterChange={setQuickFilter}
          onDownloadCsv={handleExport}
        />
        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{tr(lang, 'batchLabel').split(' ')[0]}</th>
                <th>{tr(lang, 'ncrTitleLabel')}</th>
                <th>{tr(lang, 'severityLabel')}</th>
                <th>{tr(lang, 'correctiveActionLabel')}</th>
                <th>{tr(lang, 'resolutionStatusLabel')}</th>
                <th>{tr(lang, 'status')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="text-center py-4"
                    style={{ color: 'var(--muted)' }}
                  >
                    {tr(lang, 'noRecordsFound')}
                  </td>
                </tr>
              ) : (
                filtered.map((n) => (
                  <tr key={n.id}>
                    <td className="mono">{n.id}</td>
                    <td className="mono">{n.batchId || '—'}</td>
                    <td className="fw-medium">{n.title}</td>
                    <td>
                      <span
                        className={`sl-badge ${
                          n.severity === 'Critical'
                            ? 'sl-badge-danger'
                            : n.severity === 'Major'
                            ? 'sl-badge-warning'
                            : 'sl-badge-info'
                        }`}
                      >
                        {tr(lang, n.severity)}
                      </span>
                    </td>
                    <td>{n.correctiveAction}</td>
                    <td>{n.resolutionStatus}</td>
                    <td>
                      {canEdit ? (
                        <select
                          className="form-select form-select-sm"
                          style={{ width: '132px' }}
                          value={n.status}
                          onChange={(e) =>
                            onUpdateNcrStatus(
                              n.id,
                              e.target.value as NcrStatus,
                              e.target.value === 'Resolved'
                                ? 'Verified & closed'
                                : n.resolutionStatus
                            )
                          }
                        >
                          <option value="Open">{tr(lang, 'Open')}</option>
                          <option value="In Progress">
                            {tr(lang, 'In Progress')}
                          </option>
                          <option value="Resolved">{tr(lang, 'Resolved')}</option>
                        </select>
                      ) : (
                        <span
                          className={`sl-badge ${
                            n.status === 'Resolved'
                              ? 'sl-badge-success'
                              : n.status === 'In Progress'
                              ? 'sl-badge-warning'
                              : 'sl-badge-danger'
                          }`}
                        >
                          {tr(lang, n.status)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
