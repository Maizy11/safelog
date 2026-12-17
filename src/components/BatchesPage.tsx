import React, { useMemo, useState } from 'react';
import { tr } from '../i18n';
import {
  AppState,
  BatchMaterialLink,
  BatchStatus,
  Language,
  ProductType,
  User,
} from '../types';
import {
  canAccessPage,
  canCreateProductionRecords,
  downloadCSV,
  getBatchGateProgress,
  todayIsoDate,
} from '../utils/helpers';
import { TableToolbar } from './TableToolbar';

interface BatchesPageProps {
  lang: Language;
  user: User;
  state: AppState;
  onCreateBatch: (payload: {
    productId: string;
    productionDate: string;
    status: BatchStatus;
    materials: BatchMaterialLink[];
  }) => void;
  onUpdateBatchStatus: (batchId: string, status: BatchStatus) => void;
  onLinkMaterialToBatch: (batchId: string, lotId: string, qty: number) => void;
  onOpenReport: (batchId: string) => void;
}

export const BatchesPage: React.FC<BatchesPageProps> = ({
  lang,
  user,
  state,
  onCreateBatch,
  onUpdateBatchStatus,
  onLinkMaterialToBatch,
  onOpenReport,
}) => {
  const canCreate = canCreateProductionRecords(user.role);
  const canViewReports = canAccessPage(user.role, 'reports');

  const [productId, setProductId] = useState(state.products[0]?.id || '');
  const [productionDate, setProductionDate] = useState(todayIsoDate());
  const [status, setStatus] = useState<BatchStatus>('In Progress');
  const [pendingLinks, setPendingLinks] = useState<BatchMaterialLink[]>([]);
  const [selectedLotId, setSelectedLotId] = useState('');
  const [qtyStr, setQtyStr] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [mobileTab, setMobileTab] = useState<'form' | 'list'>(
    canCreate ? 'form' : 'list'
  );

  // Quick link on existing batch
  const [linkModalBatchId, setLinkModalBatchId] = useState<string | null>(null);
  const [modalLotId, setModalLotId] = useState('');
  const [modalQtyStr, setModalQtyStr] = useState('');
  const [modalErr, setModalErr] = useState('');

  // Filters
  const [filterProduct, setFilterProduct] = useState('');
  const [filterProductType, setFilterProductType] = useState<'' | ProductType>('');
  const [quickFilter, setQuickFilter] = useState('');

  const productMap = useMemo(
    () => new Map(state.products.map((p) => [p.id, p])),
    [state.products]
  );

  // Only accepted lots with remaining stock
  const acceptedLots = useMemo(
    () =>
      state.materialLots.filter(
        (l) => l.decision === 'Accepted' && l.receivedQty - l.usedQty > 0
      ),
    [state.materialLots]
  );

  const lotMap = useMemo(
    () => new Map(state.materialLots.map((l) => [l.id, l])),
    [state.materialLots]
  );

  const getRemainingForPending = (lotId: string) => {
    const lot = lotMap.get(lotId);
    if (!lot) return 0;
    const alreadyPending = pendingLinks
      .filter((x) => x.lotId === lotId)
      .reduce((sum, x) => sum + x.quantityUsed, 0);
    return lot.receivedQty - lot.usedQty - alreadyPending;
  };

  const handleAddPendingLink = () => {
    setErrorMsg('');
    if (!selectedLotId || !qtyStr || Number(qtyStr) <= 0) {
      setErrorMsg(tr(lang, 'requiredField'));
      return;
    }
    const qty = Number(qtyStr);
    if (qty > getRemainingForPending(selectedLotId)) {
      setErrorMsg(tr(lang, 'errInsufficientStock'));
      return;
    }
    setPendingLinks((prev) => [...prev, { lotId: selectedLotId, quantityUsed: qty }]);
    setQtyStr('');
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!productId || !productionDate) {
      setErrorMsg(tr(lang, 'requiredField'));
      return;
    }
    onCreateBatch({
      productId,
      productionDate,
      status,
      materials: pendingLinks,
    });
    setPendingLinks([]);
  };

  const handleModalLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setModalErr('');
    if (!linkModalBatchId || !modalLotId || !modalQtyStr || Number(modalQtyStr) <= 0) {
      setModalErr(tr(lang, 'requiredField'));
      return;
    }
    const lot = lotMap.get(modalLotId);
    const qty = Number(modalQtyStr);
    if (!lot || qty > lot.receivedQty - lot.usedQty) {
      setModalErr(tr(lang, 'errInsufficientStock'));
      return;
    }
    onLinkMaterialToBatch(linkModalBatchId, modalLotId, qty);
    setLinkModalBatchId(null);
    setModalQtyStr('');
  };

  const filteredBatches = useMemo(() => {
    return state.batches.filter((b) => {
      const prod = productMap.get(b.productId);
      if (filterProduct && b.productId !== filterProduct) return false;
      if (filterProductType && prod?.type !== filterProductType) return false;
      if (quickFilter.trim()) {
        const q = quickFilter.toLowerCase();
        if (
          !b.id.toLowerCase().includes(q) &&
          !(prod?.name.toLowerCase().includes(q) ?? false) &&
          !b.status.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [state.batches, productMap, filterProduct, filterProductType, quickFilter]);

  const handleExport = () => {
    downloadCSV(
      'safelog-batches.csv',
      ['Batch ID', 'Product', 'Type', 'Production Date', 'Status', 'Gate Progress'],
      filteredBatches.map((b) => {
        const p = productMap.get(b.productId);
        const gp = getBatchGateProgress(b);
        return [
          b.id,
          p?.name || '',
          p?.type || '',
          b.productionDate,
          tr(lang, b.status),
          `${gp.completed}/${gp.total}`,
        ];
      })
    );
  };

  const statusBadgeClass = (s: BatchStatus) => {
    if (s === 'Completed') return 'sl-badge-success';
    if (s === 'In Progress') return 'sl-badge-info';
    if (s === 'On Hold') return 'sl-badge-warning';
    return 'sl-badge-danger';
  };

  return (
    <div>
      <div className="sl-page-header">
        <h2>{tr(lang, 'batchesTitle')}</h2>
        <p>{tr(lang, 'batchesSubtitle')}</p>
      </div>

      {canCreate && (
        <div className="sl-mobile-tabs d-md-none">
          <button
            type="button"
            className={`sl-mobile-tab-btn ${mobileTab === 'form' ? 'active' : ''}`}
            onClick={() => setMobileTab('form')}
          >
            {tr(lang, 'createBatch')}
          </button>
          <button
            type="button"
            className={`sl-mobile-tab-btn ${mobileTab === 'list' ? 'active' : ''}`}
            onClick={() => setMobileTab('list')}
          >
            {tr(lang, 'tabRecords')} ({filteredBatches.length})
          </button>
        </div>
      )}

      {/* Create Batch Form */}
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
          <form onSubmit={handleCreateSubmit} noValidate>
            <h5 className="mb-3">{tr(lang, 'createBatch')}</h5>
            {errorMsg && (
              <div className="sl-alert sl-alert-danger mb-3" role="alert">
                {errorMsg}
              </div>
            )}
            <div className="row g-3 mb-3">
              <div className="col-12 col-md-4">
                <label className="form-label fw-medium">
                  {tr(lang, 'product')}
                </label>
                <select
                  className="form-select"
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                >
                  {state.products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({tr(lang, p.type)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-6 col-md-4">
                <label className="form-label fw-medium">
                  {tr(lang, 'productionDateLabel')}
                </label>
                <input
                  type="date"
                  className="form-control"
                  value={productionDate}
                  onChange={(e) => setProductionDate(e.target.value)}
                />
              </div>
              <div className="col-6 col-md-4">
                <label className="form-label fw-medium">
                  {tr(lang, 'batchStatusLabel')}
                </label>
                <select
                  className="form-select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BatchStatus)}
                >
                  <option value="In Progress">{tr(lang, 'In Progress')}</option>
                  <option value="Completed">{tr(lang, 'Completed')}</option>
                  <option value="On Hold">{tr(lang, 'On Hold')}</option>
                  <option value="Rejected">{tr(lang, 'Rejected')}</option>
                </select>
              </div>
            </div>

            {/* Link Material Lots */}
            <div
              className="p-3 mb-3"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                border: '1px solid var(--line)',
                borderRadius: '6px',
              }}
            >
              <div className="fw-semibold mb-2" style={{ fontSize: '14px' }}>
                {tr(lang, 'linkMaterialsTitle')}
              </div>
              <div className="row g-2 align-items-end">
                <div className="col-12 col-md-6">
                  <label className="form-label small mb-1">
                    {tr(lang, 'selectLotLabel')}
                  </label>
                  <select
                    className="form-select form-select-sm"
                    value={selectedLotId}
                    onChange={(e) => setSelectedLotId(e.target.value)}
                  >
                    <option value="">{tr(lang, 'selectOption')}</option>
                    {acceptedLots.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.lotNumber} — {l.materialName} (
                        {getRemainingForPending(l.id)} {l.unit})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-6 col-md-3">
                  <label className="form-label small mb-1">
                    {tr(lang, 'qtyUsedLabel')}
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    className="form-control form-control-sm mono"
                    value={qtyStr}
                    onChange={(e) => setQtyStr(e.target.value)}
                  />
                </div>
                <div className="col-6 col-md-3">
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm w-100"
                    onClick={handleAddPendingLink}
                  >
                    {tr(lang, 'addMaterialLink')}
                  </button>
                </div>
              </div>

              {pendingLinks.length > 0 && (
                <div className="mt-2 d-flex flex-wrap gap-2">
                  {pendingLinks.map((lnk, i) => {
                    const l = lotMap.get(lnk.lotId);
                    return (
                      <span key={i} className="sl-badge sl-badge-info mono">
                        {l?.lotNumber}: {lnk.quantityUsed} {l?.unit}
                        <button
                          type="button"
                          className="btn-close ms-1"
                          style={{ fontSize: '0.55rem' }}
                          aria-label="Remove"
                          onClick={() =>
                            setPendingLinks((prev) =>
                              prev.filter((_, idx) => idx !== i)
                            )
                          }
                        />
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            <button type="submit" className="btn btn-primary">
              {tr(lang, 'createBatch')}
            </button>
          </form>
        )}
      </div>

      {/* Product Filters + Table */}
      <div
        className={`dashboard-card ${
          mobileTab !== 'list' ? 'd-none d-md-block' : ''
        }`}
      >
        <TableToolbar
          lang={lang}
          title={tr(lang, 'navBatches')}
          filterText={quickFilter}
          onFilterChange={setQuickFilter}
          onDownloadCsv={handleExport}
          extraRight={
            <div className="d-flex flex-wrap gap-2">
              <select
                className="form-select form-select-sm"
                style={{ width: '170px' }}
                value={filterProduct}
                onChange={(e) => setFilterProduct(e.target.value)}
                aria-label={tr(lang, 'product')}
              >
                <option value="">
                  {tr(lang, 'product')}: {tr(lang, 'all')}
                </option>
                {state.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <select
                className="form-select form-select-sm"
                style={{ width: '150px' }}
                value={filterProductType}
                onChange={(e) =>
                  setFilterProductType(e.target.value as '' | ProductType)
                }
                aria-label={tr(lang, 'productType')}
              >
                <option value="">
                  {tr(lang, 'productType')}: {tr(lang, 'all')}
                </option>
                <option value="Seafood">{tr(lang, 'Seafood')}</option>
                <option value="Dairy">{tr(lang, 'Dairy')}</option>
                <option value="Confectionery">{tr(lang, 'Confectionery')}</option>
              </select>
            </div>
          }
        />

        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>Batch ID</th>
                <th>{tr(lang, 'product')}</th>
                <th>{tr(lang, 'productionDateLabel')}</th>
                <th>{tr(lang, 'gateProgress')}</th>
                <th>{tr(lang, 'linkedBatches').replace('Batches', 'Lots')}</th>
                <th>{tr(lang, 'status')}</th>
                <th>{tr(lang, 'actions')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredBatches.length === 0 ? (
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
                filteredBatches.map((b) => {
                  const prod = productMap.get(b.productId);
                  const gp = getBatchGateProgress(b);
                  return (
                    <tr key={b.id}>
                      <td className="mono">{b.id}</td>
                      <td>
                        <div className="fw-medium">{prod?.name || '—'}</div>
                        <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                          {prod ? tr(lang, prod.type) : ''}
                        </div>
                      </td>
                      <td className="mono">{b.productionDate}</td>
                      <td style={{ minWidth: '140px' }}>
                        <div className="d-flex align-items-center gap-2">
                          <div
                            style={{
                              flex: 1,
                              height: '7px',
                              backgroundColor: 'var(--donut-track)',
                              borderRadius: '4px',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${gp.percent}%`,
                                height: '100%',
                                backgroundColor:
                                  b.status === 'Rejected'
                                    ? 'var(--fail)'
                                    : 'var(--green)',
                              }}
                            />
                          </div>
                          <span className="mono" style={{ fontSize: '12px' }}>
                            {gp.completed}/{gp.total}
                          </span>
                        </div>
                      </td>
                      <td>
                        {b.materials.length === 0 ? (
                          <span style={{ color: 'var(--muted)' }}>—</span>
                        ) : (
                          b.materials.map((m, idx) => {
                            const l = lotMap.get(m.lotId);
                            return (
                              <div key={idx} className="mono" style={{ fontSize: '12px' }}>
                                {l?.lotNumber || m.lotId} ({m.quantityUsed}{' '}
                                {l?.unit || ''})
                              </div>
                            );
                          })
                        )}
                      </td>
                      <td>
                        {canCreate ? (
                          <select
                            className="form-select form-select-sm"
                            style={{ width: '138px' }}
                            value={b.status}
                            onChange={(e) =>
                              onUpdateBatchStatus(
                                b.id,
                                e.target.value as BatchStatus
                              )
                            }
                            aria-label={`Status for ${b.id}`}
                          >
                            <option value="In Progress">
                              {tr(lang, 'In Progress')}
                            </option>
                            <option value="Completed">
                              {tr(lang, 'Completed')}
                            </option>
                            <option value="On Hold">
                              {tr(lang, 'On Hold')}
                            </option>
                            <option value="Rejected">
                              {tr(lang, 'Rejected')}
                            </option>
                          </select>
                        ) : (
                          <span
                            className={`sl-badge ${statusBadgeClass(b.status)}`}
                          >
                            {tr(lang, b.status)}
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="d-flex flex-wrap gap-1">
                          {canViewReports && (
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm text-nowrap"
                              onClick={() => onOpenReport(b.id)}
                            >
                              {tr(lang, 'viewReport')}
                            </button>
                          )}
                          {canCreate && (
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm text-nowrap"
                              onClick={() => {
                                setLinkModalBatchId(b.id);
                                setModalLotId(acceptedLots[0]?.id || '');
                                setModalErr('');
                              }}
                            >
                              + {tr(lang, 'addMaterialLink')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal to link lot to existing batch */}
      {linkModalBatchId && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          style={{ backgroundColor: 'rgba(11, 22, 38, 0.55)' }}
          onClick={() => setLinkModalBatchId(null)}
        >
          <div
            className="modal-dialog modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content" style={{ borderRadius: '6px' }}>
              <form onSubmit={handleModalLinkSubmit}>
                <div className="modal-header">
                  <h5 className="modal-title">
                    {tr(lang, 'addMaterialLink')} —{' '}
                    <span className="mono">{linkModalBatchId}</span>
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setLinkModalBatchId(null)}
                  />
                </div>
                <div className="modal-body">
                  {modalErr && (
                    <div className="sl-alert sl-alert-danger mb-3">
                      {modalErr}
                    </div>
                  )}
                  <div className="mb-3">
                    <label className="form-label fw-medium">
                      {tr(lang, 'selectLotLabel')}
                    </label>
                    <select
                      className="form-select"
                      value={modalLotId}
                      onChange={(e) => setModalLotId(e.target.value)}
                    >
                      <option value="">{tr(lang, 'selectOption')}</option>
                      {acceptedLots.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.lotNumber} — {l.materialName} (
                          {l.receivedQty - l.usedQty} {l.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mb-2">
                    <label className="form-label fw-medium">
                      {tr(lang, 'qtyUsedLabel')}
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      className="form-control mono"
                      value={modalQtyStr}
                      onChange={(e) => setModalQtyStr(e.target.value)}
                    />
                  </div>
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => setLinkModalBatchId(null)}
                  >
                    {tr(lang, 'cancel')}
                  </button>
                  <button type="submit" className="btn btn-primary btn-sm">
                    {tr(lang, 'save')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
