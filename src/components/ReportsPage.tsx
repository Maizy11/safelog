import React, { useMemo, useState } from 'react';
import { tr } from '../i18n';
import { AppState, Language, ProductType, User } from '../types';
import {
  findCcpCheckpointRule,
  formatDateTime,
  getProductTypeOptions,
  todayIsoDate,
} from '../utils/helpers';
import { SafeLogLogo } from './SafeLogLogo';

interface ReportsPageProps {
  lang: Language;
  user: User;
  state: AppState;
  initialBatchId?: string;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  lang,
  user,
  state,
  initialBatchId,
}) => {
  const [filterProduct, setFilterProduct] = useState('');
  const [filterProductType, setFilterProductType] = useState<'' | ProductType>('');
  const productTypes = useMemo(() => getProductTypeOptions(state), [state]);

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

  const filteredBatches = useMemo(() => {
    return state.batches.filter((b) => {
      const p = productMap.get(b.productId);
      if (filterProduct && b.productId !== filterProduct) return false;
      if (filterProductType && p?.type !== filterProductType) return false;
      return true;
    });
  }, [state.batches, productMap, filterProduct, filterProductType]);

  const [selectedBatchId, setSelectedBatchId] = useState(
    initialBatchId || state.batches[0]?.id || ''
  );

  const batch =
    filteredBatches.find((b) => b.id === selectedBatchId) ||
    filteredBatches[0] ||
    null;

  const product = batch ? productMap.get(batch.productId) : undefined;
  const batchCcp = batch
    ? state.ccpReadings.filter((r) => r.batchId === batch.id)
    : [];
  const batchChecklists = batch
    ? state.complianceRecords.filter((c) => c.batchId === batch.id)
    : [];
  const batchNcrs = batch
    ? state.ncrs.filter((n) => n.batchId === batch.id)
    : [];

  // Verdict calculation
  const computeVerdict = (): {
    code: 'COMPLIANT' | 'NON-COMPLIANT' | 'INCOMPLETE';
    reason: string;
    alertClass: string;
  } => {
    if (!batch) {
      return {
        code: 'INCOMPLETE',
        reason: tr(lang, 'verdictReasonIncomplete'),
        alertClass: 'sl-alert-warning',
      };
    }

    const hasFailedCcp = batchCcp.some((r) => !r.passed);
    const hasFailedChecklist = batchChecklists.some(
      (c) => c.status === 'Non-Compliant'
    );
    const hasOpenNcr = batchNcrs.some((n) => n.status !== 'Resolved');
    const hasRejectedLot = batch.materials.some((m) => {
      const l = lotMap.get(m.lotId);
      return l?.decision !== 'Accepted';
    });

    if (
      batch.status === 'Rejected' ||
      hasFailedCcp ||
      hasFailedChecklist ||
      hasOpenNcr ||
      hasRejectedLot
    ) {
      return {
        code: 'NON-COMPLIANT',
        reason: tr(lang, 'verdictReasonNonCompliant'),
        alertClass: 'sl-alert-danger',
      };
    }

    if (
      batch.status !== 'Completed' ||
      batchCcp.length === 0 ||
      batchChecklists.length === 0
    ) {
      return {
        code: 'INCOMPLETE',
        reason: tr(lang, 'verdictReasonIncomplete'),
        alertClass: 'sl-alert-warning',
      };
    }

    return {
      code: 'COMPLIANT',
      reason: tr(lang, 'verdictReasonCompliant'),
      alertClass: 'sl-alert-success',
    };
  };

  const verdict = computeVerdict();
  const today = todayIsoDate();
  const reportNumber = batch ? `BCR-${batch.id}-${today.replace(/-/g, '')}` : '—';

  return (
    <div>
      <div className="sl-page-header d-flex flex-wrap align-items-end justify-content-between gap-2 sl-no-print">
        <div>
          <h2>{tr(lang, 'reportsTitle')}</h2>
          <p>{tr(lang, 'reportsSubtitle')}</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => window.print()}
          disabled={!batch}
        >
          <i className="bi bi-printer me-2" />
          {tr(lang, 'printSavePdf')}
        </button>
      </div>

      {/* Controls */}
      <div className="dashboard-card mb-4 sl-no-print">
        <div className="row g-3 align-items-end">
          <div className="col-12 col-md-4">
            <label className="form-label fw-medium">
              {tr(lang, 'selectBatchForReport')}
            </label>
            <select
              className="form-select mono"
              value={batch?.id || ''}
              onChange={(e) => setSelectedBatchId(e.target.value)}
            >
              {filteredBatches.map((b) => {
                const p = productMap.get(b.productId);
                return (
                  <option key={b.id} value={b.id}>
                    {b.id} — {p?.name || ''} ({b.productionDate})
                  </option>
                );
              })}
            </select>
          </div>
          <div className="col-6 col-md-4">
            <label className="form-label fw-medium">{tr(lang, 'product')}</label>
            <select
              className="form-select"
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
          <div className="col-6 col-md-4">
            <label className="form-label fw-medium">
              {tr(lang, 'productType')}
            </label>
            <select
              className="form-select"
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
        </div>
      </div>

      {/* Printable A4 Document */}
      {!batch ? (
        <div className="dashboard-card text-center py-5" style={{ color: 'var(--muted)' }}>
          {tr(lang, 'noRecordsFound')}
        </div>
      ) : (
        <div className="sl-report-paper mx-auto">
          {/* Document Header */}
          <div
            className="d-flex flex-wrap justify-content-between align-items-start gap-3 pb-3 mb-4"
            style={{ borderBottom: '2px solid var(--ink)' }}
          >
            <div className="d-flex align-items-center gap-3">
              <SafeLogLogo size={52} />
              <div>
                <h3 className="h5 mb-0">
                  {user.factoryName || tr(lang, 'appName')}
                </h3>
                <div style={{ fontSize: '13px', color: 'var(--muted)' }}>
                  {tr(lang, 'appSubtitle')}
                  {state.factoryConfig?.manufacturingCategory
                    ? ` · ${state.factoryConfig.manufacturingCategory}`
                    : ''}
                </div>
              </div>
            </div>
            <div className="text-md-end" style={{ fontSize: '13px' }}>
              <div>
                <span style={{ color: 'var(--muted)' }}>
                  {tr(lang, 'reportNo')}:{' '}
                </span>
                <span className="mono fw-semibold">{reportNumber}</span>
              </div>
              <div>
                <span style={{ color: 'var(--muted)' }}>
                  {tr(lang, 'issueDate')}:{' '}
                </span>
                <span className="mono">{today}</span>
              </div>
              <div>
                <span style={{ color: 'var(--muted)' }}>
                  {tr(lang, 'preparedBy')}:{' '}
                </span>
                <span>{user.name}</span>
              </div>
            </div>
          </div>

          {/* Verdict Banner */}
          <div className={`sl-alert ${verdict.alertClass} mb-4`}>
            <div className="mono fw-semibold" style={{ fontSize: '15px' }}>
              {tr(lang, verdict.code)}
            </div>
            <div style={{ fontSize: '14px' }}>{verdict.reason}</div>
          </div>

          {/* 1. Batch Information */}
          <h6 className="fw-semibold mb-2">{tr(lang, 'sec1')}</h6>
          <div className="table-responsive mb-4">
            <table className="table sl-table table-bordered table-sm mb-0" style={{ fontSize: '13.5px' }}>
              <tbody>
                <tr>
                  <th style={{ width: '25%', backgroundColor: 'var(--surface-subtle)' }}>
                    Batch ID
                  </th>
                  <td className="mono" style={{ width: '25%' }}>
                    {batch.id}
                  </td>
                  <th style={{ width: '25%', backgroundColor: 'var(--surface-subtle)' }}>
                    {tr(lang, 'productionDateLabel')}
                  </th>
                  <td className="mono" style={{ width: '25%' }}>
                    {batch.productionDate}
                  </td>
                </tr>
                <tr>
                  <th style={{ backgroundColor: 'var(--surface-subtle)' }}>
                    {tr(lang, 'product')}
                  </th>
                  <td>{product?.name}</td>
                  <th style={{ backgroundColor: 'var(--surface-subtle)' }}>
                    {tr(lang, 'productType')}
                  </th>
                  <td>{product ? tr(lang, product.type) : '—'}</td>
                </tr>
                <tr>
                  <th style={{ backgroundColor: 'var(--surface-subtle)' }}>
                    {tr(lang, 'status')}
                  </th>
                  <td>{tr(lang, batch.status)}</td>
                  <th style={{ backgroundColor: 'var(--surface-subtle)' }}>
                    {tr(lang, 'shelfLifeLabel')}
                  </th>
                  <td className="mono">{product?.shelfLifeMonths} m</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 2. Raw Material Traceability */}
          <h6 className="fw-semibold mb-2">{tr(lang, 'sec2')}</h6>
          <div className="table-responsive mb-4">
            <table className="table sl-table table-bordered table-sm">
              <thead>
                <tr>
                  <th>{tr(lang, 'lotNumberLabel')}</th>
                  <th>{tr(lang, 'materialNameLabel')}</th>
                  <th>{tr(lang, 'supplierLabel')}</th>
                  <th>{tr(lang, 'certRefLabel')}</th>
                  <th>{tr(lang, 'qtyUsedLabel')}</th>
                  <th>{tr(lang, 'decisionLabel')}</th>
                </tr>
              </thead>
              <tbody>
                {batch.materials.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center" style={{ color: 'var(--muted)' }}>
                      —
                    </td>
                  </tr>
                ) : (
                  batch.materials.map((m, idx) => {
                    const lot = lotMap.get(m.lotId);
                    const sup = lot ? supplierMap.get(lot.supplierId) : undefined;
                    return (
                      <tr key={idx}>
                        <td className="mono">{lot?.lotNumber || m.lotId}</td>
                        <td>{lot?.materialName || '—'}</td>
                        <td>{sup?.company || '—'}</td>
                        <td className="mono">{sup?.certificateRef || '—'}</td>
                        <td className="mono">
                          {m.quantityUsed} {lot?.unit || ''}
                        </td>
                        <td>{lot ? tr(lang, lot.decision) : '—'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* 3. CCP Monitoring */}
          <h6 className="fw-semibold mb-2">{tr(lang, 'sec3')}</h6>
          <div className="table-responsive mb-4">
            <table className="table sl-table table-bordered table-sm">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>{tr(lang, 'checkpointLabel')}</th>
                  <th>{tr(lang, 'limitLabel')}</th>
                  <th>{tr(lang, 'measuredValueLabel')}</th>
                  <th>{tr(lang, 'status')}</th>
                  <th>{tr(lang, 'recordedAt')}</th>
                </tr>
              </thead>
              <tbody>
                {batchCcp.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center" style={{ color: 'var(--muted)' }}>
                      —
                    </td>
                  </tr>
                ) : (
                  batchCcp.map((r) => {
                    const rule = findCcpCheckpointRule(
                      r.checkpoint,
                      state.factoryConfig
                    );
                    const sym = rule.direction === 'lte' ? '≤' : '≥';
                    return (
                      <tr key={r.id}>
                        <td className="mono">{r.id}</td>
                        <td>{rule.label}</td>
                        <td className="mono">
                          {sym} {rule.limit} {rule.unit}
                        </td>
                        <td className="mono">
                          {r.measuredValue.toFixed(2)} {rule.unit}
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

          {/* 4. Halal, MeSTI & HACCP Checklists */}
          <h6 className="fw-semibold mb-2">{tr(lang, 'sec4')}</h6>
          <div className="table-responsive mb-4">
            <table className="table sl-table table-bordered table-sm">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>{tr(lang, 'standardLabel')}</th>
                  <th>{tr(lang, 'passedCountLabel')}</th>
                  <th>{tr(lang, 'status')}</th>
                  <th>{tr(lang, 'notes')}</th>
                  <th>{tr(lang, 'recordedBy')}</th>
                </tr>
              </thead>
              <tbody>
                {batchChecklists.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center" style={{ color: 'var(--muted)' }}>
                      —
                    </td>
                  </tr>
                ) : (
                  batchChecklists.map((c) => (
                    <tr key={c.id}>
                      <td className="mono">{c.id}</td>
                      <td>{c.standard}</td>
                      <td className="mono">
                        {c.passedCount}/{c.applicableCount}
                      </td>
                      <td>{tr(lang, c.status)}</td>
                      <td>{c.notes || '—'}</td>
                      <td>{c.submittedBy}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* 5. Audit Findings & NCRs */}
          <h6 className="fw-semibold mb-2">{tr(lang, 'sec5')}</h6>
          <div className="table-responsive mb-4">
            <table className="table sl-table table-bordered table-sm">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>{tr(lang, 'ncrTitleLabel')}</th>
                  <th>{tr(lang, 'severityLabel')}</th>
                  <th>{tr(lang, 'correctiveActionLabel')}</th>
                  <th>{tr(lang, 'status')}</th>
                </tr>
              </thead>
              <tbody>
                {batchNcrs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center" style={{ color: 'var(--muted)' }}>
                      —
                    </td>
                  </tr>
                ) : (
                  batchNcrs.map((n) => (
                    <tr key={n.id}>
                      <td className="mono">{n.id}</td>
                      <td>{n.title}</td>
                      <td>{tr(lang, n.severity)}</td>
                      <td>{n.correctiveAction}</td>
                      <td>{tr(lang, n.status)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* 6. Conclusion & Remarks */}
          <h6 className="fw-semibold mb-2">{tr(lang, 'sec6')}</h6>
          <div
            className="p-3 mb-4"
            style={{
              border: '1px solid var(--line)',
              borderRadius: '6px',
              fontSize: '13.5px',
            }}
          >
            {verdict.reason}
          </div>

          {/* 7. Authorisation */}
          <h6 className="fw-semibold mb-3">{tr(lang, 'sec7')}</h6>
          <div className="row g-3 mb-4">
            <div className="col-12 col-md-4">
              <div className="p-3" style={{ border: '1px solid var(--line)', borderRadius: '6px' }}>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                  {tr(lang, 'preparedBy')}
                </div>
                <div className="fw-medium mb-4">{user.name}</div>
                <div
                  className="pt-2"
                  style={{
                    borderTop: '1px solid var(--ink)',
                    fontSize: '12px',
                    color: 'var(--muted)',
                  }}
                >
                  {tr(lang, 'signatureLine')}
                </div>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="p-3" style={{ border: '1px solid var(--line)', borderRadius: '6px' }}>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                  {tr(lang, 'reviewedBy')}
                </div>
                <div className="fw-medium mb-4">QA/QC Manager</div>
                <div
                  className="pt-2"
                  style={{
                    borderTop: '1px solid var(--ink)',
                    fontSize: '12px',
                    color: 'var(--muted)',
                  }}
                >
                  {tr(lang, 'signatureLine')}
                </div>
              </div>
            </div>
            <div className="col-12 col-md-4">
              <div className="p-3" style={{ border: '1px solid var(--line)', borderRadius: '6px' }}>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                  {tr(lang, 'approvedBy')}
                </div>
                <div className="fw-medium mb-4">Top Management / Lead Auditor</div>
                <div
                  className="pt-2"
                  style={{
                    borderTop: '1px solid var(--ink)',
                    fontSize: '12px',
                    color: 'var(--muted)',
                  }}
                >
                  {tr(lang, 'signatureLine')}
                </div>
              </div>
            </div>
          </div>

          {/* Footer Disclaimer */}
          <div
            className="pt-3 text-center"
            style={{
              borderTop: '1px solid var(--line)',
              fontSize: '12px',
              color: 'var(--muted)',
            }}
          >
            {tr(lang, 'reportFooterDisclaimer')}
          </div>
        </div>
      )}
    </div>
  );
};
