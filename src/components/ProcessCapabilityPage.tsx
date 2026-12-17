import React, { useMemo, useState } from 'react';
import { tr } from '../i18n';
import { AppState, Language } from '../types';
import {
  calculateCapabilityStats,
  downloadCSV,
  formatDateTime,
} from '../utils/helpers';
import { TableToolbar } from './TableToolbar';

interface ProcessCapabilityPageProps {
  lang: Language;
  state: AppState;
}

export const ProcessCapabilityPage: React.FC<ProcessCapabilityPageProps> = ({
  lang,
  state,
}) => {
  const [productId, setProductId] = useState(
    state.products[1]?.id || state.products[0]?.id || ''
  );
  const [quickFilter, setQuickFilter] = useState('');

  const product =
    state.products.find((p) => p.id === productId) || state.products[0];

  const readings = useMemo(() => {
    if (!product) return [];
    return state.qualityReadings
      .filter((r) => r.productId === product.id)
      .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
  }, [state.qualityReadings, product]);

  const lsl = readings[0]?.minLimit ?? 0;
  const usl = readings[0]?.maxLimit ?? 100;
  const paramName = readings[0]?.parameter || '—';

  const stats = useMemo(
    () =>
      calculateCapabilityStats(
        readings.map((r) => r.value),
        lsl,
        usl
      ),
    [readings, lsl, usl]
  );

  const violationMap = useMemo(() => {
    const map = new Map<number, string[]>();
    stats?.ruleViolations.forEach((v) => map.set(v.index, v.reasons));
    return map;
  }, [stats]);

  const filteredRows = useMemo(() => {
    return readings
      .map((r, idx) => ({
        ...r,
        idx,
        violations: violationMap.get(idx) || [],
      }))
      .filter((r) => {
        if (!quickFilter.trim()) return true;
        const q = quickFilter.toLowerCase();
        return (
          r.batchId.toLowerCase().includes(q) ||
          String(r.value).includes(q) ||
          r.violations.join(' ').toLowerCase().includes(q)
        );
      });
  }, [readings, violationMap, quickFilter]);

  const handleExport = () => {
    downloadCSV(
      'safelog-process-capability.csv',
      ['Obs #', 'Time', 'Batch ID', 'Parameter', 'Value', 'Rule Violations'],
      filteredRows.map((r) => [
        r.idx + 1,
        formatDateTime(r.recordedAt),
        r.batchId,
        r.parameter,
        r.value,
        r.violations.join('; ') || 'None',
      ])
    );
  };

  // I-Chart SVG
  const W = 760;
  const H = 260;
  const padL = 52;
  const padR = 24;
  const padT = 20;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const yDomainVals = stats
    ? [...readings.map((r) => r.value), stats.ucl, stats.lcl, usl, lsl]
    : [0, 100];
  const rawMin = Math.min(...yDomainVals);
  const rawMax = Math.max(...yDomainVals);
  const span = Math.max(rawMax - rawMin, 1);
  const yMin = rawMin - span * 0.12;
  const yMax = rawMax + span * 0.12;

  const xPos = (i: number) =>
    readings.length <= 1
      ? padL + plotW / 2
      : padL + (i / (readings.length - 1)) * plotW;
  const yPos = (val: number) =>
    padT + ((yMax - val) / (yMax - yMin)) * plotH;

  return (
    <div>
      <div className="sl-page-header">
        <h2>{tr(lang, 'capabilityTitle')}</h2>
        <p>{tr(lang, 'capabilitySubtitle')}</p>
      </div>

      {/* Product Selector */}
      <div className="dashboard-card mb-4">
        <div className="row g-3 align-items-center">
          <div className="col-12 col-md-5">
            <label className="form-label fw-medium">{tr(lang, 'product')}</label>
            <select
              className="form-select"
              value={product?.id || ''}
              onChange={(e) => setProductId(e.target.value)}
            >
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({tr(lang, p.type)})
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 col-md-7">
            <div style={{ fontSize: '13px', color: 'var(--muted)' }}>
              {tr(lang, 'parameterLabel')} &amp; Spec Limits (LSL / USL)
            </div>
            <div className="mono fw-semibold mt-1">
              {paramName} · LSL: {lsl} · USL: {usl}
            </div>
          </div>
        </div>
      </div>

      {/* KPI Metrics */}
      {stats && (
        <div className="row g-3 mb-4">
          <div className="col-6 col-md-3">
            <div className="sl-kpi-card h-100">
              <div style={{ color: 'var(--muted)', fontSize: '13px' }}>
                {tr(lang, 'cpLabel')}
              </div>
              <div className="sl-kpi-value mt-1">{stats.cp.toFixed(2)}</div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="sl-kpi-card h-100">
              <div style={{ color: 'var(--muted)', fontSize: '13px' }}>
                {tr(lang, 'cpkLabel')}
              </div>
              <div
                className="sl-kpi-value mt-1"
                style={{
                  color:
                    stats.cpk >= 1.33
                      ? 'var(--pass)'
                      : stats.cpk >= 1.0
                      ? 'var(--warn)'
                      : 'var(--fail)',
                }}
              >
                {stats.cpk.toFixed(2)}
              </div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="sl-kpi-card h-100">
              <div style={{ color: 'var(--muted)', fontSize: '13px' }}>
                {tr(lang, 'dpmoLabel')}
              </div>
              <div className="sl-kpi-value mt-1">
                {Math.round(stats.dpmo).toLocaleString()}
              </div>
            </div>
          </div>
          <div className="col-6 col-md-3">
            <div className="sl-kpi-card h-100">
              <div style={{ color: 'var(--muted)', fontSize: '13px' }}>
                {tr(lang, 'sigmaLevelLabel')}
              </div>
              <div className="sl-kpi-value mt-1">
                {stats.sigmaLevel.toFixed(2)}σ
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Individuals Control Chart */}
      <div className="dashboard-card mb-4">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <h5 className="mb-0">Individuals (I) Control Chart — {paramName}</h5>
          {stats && (
            <div className="d-flex flex-wrap gap-3 mono" style={{ fontSize: '12px' }}>
              <span style={{ color: 'var(--green)' }}>
                — {tr(lang, 'meanLabel')}: {stats.mean.toFixed(2)}
              </span>
              <span style={{ color: 'var(--warn)' }}>
                --- {tr(lang, 'uclLabel')}: {stats.ucl.toFixed(2)} /{' '}
                {tr(lang, 'lclLabel')}: {stats.lcl.toFixed(2)}
              </span>
              <span style={{ color: 'var(--fail)' }}>
                ··· USL/LSL: {usl} / {lsl}
              </span>
            </div>
          )}
        </div>

        {!stats ? (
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
              aria-label="Individuals Control Chart"
            >
              {/* USL & LSL */}
              <line
                x1={padL}
                y1={yPos(usl)}
                x2={W - padR}
                y2={yPos(usl)}
                stroke="#A5231B"
                strokeWidth="1.2"
                strokeDasharray="2,3"
              />
              <line
                x1={padL}
                y1={yPos(lsl)}
                x2={W - padR}
                y2={yPos(lsl)}
                stroke="#A5231B"
                strokeWidth="1.2"
                strokeDasharray="2,3"
              />

              {/* UCL & LCL */}
              <line
                x1={padL}
                y1={yPos(stats.ucl)}
                x2={W - padR}
                y2={yPos(stats.ucl)}
                stroke="#8A5A00"
                strokeWidth="1.4"
                strokeDasharray="6,4"
              />
              <line
                x1={padL}
                y1={yPos(stats.lcl)}
                x2={W - padR}
                y2={yPos(stats.lcl)}
                stroke="#8A5A00"
                strokeWidth="1.4"
                strokeDasharray="6,4"
              />

              {/* Mean */}
              <line
                x1={padL}
                y1={yPos(stats.mean)}
                x2={W - padR}
                y2={yPos(stats.mean)}
                stroke="#6A9B33"
                strokeWidth="1.6"
              />

              {/* Y labels */}
              {[stats.ucl, stats.mean, stats.lcl].map((val, idx) => (
                <text
                  key={idx}
                  x={padL - 8}
                  y={yPos(val) + 4}
                  textAnchor="end"
                  fontSize="11"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="var(--chart-axis)"
                >
                  {val.toFixed(1)}
                </text>
              ))}

              {/* Series */}
              <polyline
                fill="none"
                stroke="#1F5FBF"
                strokeWidth="2"
                points={readings
                  .map(
                    (pt, i) =>
                      `${xPos(i).toFixed(1)},${yPos(pt.value).toFixed(1)}`
                  )
                  .join(' ')}
              />

              {readings.map((pt, i) => {
                const isViolation = violationMap.has(i);
                return (
                  <g key={pt.id}>
                    <circle
                      cx={xPos(i)}
                      cy={yPos(pt.value)}
                      r={isViolation ? 6.5 : 4}
                      fill={isViolation ? '#A5231B' : '#1F5FBF'}
                      stroke="var(--panel)"
                      strokeWidth="1.5"
                    />
                    <text
                      x={xPos(i)}
                      y={H - 10}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                      fill="var(--chart-axis)"
                    >
                      #{i + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {/* Rule violations + Table */}
      {stats && stats.ruleViolations.length > 0 && (
        <div className="sl-alert sl-alert-warning mb-4">
          <div className="fw-semibold mb-1">
            {tr(lang, 'ruleViolationsTitle')} ({stats.ruleViolations.length})
          </div>
          <ul className="mb-0 ps-3" style={{ fontSize: '13.5px' }}>
            {stats.ruleViolations.map((v) => (
              <li key={v.index}>
                <span className="mono fw-medium">Obs #{v.index + 1}</span> (
                <span className="mono">{readings[v.index]?.value}</span>):{' '}
                {v.reasons.join(', ')}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="dashboard-card">
        <TableToolbar
          lang={lang}
          title={tr(lang, 'capabilityTitle')}
          filterText={quickFilter}
          onFilterChange={setQuickFilter}
          onDownloadCsv={handleExport}
        />
        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{tr(lang, 'recordedAt')}</th>
                <th>{tr(lang, 'batchLabel').split(' ')[0]}</th>
                <th>{tr(lang, 'measuredValueLabel').split(' ')[0]}</th>
                <th>{tr(lang, 'ruleViolationsTitle')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((r) => (
                <tr key={r.id}>
                  <td className="mono">#{r.idx + 1}</td>
                  <td className="mono">{formatDateTime(r.recordedAt)}</td>
                  <td className="mono">{r.batchId}</td>
                  <td className="mono">
                    {r.value} {r.unit}
                  </td>
                  <td>
                    {r.violations.length === 0 ? (
                      <span className="sl-badge sl-badge-success">
                        {tr(lang, 'pass')}
                      </span>
                    ) : (
                      <span className="sl-badge sl-badge-danger">
                        {r.violations.join('; ')}
                      </span>
                    )}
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
