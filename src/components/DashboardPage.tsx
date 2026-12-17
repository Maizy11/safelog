import React, { useState } from 'react';
import { tr } from '../i18n';
import { AppState, Language, PageKey, User, WorkspaceMode } from '../types';
import {
  canAccessPage,
  daysUntil,
  downloadCSV,
  findCcpCheckpointRule,
  formatDateTime,
  todayIsoDate,
} from '../utils/helpers';
import { TableToolbar } from './TableToolbar';

interface DashboardPageProps {
  lang: Language;
  user: User;
  state: AppState;
  onNavigate: (page: PageKey) => void;
  workspaceMode: WorkspaceMode;
  hasCloudWorkspace: boolean;
  onSwitchToDemo: () => void;
  onSwitchToCloud: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  lang,
  user,
  state,
  onNavigate,
  workspaceMode,
  hasCloudWorkspace,
  onSwitchToDemo,
  onSwitchToCloud,
}) => {
  const [tableFilter, setTableFilter] = useState('');
  const [showAllAttention, setShowAllAttention] = useState(false);
  const [showAllReadings, setShowAllReadings] = useState(false);

  const hour = new Date().getHours();
  const greetingKey =
    hour < 12 ? 'goodMorning' : hour < 18 ? 'goodAfternoon' : 'goodEvening';
  const firstName = user.name.split(' ')[0];

  const today = todayIsoDate();
  const localeMap: Record<Language, string> = {
    en: 'en-MY',
    ms: 'ms-MY',
    zh: 'zh-CN',
  };
  const fullDate = new Date().toLocaleDateString(localeMap[lang], {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const inProgressBatches = state.batches.filter(
    (b) => b.status === 'In Progress'
  );

  const missingTodayBatches = inProgressBatches.filter((batch) => {
    const hasToday = state.ccpReadings.some(
      (r) =>
        r.batchId === batch.id &&
        (r.capturedAt || r.recordedAt).slice(0, 10) === today
    );
    return !hasToday;
  });

  const totalReadings = state.ccpReadings.length;
  const failedReadings = state.ccpReadings.filter((r) => !r.passed);
  const passedCount = totalReadings - failedReadings.length;
  const passRate =
    totalReadings > 0 ? Math.round((passedCount / totalReadings) * 100) : 100;

  const openNcrs = state.ncrs.filter((n) => n.status !== 'Resolved');

  const attentionItems: {
    id: string;
    severityLabel: string;
    badgeCls: string;
    label: string;
    sub: string;
    page: PageKey;
  }[] = [];

  const warnDays =
    state.factoryConfig?.supplierVerification?.expiryWarningDays ?? 30;

  failedReadings.slice(0, 4).forEach((r) => {
    const cpRule = findCcpCheckpointRule(r.checkpoint, state.factoryConfig);
    attentionItems.push({
      id: `fail-${r.id}`,
      severityLabel: tr(lang, 'fail'),
      badgeCls: 'sl-badge-danger',
      label: `${tr(lang, 'failedCcpPrefix')}: ${r.batchId}`,
      sub: `${cpRule.label} · ${r.measuredValue.toFixed(2)} ${
        cpRule.unit
      } · ${formatDateTime(r.capturedAt || r.recordedAt)}`,
      page: 'log-ccp',
    });
  });

  openNcrs.forEach((n) => {
    attentionItems.push({
      id: `ncr-${n.id}`,
      severityLabel: tr(lang, n.severity),
      badgeCls: 'sl-badge-warning',
      label: `${tr(lang, 'openNcrPrefix')}: ${n.id}`,
      sub: n.title,
      page: 'ncr',
    });
  });

  state.suppliers.forEach((sup) => {
    const d = daysUntil(sup.expiryDate);
    if (sup.status === 'Expired' || d < 0) {
      attentionItems.push({
        id: `sup-exp-${sup.id}`,
        severityLabel: tr(lang, 'Expired'),
        badgeCls: 'sl-badge-danger',
        label: `${tr(lang, 'expiredCertPrefix')}: ${sup.company}`,
        sub: `${sup.certificateRef} · ${sup.expiryDate}`,
        page: 'suppliers',
      });
    } else if (d <= warnDays) {
      attentionItems.push({
        id: `sup-warn-${sup.id}`,
        severityLabel: `${d}d`,
        badgeCls: 'sl-badge-info',
        label: `${tr(lang, 'expiringCertPrefix')}: ${sup.company}`,
        sub: `${sup.certificateRef} · ${sup.expiryDate}`,
        page: 'suppliers',
      });
    }
  });

  const attentionCount =
    failedReadings.length + openNcrs.length + missingTodayBatches.length;

  const latestReadings = [...state.ccpReadings]
    .sort((a, b) =>
      (b.capturedAt || b.recordedAt).localeCompare(a.capturedAt || a.recordedAt)
    )
    .filter((r) => {
      if (!tableFilter.trim()) return true;
      const q = tableFilter.toLowerCase();
      const cpRule = findCcpCheckpointRule(r.checkpoint, state.factoryConfig);
      return (
        r.id.toLowerCase().includes(q) ||
        r.batchId.toLowerCase().includes(q) ||
        cpRule.label.toLowerCase().includes(q) ||
        r.recordedBy.toLowerCase().includes(q)
      );
    })
    .slice(0, 10);

  const handleExportLatest = () => {
    downloadCSV(
      'safelog-latest-ccp.csv',
      [
        'Log ID',
        'Batch ID',
        'Checkpoint',
        'Measured',
        'Status',
        'Recorded By',
        'Time',
      ],
      latestReadings.map((r) => {
        const cpRule = findCcpCheckpointRule(r.checkpoint, state.factoryConfig);
        return [
          r.id,
          r.batchId,
          cpRule.label,
          `${r.measuredValue.toFixed(2)} ${cpRule.unit}`,
          r.passed ? tr(lang, 'pass') : tr(lang, 'fail'),
          r.recordedBy,
          formatDateTime(r.capturedAt || r.recordedAt),
        ];
      })
    );
  };

  const allQuickActions: {
    page: PageKey;
    labelKey: string;
    icon: string;
  }[] = [
    { page: 'log-ccp', labelKey: 'quickLogCcp', icon: 'bi-thermometer-half' },
    {
      page: 'compliance-templates',
      labelKey: 'quickCompliance',
      icon: 'bi-card-checklist',
    },
    {
      page: 'receive-materials',
      labelKey: 'quickReceive',
      icon: 'bi-box-arrow-in-down',
    },
    { page: 'traceability', labelKey: 'quickTrace', icon: 'bi-search' },
    { page: 'reports', labelKey: 'quickReport', icon: 'bi-file-earmark-text' },
  ];
  const quickActions = allQuickActions.filter((a) =>
    canAccessPage(user.role, a.page)
  );

  return (
    <div>
      {/* Header */}
      <div className="sl-page-header d-flex flex-wrap align-items-end justify-content-between gap-2">
        <div>
          <h2>
            {tr(lang, greetingKey)}, {firstName}
          </h2>
          <p className="d-flex flex-wrap align-items-center gap-2">
            <span>{fullDate}</span>
            {state.factoryConfig?.manufacturingCategory && (
              <>
                <span aria-hidden="true">·</span>
                <span>{state.factoryConfig.manufacturingCategory}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            {attentionCount > 0 ? (
              <span style={{ color: 'var(--warn)', fontWeight: 500 }}>
                {attentionCount} {tr(lang, 'itemsNeedAttention')}
              </span>
            ) : (
              <span style={{ color: 'var(--pass)', fontWeight: 500 }}>
                {tr(lang, 'everythingWithinLimits')}
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Blank Cloud Workspace Welcome Banner (when empty) */}
      {workspaceMode === 'cloud' &&
        state.batches.length === 0 &&
        state.ccpReadings.length === 0 &&
        state.complianceRecords.length === 0 &&
        state.materialLots.length === 0 && (
          <div className="sl-alert sl-alert-info mb-3 mb-md-4">
            <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2">
              <div>
                <div className="fw-semibold" style={{ fontSize: '14.5px' }}>
                  <i className="bi bi-stars me-2" />
                  {tr(lang, 'blankWelcomeTitle')}
                </div>
                <div style={{ fontSize: '13.5px' }}>
                  {tr(lang, 'blankWelcomeDesc')}
                </div>
              </div>
              <div className="d-flex flex-wrap gap-2 flex-shrink-0">
                {canAccessPage(user.role, 'products') ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onNavigate('products')}
                  >
                    <i className="bi bi-plus-lg me-1" />
                    {tr(lang, 'addProduct')}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onNavigate('compliance-templates')}
                  >
                    <i className="bi bi-card-checklist me-1" />
                    {tr(lang, 'quickCompliance')}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={onSwitchToDemo}
                >
                  <i className="bi bi-play-circle me-1" />
                  {tr(lang, 'switchToDemoBtn')}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Demo Mode Return Banner (when a cloud subscriber is exploring Demo Mode) */}
      {workspaceMode === 'sample' && hasCloudWorkspace && (
        <div className="sl-alert sl-alert-warning mb-3 mb-md-4">
          <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-2">
            <div style={{ fontSize: '13.5px' }}>
              <i className="bi bi-eye me-2" />
              {tr(lang, 'demoModeBannerText')}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm flex-shrink-0"
              onClick={onSwitchToCloud}
            >
              <i className="bi bi-arrow-left me-1" />
              {tr(lang, 'backToFactoryBtn')}
            </button>
          </div>
        </div>
      )}

      {/* Role-Aware Quick Actions (horizontal scroll row on phone) */}
      {quickActions.length > 0 && (
        <div className="sl-mobile-scroll-row mb-3 mb-md-4">
          {quickActions.map((act, idx) => (
            <button
              key={act.page}
              type="button"
              className={`btn flex-shrink-0 text-nowrap ${
                idx === 0 ? 'btn-primary' : 'btn-outline-primary'
              }`}
              onClick={() => onNavigate(act.page)}
            >
              <i className={`bi ${act.icon} me-2`} />
              {tr(lang, act.labelKey)}
            </button>
          ))}
        </div>
      )}

      {/* Missing entries amber alert */}
      {missingTodayBatches.length > 0 && (
        <div className="sl-alert sl-alert-warning mb-3 mb-md-4" role="alert">
          <div className="fw-semibold mb-1" style={{ fontSize: '14px' }}>
            <i className="bi bi-exclamation-triangle me-2" />
            {tr(lang, 'missingEntriesTitle')}
          </div>
          <div style={{ fontSize: '13.5px' }}>
            {tr(lang, 'missingEntriesDesc')}{' '}
            <span className="mono fw-medium">
              {missingTodayBatches.map((b) => b.id).join(', ')}
            </span>
          </div>
        </div>
      )}

      {/* 4 KPI Cards (2x2 on phone, 4-col on desktop) */}
      <div className="row g-2 g-md-3 mb-3 mb-md-4">
        <div className="col-6 col-xl-3">
          <div className="sl-kpi-card h-100">
            <div className="d-flex align-items-center justify-content-between mb-1 mb-md-2">
              <span
                className="text-truncate"
                style={{ color: 'var(--muted)', fontSize: '12.5px' }}
              >
                {tr(lang, 'kpiBatchesInProgress')}
              </span>
              <i
                className="bi bi-diagram-3 flex-shrink-0"
                style={{ color: 'var(--blue)', fontSize: '15px' }}
              />
            </div>
            <div className="sl-kpi-value">{inProgressBatches.length}</div>
          </div>
        </div>
        <div className="col-6 col-xl-3">
          <div className="sl-kpi-card h-100">
            <div className="d-flex align-items-center justify-content-between mb-1 mb-md-2">
              <span
                className="text-truncate"
                style={{ color: 'var(--muted)', fontSize: '12.5px' }}
              >
                {tr(lang, 'kpiCcpReadings')}
              </span>
              <i
                className="bi bi-thermometer-half flex-shrink-0"
                style={{ color: 'var(--green)', fontSize: '15px' }}
              />
            </div>
            <div className="sl-kpi-value">{totalReadings}</div>
          </div>
        </div>
        <div className="col-6 col-xl-3">
          <div className="sl-kpi-card h-100">
            <div className="d-flex align-items-center justify-content-between mb-1 mb-md-2">
              <span
                className="text-truncate"
                style={{ color: 'var(--muted)', fontSize: '12.5px' }}
              >
                {tr(lang, 'kpiFailedReadings')}
              </span>
              <i
                className="bi bi-x-circle flex-shrink-0"
                style={{
                  color:
                    failedReadings.length > 0 ? 'var(--fail)' : 'var(--green)',
                  fontSize: '15px',
                }}
              />
            </div>
            <div
              className="sl-kpi-value"
              style={{
                color: failedReadings.length > 0 ? 'var(--fail)' : 'var(--ink)',
              }}
            >
              {failedReadings.length}
            </div>
          </div>
        </div>
        <div className="col-6 col-xl-3">
          <div className="sl-kpi-card h-100">
            <div className="d-flex align-items-center justify-content-between mb-1 mb-md-2">
              <span
                className="text-truncate"
                style={{ color: 'var(--muted)', fontSize: '12.5px' }}
              >
                {tr(lang, 'kpiOpenNcrs')}
              </span>
              <i
                className="bi bi-exclamation-diamond flex-shrink-0"
                style={{
                  color: openNcrs.length > 0 ? 'var(--warn)' : 'var(--green)',
                  fontSize: '15px',
                }}
              />
            </div>
            <div
              className="sl-kpi-value"
              style={{
                color: openNcrs.length > 0 ? 'var(--warn)' : 'var(--ink)',
              }}
            >
              {openNcrs.length}
            </div>
          </div>
        </div>
      </div>

      {/* 8 / 4 Columns */}
      <div className="row g-3 mb-3 mb-md-4">
        <div className="col-12 col-lg-8">
          <div className="dashboard-card h-100">
            <div className="d-flex align-items-center justify-content-between gap-2 mb-2 mb-md-3">
              <h5 className="mb-0">{tr(lang, 'needsAttentionTitle')}</h5>
              {attentionItems.length > 3 && (
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm d-md-none"
                  onClick={() => setShowAllAttention((v) => !v)}
                >
                  {showAllAttention
                    ? tr(lang, 'showFewerRows')
                    : `${tr(lang, 'showAllRows')} (${attentionItems.length})`}
                </button>
              )}
            </div>
            {attentionItems.length === 0 ? (
              <p className="mb-0" style={{ color: 'var(--muted)' }}>
                {tr(lang, 'noAttentionItems')}
              </p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {attentionItems.map((item, idx) => {
                  const allowed = canAccessPage(user.role, item.page);
                  const hideOnMobile = !showAllAttention && idx >= 3;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={!allowed}
                      className={`${
                        hideOnMobile ? 'd-none d-md-flex' : 'd-flex'
                      } align-items-center justify-content-between gap-2 p-2 p-md-3 text-start w-100`}
                      style={{
                        backgroundColor: 'var(--panel)',
                        color: 'var(--ink)',
                        border: '1px solid var(--line)',
                        borderRadius: '8px',
                        cursor: allowed ? 'pointer' : 'default',
                      }}
                      onClick={() => allowed && onNavigate(item.page)}
                    >
                      <div className="min-w-0">
                        <div className="fw-medium" style={{ fontSize: '13.5px' }}>
                          {item.label}
                        </div>
                        <div
                          className="mono text-truncate"
                          style={{ fontSize: '12px', color: 'var(--muted)' }}
                        >
                          {item.sub}
                        </div>
                      </div>
                      <span className={`sl-badge ${item.badgeCls} flex-shrink-0`}>
                        {item.severityLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="col-12 col-lg-4">
          <div className="dashboard-card h-100 d-flex flex-row flex-lg-column align-items-center justify-content-between justify-content-lg-center gap-3 text-lg-center">
            <div className="w-100 d-none d-lg-block text-start">
              <h5 className="mb-3">{tr(lang, 'ccpPassRateTitle')}</h5>
            </div>
            <div className="d-lg-none">
              <h5 className="mb-1" style={{ fontSize: '1rem' }}>
                {tr(lang, 'ccpPassRateTitle')}
              </h5>
              <div
                className="mono"
                style={{ color: 'var(--muted)', fontSize: '13px' }}
              >
                {passedCount} {tr(lang, 'passWord')} · {failedReadings.length}{' '}
                {tr(lang, 'failWord')}
              </div>
            </div>
            <div
              className="d-flex align-items-center justify-content-center flex-shrink-0 my-lg-2"
              style={{
                width: '108px',
                height: '108px',
                borderRadius: '50%',
                background: `conic-gradient(var(--green) ${passRate}%, var(--donut-track) 0)`,
              }}
            >
              <div
                className="d-flex flex-column align-items-center justify-content-center"
                style={{
                  width: '82px',
                  height: '82px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--panel)',
                }}
              >
                <span className="mono fw-semibold" style={{ fontSize: '1.25rem' }}>
                  {passRate}%
                </span>
              </div>
            </div>
            <div
              className="mono mt-2 d-none d-lg-block"
              style={{ color: 'var(--muted)', fontSize: '13.5px' }}
            >
              {passedCount} {tr(lang, 'passWord')} · {failedReadings.length}{' '}
              {tr(lang, 'failWord')}
            </div>
          </div>
        </div>
      </div>

      {/* Latest CCP Readings Table */}
      <div className="dashboard-card">
        <TableToolbar
          lang={lang}
          title={tr(lang, 'latestCcpReadingsTitle')}
          filterText={tableFilter}
          onFilterChange={setTableFilter}
          onDownloadCsv={handleExportLatest}
          extraRight={
            latestReadings.length > 4 ? (
              <button
                type="button"
                className="btn btn-outline-primary btn-sm d-md-none"
                onClick={() => setShowAllReadings((v) => !v)}
              >
                {showAllReadings
                  ? tr(lang, 'showFewerRows')
                  : `${tr(lang, 'showAllRows')} (${latestReadings.length})`}
              </button>
            ) : undefined
          }
        />
        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{tr(lang, 'batchLabel').split(' ')[0]}</th>
                <th>{tr(lang, 'checkpointLabel')}</th>
                <th>{tr(lang, 'measuredValueLabel')}</th>
                <th>{tr(lang, 'status')}</th>
                <th>{tr(lang, 'recordedBy')}</th>
                <th>{tr(lang, 'recordedAt')}</th>
              </tr>
            </thead>
            <tbody>
              {latestReadings.length === 0 ? (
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
                latestReadings.map((r, idx) => {
                  const cpRule = findCcpCheckpointRule(
                    r.checkpoint,
                    state.factoryConfig
                  );
                  return (
                    <tr
                      key={r.id}
                      className={
                        !showAllReadings && idx >= 4
                          ? 'd-none d-md-table-row'
                          : ''
                      }
                    >
                      <td className="mono">{r.id}</td>
                      <td className="mono">{r.batchId}</td>
                      <td>{cpRule.label}</td>
                      <td className="mono">
                        {r.measuredValue.toFixed(2)} {cpRule.unit}
                      </td>
                      <td>
                        <span
                          className={`sl-badge ${
                            r.passed ? 'sl-badge-success' : 'sl-badge-danger'
                          }`}
                        >
                          {r.passed ? tr(lang, 'pass') : tr(lang, 'fail')}
                        </span>
                      </td>
                      <td>{r.recordedBy}</td>
                      <td className="mono">
                        {formatDateTime(r.capturedAt || r.recordedAt)}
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
