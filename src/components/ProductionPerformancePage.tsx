import React, { useMemo, useState } from 'react';
import { tr } from '../i18n';
import { AppState, Language } from '../types';
import { downloadCSV } from '../utils/helpers';
import { TableToolbar } from './TableToolbar';

interface ProductionPerformancePageProps {
  lang: Language;
  state: AppState;
}

export const ProductionPerformancePage: React.FC<
  ProductionPerformancePageProps
> = ({ lang, state }) => {
  const [quickFilter, setQuickFilter] = useState('');

  const productMap = useMemo(
    () => new Map(state.products.map((p) => [p.id, p])),
    [state.products]
  );

  const totalBatches = state.batches.length;
  const avgYield = totalBatches
    ? state.batches.reduce((sum, b) => sum + b.yieldPercent, 0) / totalBatches
    : 0;

  const firstPassBatches = state.batches.filter(
    (b) =>
      b.status !== 'Rejected' &&
      b.reworkCount === 0 &&
      b.gates.every((g) => g.status === 'Pending' || g.firstPass)
  ).length;
  const fpyPercent = totalBatches
    ? Math.round((firstPassBatches / totalBatches) * 100)
    : 0;

  const totalRework = state.batches.reduce((s, b) => s + b.reworkCount, 0);
  const rejectedCount = state.batches.filter(
    (b) => b.status === 'Rejected'
  ).length;

  // Avg time between gates
  const gateDurations = state.batches.flatMap((b) =>
    b.gates
      .map((g) => g.durationFromPrevMinutes)
      .filter((d): d is number => typeof d === 'number')
  );
  const avgGateMinutes = gateDurations.length
    ? Math.round(
        gateDurations.reduce((a, b) => a + b, 0) / gateDurations.length
      )
    : 0;

  // Waste by reason
  const wasteByReason = useMemo(() => {
    const map = new Map<string, number>();
    state.batches.forEach((b) => {
      if (b.wasteReason && b.wasteKg) {
        map.set(b.wasteReason, (map.get(b.wasteReason) || 0) + b.wasteKg);
      }
    });
    return Array.from(map.entries()).map(([reason, kg]) => ({ reason, kg }));
  }, [state.batches]);

  const maxWaste = Math.max(...wasteByReason.map((w) => w.kg), 1);

  const filteredBatches = useMemo(() => {
    return state.batches.filter((b) => {
      if (!quickFilter.trim()) return true;
      const q = quickFilter.toLowerCase();
      const prod = productMap.get(b.productId);
      return (
        b.id.toLowerCase().includes(q) ||
        (prod?.name.toLowerCase().includes(q) ?? false) ||
        (b.wasteReason?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [state.batches, productMap, quickFilter]);

  const handleExport = () => {
    downloadCSV(
      'safelog-lean-performance.csv',
      [
        'Batch ID',
        'Product',
        'Status',
        'Yield (%)',
        'First Pass',
        'Rework Count',
        'Waste Reason',
        'Waste (kg)',
      ],
      filteredBatches.map((b) => {
        const fp =
          b.status !== 'Rejected' &&
          b.reworkCount === 0 &&
          b.gates.every((g) => g.status === 'Pending' || g.firstPass);
        return [
          b.id,
          productMap.get(b.productId)?.name || '',
          tr(lang, b.status),
          b.yieldPercent.toFixed(1),
          fp ? 'Yes' : 'No',
          b.reworkCount,
          b.wasteReason || '—',
          b.wasteKg ?? 0,
        ];
      })
    );
  };

  return (
    <div>
      <div className="sl-page-header">
        <h2>{tr(lang, 'performanceTitle')}</h2>
        <p>{tr(lang, 'performanceSubtitle')}</p>
      </div>

      {/* KPI Row */}
      <div className="row g-3 mb-4">
        <div className="col-6 col-xl-2">
          <div className="sl-kpi-card h-100">
            <div style={{ color: 'var(--muted)', fontSize: '13px' }}>
              {tr(lang, 'yieldAvgLabel')}
            </div>
            <div className="sl-kpi-value mt-1">{avgYield.toFixed(1)}%</div>
          </div>
        </div>
        <div className="col-6 col-xl-3">
          <div className="sl-kpi-card h-100">
            <div style={{ color: 'var(--muted)', fontSize: '13px' }}>
              {tr(lang, 'firstPassYieldLabel')}
            </div>
            <div className="sl-kpi-value mt-1">{fpyPercent}%</div>
          </div>
        </div>
        <div className="col-6 col-xl-2">
          <div className="sl-kpi-card h-100">
            <div style={{ color: 'var(--muted)', fontSize: '13px' }}>
              {tr(lang, 'reworkBatchesLabel')}
            </div>
            <div
              className="sl-kpi-value mt-1"
              style={{ color: totalRework > 0 ? 'var(--warn)' : 'var(--ink)' }}
            >
              {totalRework}
            </div>
          </div>
        </div>
        <div className="col-6 col-xl-2">
          <div className="sl-kpi-card h-100">
            <div style={{ color: 'var(--muted)', fontSize: '13px' }}>
              {tr(lang, 'rejectedBatchesLabel')}
            </div>
            <div
              className="sl-kpi-value mt-1"
              style={{ color: rejectedCount > 0 ? 'var(--fail)' : 'var(--ink)' }}
            >
              {rejectedCount}
            </div>
          </div>
        </div>
        <div className="col-12 col-xl-3">
          <div className="sl-kpi-card h-100">
            <div style={{ color: 'var(--muted)', fontSize: '13px' }}>
              {tr(lang, 'avgGateTimeLabel')}
            </div>
            <div className="sl-kpi-value mt-1">{avgGateMinutes} min</div>
          </div>
        </div>
      </div>

      {/* Waste by Reason Bar Chart */}
      <div className="dashboard-card mb-4">
        <h5 className="mb-3">{tr(lang, 'wasteByReasonTitle')}</h5>
        {wasteByReason.length === 0 ? (
          <p className="mb-0" style={{ color: 'var(--muted)' }}>
            {tr(lang, 'noRecordsFound')}
          </p>
        ) : (
          <div className="d-flex flex-column gap-3">
            {wasteByReason.map((item) => {
              const pct = Math.round((item.kg / maxWaste) * 100);
              return (
                <div key={item.reason}>
                  <div className="d-flex justify-content-between mb-1" style={{ fontSize: '14px' }}>
                    <span className="fw-medium">{item.reason}</span>
                    <span className="mono">{item.kg.toFixed(1)} kg</span>
                  </div>
                  <div
                    style={{
                      width: '100%',
                      height: '12px',
                      backgroundColor: 'var(--donut-track)',
                      borderRadius: '4px',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        backgroundColor: 'var(--blue)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="dashboard-card">
        <TableToolbar
          lang={lang}
          title={tr(lang, 'performanceTitle')}
          filterText={quickFilter}
          onFilterChange={setQuickFilter}
          onDownloadCsv={handleExport}
        />
        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>Batch ID</th>
                <th>{tr(lang, 'product')}</th>
                <th>{tr(lang, 'status')}</th>
                <th>{tr(lang, 'yieldAvgLabel')}</th>
                <th>{tr(lang, 'firstPassYieldLabel')}</th>
                <th>{tr(lang, 'reworkBatchesLabel')}</th>
                <th>{tr(lang, 'wasteByReasonTitle')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredBatches.map((b) => {
                const prod = productMap.get(b.productId);
                const fp =
                  b.status !== 'Rejected' &&
                  b.reworkCount === 0 &&
                  b.gates.every((g) => g.status === 'Pending' || g.firstPass);
                return (
                  <tr key={b.id}>
                    <td className="mono">{b.id}</td>
                    <td>{prod?.name || '—'}</td>
                    <td>
                      <span
                        className={`sl-badge ${
                          b.status === 'Completed'
                            ? 'sl-badge-success'
                            : b.status === 'Rejected'
                            ? 'sl-badge-danger'
                            : 'sl-badge-info'
                        }`}
                      >
                        {tr(lang, b.status)}
                      </span>
                    </td>
                    <td className="mono">{b.yieldPercent.toFixed(1)}%</td>
                    <td>
                      <span
                        className={`sl-badge ${
                          fp ? 'sl-badge-success' : 'sl-badge-warning'
                        }`}
                      >
                        {fp ? tr(lang, 'pass') : tr(lang, 'fail')}
                      </span>
                    </td>
                    <td className="mono">{b.reworkCount}</td>
                    <td>
                      {b.wasteReason ? (
                        <span>
                          {b.wasteReason} ({b.wasteKg} kg)
                        </span>
                      ) : (
                        '—'
                      )}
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
