import React, { useMemo, useState } from 'react';
import { tr } from '../i18n';
import {
  AppState,
  CcpCheckpointKey,
  Language,
  ProductType,
  User,
} from '../types';
import {
  canCreateProductionRecords,
  downloadCSV,
  evaluateCcpWithConfig,
  findCcpCheckpointRule,
  formatDateTime,
  getCcpCheckpoints,
  getProductTypeOptions,
} from '../utils/helpers';
import { TableToolbar } from './TableToolbar';

interface LogCcpPageProps {
  lang: Language;
  user: User;
  state: AppState;
  onAddCcpReading: (payload: {
    batchId: string;
    checkpoint: CcpCheckpointKey;
    measuredValue: number;
    passed: boolean;
  }) => void;
}

export const LogCcpPage: React.FC<LogCcpPageProps> = ({
  lang,
  user,
  state,
  onAddCcpReading,
}) => {
  const canCreate = canCreateProductionRecords(user.role);
  const inProgressBatches = state.batches.filter(
    (b) => b.status === 'In Progress'
  );
  const configuredCheckpoints = useMemo(
    () => getCcpCheckpoints(state.factoryConfig),
    [state.factoryConfig]
  );
  const productTypes = useMemo(() => getProductTypeOptions(state), [state]);

  const [batchId, setBatchId] = useState(inProgressBatches[0]?.id || '');
  const [checkpoint, setCheckpoint] = useState<CcpCheckpointKey>(
    () => configuredCheckpoints[0]?.key || 'cooking_core'
  );
  const [measuredStr, setMeasuredStr] = useState('');
  const [formError, setFormError] = useState('');
  const [mobileTab, setMobileTab] = useState<'form' | 'list'>(
    canCreate ? 'form' : 'list'
  );
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Filters
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [filterBatch, setFilterBatch] = useState('');
  const [filterCheckpoint, setFilterCheckpoint] = useState('');
  const [filterProduct, setFilterProduct] = useState('');
  const [filterProductType, setFilterProductType] = useState<'' | ProductType>('');
  const [appliedFilters, setAppliedFilters] = useState({
    fromDate: '',
    toDate: '',
    batchId: '',
    checkpoint: '',
    productId: '',
    productType: '' as '' | ProductType,
  });
  const [quickFilter, setQuickFilter] = useState('');

  const activeCheckpointKey = configuredCheckpoints.some(
    (c) => c.key === checkpoint
  )
    ? checkpoint
    : configuredCheckpoints[0]?.key || checkpoint;
  const rule = findCcpCheckpointRule(activeCheckpointKey, state.factoryConfig);
  const parsedVal = parseFloat(measuredStr);
  const hasValidNum = measuredStr.trim() !== '' && !Number.isNaN(parsedVal);
  const autoPassed = hasValidNum
    ? evaluateCcpWithConfig(activeCheckpointKey, parsedVal, state.factoryConfig)
    : null;

  const hasSearchFilter = Boolean(
    appliedFilters.fromDate ||
      appliedFilters.toDate ||
      appliedFilters.batchId ||
      appliedFilters.checkpoint ||
      appliedFilters.productId ||
      appliedFilters.productType
  );

  const batchMap = useMemo(() => {
    const map = new Map(state.batches.map((b) => [b.id, b]));
    return map;
  }, [state.batches]);

  const productMap = useMemo(() => {
    const map = new Map(state.products.map((p) => [p.id, p]));
    return map;
  }, [state.products]);

  const filteredReadings = useMemo(() => {
    const sorted = [...state.ccpReadings].sort((a, b) =>
      (b.capturedAt || b.recordedAt).localeCompare(a.capturedAt || a.recordedAt)
    );
    const matches = sorted.filter((r) => {
      const recDate = (r.capturedAt || r.recordedAt).slice(0, 10);
      if (appliedFilters.fromDate && recDate < appliedFilters.fromDate)
        return false;
      if (appliedFilters.toDate && recDate > appliedFilters.toDate)
        return false;
      if (appliedFilters.batchId && r.batchId !== appliedFilters.batchId)
        return false;
      if (
        appliedFilters.checkpoint &&
        r.checkpoint !== appliedFilters.checkpoint
      )
        return false;
      const batch = batchMap.get(r.batchId);
      const prod = batch ? productMap.get(batch.productId) : undefined;
      if (appliedFilters.productId && batch?.productId !== appliedFilters.productId)
        return false;
      if (
        appliedFilters.productType &&
        prod?.type !== appliedFilters.productType
      )
        return false;
      if (quickFilter.trim()) {
        const q = quickFilter.toLowerCase();
        const cpName = findCcpCheckpointRule(
          r.checkpoint,
          state.factoryConfig
        ).label.toLowerCase();
        const prodName = prod?.name.toLowerCase() || '';
        if (
          !r.id.toLowerCase().includes(q) &&
          !r.batchId.toLowerCase().includes(q) &&
          !cpName.includes(q) &&
          !prodName.includes(q) &&
          !r.recordedBy.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
    return hasSearchFilter ? matches : matches.slice(0, 50);
  }, [
    state.ccpReadings,
    state.factoryConfig,
    appliedFilters,
    quickFilter,
    hasSearchFilter,
    batchMap,
    productMap,
  ]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!batchId) {
      setFormError(tr(lang, 'ccpNoInProgress'));
      return;
    }
    if (!hasValidNum) {
      setFormError(tr(lang, 'ccpValueInvalid'));
      return;
    }
    const rounded = Number(parsedVal.toFixed(2));
    const passed = evaluateCcpWithConfig(
      activeCheckpointKey,
      rounded,
      state.factoryConfig
    );
    onAddCcpReading({
      batchId,
      checkpoint: activeCheckpointKey,
      measuredValue: rounded,
      passed,
    });
    setMeasuredStr('');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedFilters({
      fromDate,
      toDate,
      batchId: filterBatch,
      checkpoint: filterCheckpoint,
      productId: filterProduct,
      productType: filterProductType,
    });
  };

  const handleClear = () => {
    setFromDate('');
    setToDate('');
    setFilterBatch('');
    setFilterCheckpoint('');
    setFilterProduct('');
    setFilterProductType('');
    setAppliedFilters({
      fromDate: '',
      toDate: '',
      batchId: '',
      checkpoint: '',
      productId: '',
      productType: '',
    });
  };

  const handleExport = () => {
    downloadCSV(
      'safelog-ccp-readings.csv',
      [
        'Log ID',
        'Batch ID',
        'Product',
        'Checkpoint',
        'Measured Value',
        'Limit',
        'Status',
        'Recorded By',
        'Recorded Time',
      ],
      filteredReadings.map((r) => {
        const b = batchMap.get(r.batchId);
        const p = b ? productMap.get(b.productId) : undefined;
        const cpRule = findCcpCheckpointRule(r.checkpoint, state.factoryConfig);
        const sym = cpRule.direction === 'lte' ? '≤' : '≥';
        return [
          r.id,
          r.batchId,
          p?.name || '—',
          cpRule.label,
          `${r.measuredValue.toFixed(2)} ${cpRule.unit}`,
          `${sym} ${cpRule.limit} ${cpRule.unit}`,
          r.passed ? tr(lang, 'pass') : tr(lang, 'fail'),
          r.recordedBy,
          formatDateTime(r.capturedAt || r.recordedAt),
        ];
      })
    );
  };

  return (
    <div>
      <div className="sl-page-header">
        <h2>{tr(lang, 'ccpTitle')}</h2>
        <p>{tr(lang, 'ccpSubtitle')}</p>
      </div>

      {canCreate && (
        <div className="sl-mobile-tabs d-md-none">
          <button
            type="button"
            className={`sl-mobile-tab-btn ${mobileTab === 'form' ? 'active' : ''}`}
            onClick={() => setMobileTab('form')}
          >
            {tr(lang, 'tabNewEntry')}
          </button>
          <button
            type="button"
            className={`sl-mobile-tab-btn ${mobileTab === 'list' ? 'active' : ''}`}
            onClick={() => setMobileTab('list')}
          >
            {tr(lang, 'tabRecords')} ({filteredReadings.length})
          </button>
        </div>
      )}

      {/* Form or Read-only Alert */}
      <div
        className={`dashboard-card mb-3 mb-md-4 ${
          canCreate && mobileTab !== 'form' ? 'd-none d-md-block' : ''
        }`}
      >
        {!canCreate ? (
          <div className="sl-alert sl-alert-info mb-0">
            <i className="bi bi-info-circle me-2" />
            {tr(lang, 'readOnlyAlert')}
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {formError && (
              <div className="sl-alert sl-alert-danger mb-3" role="alert">
                {formError}
              </div>
            )}
            <div className="row g-3 align-items-end">
              <div className="col-12 col-md-6 col-xl-4">
                <label className="form-label fw-medium" htmlFor="ccp-batch">
                  {tr(lang, 'batchLabel')}
                </label>
                <select
                  id="ccp-batch"
                  className="form-select mono"
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                >
                  {inProgressBatches.length === 0 && (
                    <option value="">{tr(lang, 'ccpNoInProgress')}</option>
                  )}
                  {inProgressBatches.map((b) => {
                    const p = productMap.get(b.productId);
                    return (
                      <option key={b.id} value={b.id}>
                        {b.id} — {p?.name || ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="col-12 col-md-6 col-xl-3">
                <label className="form-label fw-medium" htmlFor="ccp-checkpoint">
                  {tr(lang, 'checkpointLabel')}
                </label>
                <select
                  id="ccp-checkpoint"
                  className="form-select"
                  value={activeCheckpointKey}
                  onChange={(e) =>
                    setCheckpoint(e.target.value as CcpCheckpointKey)
                  }
                >
                  {configuredCheckpoints.map((cp) => (
                    <option key={cp.key} value={cp.key}>
                      {cp.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-12 col-sm-6 col-md-5 col-xl-2">
                <label className="form-label fw-medium" htmlFor="ccp-value">
                  {tr(lang, 'measuredValueLabel').replace('°C', rule.unit)}
                </label>
                <input
                  id="ccp-value"
                  type="number"
                  step="0.01"
                  className="form-control mono"
                  placeholder="0.00"
                  value={measuredStr}
                  onChange={(e) => setMeasuredStr(e.target.value)}
                />
              </div>

              <div className="col-12 col-sm-6 col-md-7 col-xl-3 d-flex align-items-center justify-content-between gap-2">
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                    {tr(lang, 'autoResultLabel')}
                  </div>
                  {autoPassed === null ? (
                    <span className="sl-badge sl-badge-secondary">—</span>
                  ) : (
                    <span
                      className={`sl-badge ${
                        autoPassed ? 'sl-badge-success' : 'sl-badge-danger'
                      }`}
                    >
                      {autoPassed ? tr(lang, 'pass') : tr(lang, 'fail')}
                    </span>
                  )}
                </div>
                <button type="submit" className="btn btn-primary px-4">
                  {tr(lang, 'save')}
                </button>
              </div>
            </div>

            <div
              className="mt-3 d-flex flex-wrap gap-3 mono"
              style={{ fontSize: '12.5px', color: 'var(--muted)' }}
            >
              <span>
                {tr(lang, 'targetLabel')}: {rule.target} {rule.unit}
              </span>
              <span>
                {tr(lang, 'limitLabel')}:{' '}
                {rule.direction === 'lte' ? '≤' : '≥'} {rule.limit} {rule.unit}
              </span>
              <span>
                <i className="bi bi-clock me-1" />
                {tr(lang, 'recordedAt')}: {tr(lang, 'timeAutoLocked')}
              </span>
            </div>
          </form>
        )}
      </div>

      {/* Filter Bar (collapsible on mobile list view) */}
      <div
        className={`dashboard-card mb-3 mb-md-4 ${
          mobileTab !== 'list'
            ? 'd-none d-md-block'
            : showMobileFilters
            ? ''
            : 'd-none d-md-block'
        }`}
      >
        <form onSubmit={handleSearch} className="row g-2 align-items-end">
          <div className="col-6 col-md-4 col-xl-2">
            <label className="form-label small fw-medium mb-1">
              {tr(lang, 'fromDate')}
            </label>
            <input
              type="date"
              className="form-control form-control-sm"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-4 col-xl-2">
            <label className="form-label small fw-medium mb-1">
              {tr(lang, 'toDate')}
            </label>
            <input
              type="date"
              className="form-control form-control-sm"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-4 col-xl-2">
            <label className="form-label small fw-medium mb-1">
              {tr(lang, 'batchLabel').split(' ')[0]}
            </label>
            <select
              className="form-select form-select-sm mono"
              value={filterBatch}
              onChange={(e) => setFilterBatch(e.target.value)}
            >
              <option value="">{tr(lang, 'all')}</option>
              {state.batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.id}
                </option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-4 col-xl-2">
            <label className="form-label small fw-medium mb-1">
              {tr(lang, 'checkpointLabel')}
            </label>
            <select
              className="form-select form-select-sm"
              value={filterCheckpoint}
              onChange={(e) => setFilterCheckpoint(e.target.value)}
            >
              <option value="">{tr(lang, 'all')}</option>
              {configuredCheckpoints.map((cp) => (
                <option key={cp.key} value={cp.key}>
                  {cp.label}
                </option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-4 col-xl-2">
            <label className="form-label small fw-medium mb-1">
              {tr(lang, 'product')}
            </label>
            <select
              className="form-select form-select-sm"
              value={filterProduct}
              onChange={(e) => setFilterProduct(e.target.value)}
            >
              <option value="">{tr(lang, 'all')}</option>
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-4 col-xl-2">
            <label className="form-label small fw-medium mb-1">
              {tr(lang, 'productType')}
            </label>
            <select
              className="form-select form-select-sm"
              value={filterProductType}
              onChange={(e) =>
                setFilterProductType(e.target.value as '' | ProductType)
              }
            >
              <option value="">{tr(lang, 'all')}</option>
              {productTypes.map((pt) => (
                <option key={pt} value={pt}>
                  {tr(lang, pt)}
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 d-flex gap-2 mt-2">
            <button type="submit" className="btn btn-primary btn-sm">
              {tr(lang, 'search')}
            </button>
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              onClick={handleClear}
            >
              {tr(lang, 'clear')}
            </button>
          </div>
        </form>
      </div>

      {/* Table */}
      <div
        className={`dashboard-card ${
          mobileTab !== 'list' ? 'd-none d-md-block' : ''
        }`}
      >
        <TableToolbar
          lang={lang}
          title={tr(lang, 'kpiCcpReadings')}
          filterText={quickFilter}
          onFilterChange={setQuickFilter}
          onDownloadCsv={handleExport}
          extraRight={
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className="btn btn-outline-primary btn-sm d-md-none"
                onClick={() => setShowMobileFilters((v) => !v)}
              >
                <i className="bi bi-funnel me-1" />
                {tr(lang, 'filtersToggle')}
              </button>
              <span
                className="d-none d-md-inline"
                style={{ fontSize: '12.5px', color: 'var(--muted)' }}
              >
                {tr(lang, 'ccpTableNote')}
              </span>
            </div>
          }
        />

        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{tr(lang, 'batchLabel').split(' ')[0]}</th>
                <th>{tr(lang, 'product')}</th>
                <th>{tr(lang, 'checkpointLabel')}</th>
                <th>{tr(lang, 'measuredValueLabel')}</th>
                <th>{tr(lang, 'limitLabel')}</th>
                <th>{tr(lang, 'status')}</th>
                <th>{tr(lang, 'recordedBy')}</th>
                <th>{tr(lang, 'recordedAt')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredReadings.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="text-center py-4"
                    style={{ color: 'var(--muted)' }}
                  >
                    {tr(lang, 'noRecordsFound')}
                  </td>
                </tr>
              ) : (
                filteredReadings.map((r) => {
                  const batch = batchMap.get(r.batchId);
                  const prod = batch
                    ? productMap.get(batch.productId)
                    : undefined;
                  const cpRule = findCcpCheckpointRule(
                    r.checkpoint,
                    state.factoryConfig
                  );
                  const sym = cpRule.direction === 'lte' ? '≤' : '≥';
                  return (
                    <tr key={r.id}>
                      <td className="mono">{r.id}</td>
                      <td className="mono">{r.batchId}</td>
                      <td>{prod?.name || '—'}</td>
                      <td>{cpRule.label}</td>
                      <td className="mono">
                        {r.measuredValue.toFixed(2)} {cpRule.unit}
                      </td>
                      <td className="mono">
                        {sym} {cpRule.limit} {cpRule.unit}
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
