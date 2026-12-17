import React, { useMemo, useState } from 'react';
import { tr } from '../i18n';
import { AppState, Language, ProductType } from '../types';
import {
  downloadCSV,
  formatDateTime,
  getProductTypeOptions,
} from '../utils/helpers';
import { TableToolbar } from './TableToolbar';

interface QualityTrendsPageProps {
  lang: Language;
  state: AppState;
}

export const QualityTrendsPage: React.FC<QualityTrendsPageProps> = ({
  lang,
  state,
}) => {
  const productTypes = useMemo(() => getProductTypeOptions(state), [state]);
  const [productTypeFilter, setProductTypeFilter] = useState<'' | ProductType>('');
  const filteredProducts = useMemo(
    () =>
      state.products.filter(
        (p) => !productTypeFilter || p.type === productTypeFilter
      ),
    [state.products, productTypeFilter]
  );

  const [productId, setProductId] = useState(state.products[1]?.id || state.products[0]?.id || '');
  const activeProduct =
    filteredProducts.find((p) => p.id === productId) || filteredProducts[0];

  const availableParameters = useMemo(() => {
    if (!activeProduct) return [];
    const set = new Set(
      state.qualityReadings
        .filter((r) => r.productId === activeProduct.id)
        .map((r) => r.parameter)
    );
    // Also map CCP checkpoints for that product
    return Array.from(set);
  }, [state.qualityReadings, activeProduct]);

  const [selectedParam, setSelectedParam] = useState('');
  const activeParam =
    availableParameters.find((p) => p === selectedParam) ||
    availableParameters[0] ||
    '';

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [quickFilter, setQuickFilter] = useState('');

  const series = useMemo(() => {
    if (!activeProduct || !activeParam) return [];
    return state.qualityReadings
      .filter((r) => {
        if (r.productId !== activeProduct.id || r.parameter !== activeParam)
          return false;
        const d = r.recordedAt.slice(0, 10);
        if (fromDate && d < fromDate) return false;
        if (toDate && d > toDate) return false;
        return true;
      })
      .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  }, [state.qualityReadings, activeProduct, activeParam, fromDate, toDate]);

  const tableRows = useMemo(() => {
    return series.filter((r) => {
      if (!quickFilter.trim()) return true;
      const q = quickFilter.toLowerCase();
      return (
        r.batchId.toLowerCase().includes(q) ||
        r.parameter.toLowerCase().includes(q) ||
        String(r.value).includes(q)
      );
    });
  }, [series, quickFilter]);

  const handleExport = () => {
    downloadCSV(
      'safelog-quality-trends.csv',
      ['Date/Time', 'Product', 'Batch ID', 'Parameter', 'Value', 'Target', 'Min', 'Max', 'Status'],
      tableRows.map((r) => [
        formatDateTime(r.recordedAt),
        activeProduct?.name || '',
        r.batchId,
        r.parameter,
        r.value,
        r.target,
        r.minLimit,
        r.maxLimit,
        r.passed ? tr(lang, 'pass') : tr(lang, 'fail'),
      ])
    );
  };

  // SVG Chart dimensions
  const W = 760;
  const H = 260;
  const padL = 52;
  const padR = 24;
  const padT = 20;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const targetVal = series[0]?.target ?? 0;
  const minLim = series[0]?.minLimit ?? 0;
  const maxLim = series[0]?.maxLimit ?? 100;

  const allY = series.flatMap((s) => [s.value, s.minLimit, s.maxLimit, s.target]);
  const rawMin = allY.length ? Math.min(...allY) : 0;
  const rawMax = allY.length ? Math.max(...allY) : 100;
  const span = Math.max(rawMax - rawMin, 1);
  const yMin = rawMin - span * 0.15;
  const yMax = rawMax + span * 0.15;

  const xPos = (i: number) => {
    if (series.length <= 1) return padL + plotW / 2;
    return padL + (i / (series.length - 1)) * plotW;
  };
  const yPos = (val: number) =>
    padT + ((yMax - val) / (yMax - yMin)) * plotH;

  const polylinePoints = series
    .map((pt, i) => `${xPos(i).toFixed(1)},${yPos(pt.value).toFixed(1)}`)
    .join(' ');

  return (
    <div>
      <div className="sl-page-header">
        <h2>{tr(lang, 'trendsTitle')}</h2>
        <p>{tr(lang, 'trendsSubtitle')}</p>
      </div>

      {/* Selectors & Date Range */}
      <div className="dashboard-card mb-4">
        <div className="row g-3 align-items-end">
          <div className="col-6 col-md-2">
            <label className="form-label small fw-medium mb-1">
              {tr(lang, 'productType')}
            </label>
            <select
              className="form-select form-select-sm"
              value={productTypeFilter}
              onChange={(e) =>
                setProductTypeFilter(e.target.value as '' | ProductType)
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
          <div className="col-6 col-md-3">
            <label className="form-label small fw-medium mb-1">
              {tr(lang, 'product')}
            </label>
            <select
              className="form-select form-select-sm"
              value={activeProduct?.id || ''}
              onChange={(e) => setProductId(e.target.value)}
            >
              {filteredProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 col-md-3">
            <label className="form-label small fw-medium mb-1">
              {tr(lang, 'parameterLabel')}
            </label>
            <select
              className="form-select form-select-sm"
              value={activeParam}
              onChange={(e) => setSelectedParam(e.target.value)}
            >
              {availableParameters.map((param) => (
                <option key={param} value={param}>
                  {param}
                </option>
              ))}
            </select>
          </div>
          <div className="col-6 col-md-2">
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
          <div className="col-6 col-md-2">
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
        </div>
      </div>

      {/* Chart Card */}
      <div className="dashboard-card mb-4">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <h5 className="mb-0">
            {activeProduct?.name} — {activeParam}
          </h5>
          <div className="d-flex flex-wrap gap-3 mono" style={{ fontSize: '12px' }}>
            <span style={{ color: 'var(--green)' }}>
              — {tr(lang, 'targetLineLabel')}: {targetVal}
            </span>
            <span style={{ color: 'var(--fail)' }}>
              --- {tr(lang, 'criticalLimitLabel')}: {minLim} – {maxLim}
            </span>
            <span style={{ color: 'var(--fail)' }}>
              ● {tr(lang, 'failurePointLabel')}
            </span>
          </div>
        </div>

        {series.length === 0 ? (
          <div className="text-center py-5" style={{ color: 'var(--muted)' }}>
            {tr(lang, 'noRecordsFound')}
          </div>
        ) : (
          <div className="w-100 overflow-auto">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-100"
              style={{ minWidth: '520px', maxHeight: '280px' }}
              role="img"
              aria-label="Quality Trend Chart"
            >
              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
                const y = padT + frac * plotH;
                const val = yMax - frac * (yMax - yMin);
                return (
                  <g key={idx}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={W - padR}
                      y2={y}
                      stroke="var(--chart-grid)"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="11"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="var(--chart-axis)"
                    >
                      {val.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {/* Critical limits */}
              <line
                x1={padL}
                y1={yPos(maxLim)}
                x2={W - padR}
                y2={yPos(maxLim)}
                stroke="#A5231B"
                strokeWidth="1.5"
                strokeDasharray="5,4"
              />
              <line
                x1={padL}
                y1={yPos(minLim)}
                x2={W - padR}
                y2={yPos(minLim)}
                stroke="#A5231B"
                strokeWidth="1.5"
                strokeDasharray="5,4"
              />

              {/* Target line */}
              <line
                x1={padL}
                y1={yPos(targetVal)}
                x2={W - padR}
                y2={yPos(targetVal)}
                stroke="#6A9B33"
                strokeWidth="1.5"
              />

              {/* Line series */}
              <polyline
                fill="none"
                stroke="#1F5FBF"
                strokeWidth="2.2"
                points={polylinePoints}
              />

              {/* Data points */}
              {series.map((pt, i) => {
                const cx = xPos(i);
                const cy = yPos(pt.value);
                return (
                  <g key={pt.id}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={pt.passed ? 4.2 : 6}
                      fill={pt.passed ? '#1F5FBF' : '#A5231B'}
                      stroke="var(--panel)"
                      strokeWidth="1.5"
                    />
                    <text
                      x={cx}
                      y={H - 10}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="var(--chart-axis)"
                    >
                      {pt.recordedAt.slice(5, 10)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="dashboard-card">
        <TableToolbar
          lang={lang}
          title={activeParam}
          filterText={quickFilter}
          onFilterChange={setQuickFilter}
          onDownloadCsv={handleExport}
        />
        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>{tr(lang, 'recordedAt')}</th>
                <th>{tr(lang, 'batchLabel').split(' ')[0]}</th>
                <th>{tr(lang, 'parameterLabel')}</th>
                <th>{tr(lang, 'measuredValueLabel').split(' ')[0]}</th>
                <th>{tr(lang, 'targetLabel')}</th>
                <th>{tr(lang, 'limitLabel')}</th>
                <th>{tr(lang, 'status')}</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((r) => (
                <tr key={r.id}>
                  <td className="mono">{formatDateTime(r.recordedAt)}</td>
                  <td className="mono">{r.batchId}</td>
                  <td>{r.parameter}</td>
                  <td className="mono">
                    {r.value} {r.unit}
                  </td>
                  <td className="mono">
                    {r.target} {r.unit}
                  </td>
                  <td className="mono">
                    {r.minLimit} – {r.maxLimit} {r.unit}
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
