import React, { useMemo, useState } from 'react';
import { tr } from '../i18n';
import { AppState, Language } from '../types';
import { downloadCSV, formatDateTime } from '../utils/helpers';
import { TableToolbar } from './TableToolbar';

interface AuditTrailPageProps {
  lang: Language;
  state: AppState;
}

export const AuditTrailPage: React.FC<AuditTrailPageProps> = ({
  lang,
  state,
}) => {
  const [quickFilter, setQuickFilter] = useState('');

  const filtered = useMemo(() => {
    const sorted = [...state.auditTrail].sort((a, b) =>
      b.timestamp.localeCompare(a.timestamp)
    );
    if (!quickFilter.trim()) return sorted;
    const q = quickFilter.toLowerCase();
    return sorted.filter(
      (e) =>
        e.userName.toLowerCase().includes(q) ||
        e.module.toLowerCase().includes(q) ||
        e.action.toLowerCase().includes(q) ||
        e.recordId.toLowerCase().includes(q) ||
        e.newValue.toLowerCase().includes(q)
    );
  }, [state.auditTrail, quickFilter]);

  const handleExport = () => {
    downloadCSV(
      'safelog-audit-trail.csv',
      [
        'Time',
        'User',
        'Role',
        'Module',
        'Action',
        'Record ID',
        'Old Value',
        'New Value',
      ],
      filtered.map((e) => [
        formatDateTime(e.timestamp),
        e.userName,
        e.userRole,
        e.module,
        e.action,
        e.recordId,
        e.oldValue,
        e.newValue,
      ])
    );
  };

  return (
    <div>
      <div className="sl-page-header">
        <h2>{tr(lang, 'auditTrailTitle')}</h2>
        <p>{tr(lang, 'auditTrailSubtitle')}</p>
      </div>

      <div className="sl-alert sl-alert-info mb-4">
        <i className="bi bi-shield-lock me-2" />
        {tr(lang, 'auditTrailNotice')}
      </div>

      <div className="dashboard-card">
        <TableToolbar
          lang={lang}
          title={tr(lang, 'auditTrailTitle')}
          filterText={quickFilter}
          onFilterChange={setQuickFilter}
          onDownloadCsv={handleExport}
        />
        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>{tr(lang, 'recordedAt')}</th>
                <th>{tr(lang, 'recordedBy')}</th>
                <th>{tr(lang, 'roleLabel')}</th>
                <th>{tr(lang, 'module')}</th>
                <th>{tr(lang, 'action')}</th>
                <th>{tr(lang, 'recordId')}</th>
                <th>{tr(lang, 'oldValue')}</th>
                <th>{tr(lang, 'newValue')}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="text-center py-4"
                    style={{ color: 'var(--muted)' }}
                  >
                    {tr(lang, 'noRecordsFound')}
                  </td>
                </tr>
              ) : (
                filtered.map((e) => (
                  <tr key={e.id}>
                    <td className="mono">{formatDateTime(e.timestamp)}</td>
                    <td>{e.userName}</td>
                    <td>{e.userRole}</td>
                    <td>{e.module}</td>
                    <td>
                      <span className="sl-badge sl-badge-secondary">
                        {e.action}
                      </span>
                    </td>
                    <td className="mono">{e.recordId}</td>
                    <td style={{ fontSize: '13px', color: 'var(--muted)' }}>
                      {e.oldValue}
                    </td>
                    <td style={{ fontSize: '13px' }}>{e.newValue}</td>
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
