import React, { useMemo, useState } from 'react';
import { tr } from '../i18n';
import { AppState, Language, User } from '../types';
import { canAccessPage } from '../utils/helpers';

interface TraceabilityPageProps {
  lang: Language;
  user: User;
  state: AppState;
  onOpenReport: (batchId: string) => void;
}

export const TraceabilityPage: React.FC<TraceabilityPageProps> = ({
  lang,
  user,
  state,
  onOpenReport,
}) => {
  const canViewReports = canAccessPage(user.role, 'reports');
  const [query, setQuery] = useState(state.batches[0]?.id || '');

  const productMap = useMemo(
    () => new Map(state.products.map((p) => [p.id, p])),
    [state.products]
  );
  const supplierMap = useMemo(
    () => new Map(state.suppliers.map((s) => [s.id, s])),
    [state.suppliers]
  );
  const lotMap = useMemo(
    () => new Map(state.materialLots.map((l) => [l.id, l])),
    [state.materialLots]
  );

  const q = query.trim().toLowerCase();

  // Forward matches: lot -> batches -> product
  const matchedLots = useMemo(() => {
    if (!q) return [];
    return state.materialLots.filter(
      (l) =>
        l.lotNumber.toLowerCase().includes(q) ||
        l.id.toLowerCase().includes(q) ||
        l.materialName.toLowerCase().includes(q)
    );
  }, [state.materialLots, q]);

  // Backward matches: batch -> lots -> suppliers
  const matchedBatches = useMemo(() => {
    if (!q) return [];
    return state.batches.filter(
      (b) =>
        b.id.toLowerCase().includes(q) ||
        (productMap.get(b.productId)?.name.toLowerCase().includes(q) ?? false)
    );
  }, [state.batches, productMap, q]);

  return (
    <div>
      <div className="sl-page-header">
        <h2>{tr(lang, 'traceTitle')}</h2>
        <p>{tr(lang, 'traceSubtitle')}</p>
      </div>

      {/* Search Card */}
      <div className="dashboard-card mb-4">
        <div className="row g-2 align-items-center">
          <div className="col-12 col-md-8">
            <div className="input-group">
              <span className="input-group-text">
                <i className="bi bi-search" style={{ color: 'var(--muted)' }} />
              </span>
              <input
                type="text"
                className="form-control mono"
                placeholder={tr(lang, 'traceSearchPlaceholder')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
          <div className="col-12 col-md-4 d-flex flex-wrap gap-2">
            {state.batches.slice(0, 2).map((b) => (
              <button
                key={b.id}
                type="button"
                className="btn btn-outline-primary btn-sm mono"
                onClick={() => setQuery(b.id)}
              >
                {b.id}
              </button>
            ))}
            {state.materialLots.slice(0, 1).map((l) => (
              <button
                key={l.id}
                type="button"
                className="btn btn-outline-primary btn-sm mono"
                onClick={() => setQuery(l.lotNumber)}
              >
                {l.lotNumber}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!q ? (
        <div className="dashboard-card text-center py-5" style={{ color: 'var(--muted)' }}>
          {tr(lang, 'noTraceMatch')}
        </div>
      ) : (
        <div className="row g-4">
          {/* Forward Traceability */}
          <div className="col-12 col-lg-6">
            <div className="dashboard-card h-100">
              <h5 className="mb-3">{tr(lang, 'forwardTraceTitle')}</h5>
              {matchedLots.length === 0 ? (
                <p className="mb-0" style={{ color: 'var(--muted)' }}>
                  {tr(lang, 'noRecordsFound')}
                </p>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {matchedLots.map((lot) => {
                    const sup = supplierMap.get(lot.supplierId);
                    const usedInBatches = state.batches.filter((b) =>
                      b.materials.some((m) => m.lotId === lot.id)
                    );
                    return (
                      <div
                        key={lot.id}
                        className="p-3"
                        style={{
                          border: '1px solid var(--line)',
                          borderRadius: '10px',
                        }}
                      >
                        <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                          <div>
                            <div className="mono fw-semibold">
                              {lot.lotNumber} ({lot.id})
                            </div>
                            <div style={{ fontSize: '14px' }}>
                              {lot.materialName} · {sup?.company || ''}
                            </div>
                          </div>
                          <span
                            className={`sl-badge ${
                              lot.decision === 'Accepted'
                                ? 'sl-badge-success'
                                : 'sl-badge-danger'
                            }`}
                          >
                            {tr(lang, lot.decision)}
                          </span>
                        </div>
                        <div
                          className="ps-3 mt-2"
                          style={{ borderLeft: '2px solid var(--line)' }}
                        >
                          {usedInBatches.length === 0 ? (
                            <div
                              style={{
                                fontSize: '13px',
                                color: 'var(--muted)',
                              }}
                            >
                              Not yet linked to any production batch.
                            </div>
                          ) : (
                            usedInBatches.map((b) => {
                              const prod = productMap.get(b.productId);
                              const link = b.materials.find(
                                (m) => m.lotId === lot.id
                              );
                              return (
                                <div
                                  key={b.id}
                                  className="d-flex align-items-center justify-content-between gap-2 py-1"
                                >
                                  <div>
                                    <span className="mono fw-medium">
                                      {b.id}
                                    </span>{' '}
                                    → {prod?.name} ({link?.quantityUsed}{' '}
                                    {lot.unit})
                                  </div>
                                  {canViewReports && (
                                    <button
                                      type="button"
                                      className="btn btn-outline-primary btn-sm"
                                      onClick={() => onOpenReport(b.id)}
                                    >
                                      {tr(lang, 'viewReport')}
                                    </button>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Backward Traceability */}
          <div className="col-12 col-lg-6">
            <div className="dashboard-card h-100">
              <h5 className="mb-3">{tr(lang, 'backwardTraceTitle')}</h5>
              {matchedBatches.length === 0 ? (
                <p className="mb-0" style={{ color: 'var(--muted)' }}>
                  {tr(lang, 'noRecordsFound')}
                </p>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {matchedBatches.map((batch) => {
                    const prod = productMap.get(batch.productId);
                    return (
                      <div
                        key={batch.id}
                        className="p-3"
                        style={{
                          border: '1px solid var(--line)',
                          borderRadius: '10px',
                        }}
                      >
                        <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                          <div>
                            <div className="mono fw-semibold">{batch.id}</div>
                            <div style={{ fontSize: '14px' }}>
                              {prod?.name} · {batch.productionDate}
                            </div>
                          </div>
                          {canViewReports && (
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm"
                              onClick={() => onOpenReport(batch.id)}
                            >
                              {tr(lang, 'viewReport')}
                            </button>
                          )}
                        </div>
                        <div
                          className="ps-3 mt-2"
                          style={{ borderLeft: '2px solid var(--line)' }}
                        >
                          {batch.materials.length === 0 ? (
                            <div
                              style={{
                                fontSize: '13px',
                                color: 'var(--muted)',
                              }}
                            >
                              No linked raw material lots.
                            </div>
                          ) : (
                            batch.materials.map((m, idx) => {
                              const lot = lotMap.get(m.lotId);
                              const sup = lot
                                ? supplierMap.get(lot.supplierId)
                                : undefined;
                              return (
                                <div key={idx} className="py-1" style={{ fontSize: '13.5px' }}>
                                  <span className="mono fw-medium">
                                    {lot?.lotNumber || m.lotId}
                                  </span>{' '}
                                  ({lot?.materialName}, {m.quantityUsed}{' '}
                                  {lot?.unit}) ←{' '}
                                  <span className="fw-medium">
                                    {sup?.company || '—'}
                                  </span>{' '}
                                  <span
                                    className="mono"
                                    style={{
                                      fontSize: '12px',
                                      color: 'var(--muted)',
                                    }}
                                  >
                                    [{sup?.certificateRef}]
                                  </span>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
