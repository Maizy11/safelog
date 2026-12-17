import React, { useEffect, useMemo, useState } from 'react';
import { tr } from '../i18n';
import {
  AppState,
  InspectionAnswer,
  Language,
  MaterialDecision,
  MaterialLot,
  User,
} from '../types';
import {
  canCreateProductionRecords,
  downloadCSV,
  isSupplierValidForDate,
  todayIsoDate,
} from '../utils/helpers';
import { TableToolbar } from './TableToolbar';

interface ReceiveMaterialsPageProps {
  lang: Language;
  user: User;
  state: AppState;
  onAddMaterialLot: (
    lot: Omit<MaterialLot, 'id' | 'usedQty' | 'recordedBy' | 'recordedAt'>
  ) => void;
}

export const ReceiveMaterialsPage: React.FC<ReceiveMaterialsPageProps> = ({
  lang,
  user,
  state,
  onAddMaterialLot,
}) => {
  const canCreate = canCreateProductionRecords(user.role);
  const today = todayIsoDate();

  const verificationCfg = state.factoryConfig?.supplierVerification;
  const requiredChecks = useMemo(() => {
    const list = verificationCfg?.requiredChecks;
    if (list && list.length > 0) return list;
    return [
      tr(lang, 'insp1'),
      tr(lang, 'insp2'),
      tr(lang, 'insp3'),
      tr(lang, 'insp4'),
    ];
  }, [verificationCfg?.requiredChecks, lang]);

  const [supplierId, setSupplierId] = useState(state.suppliers[0]?.id || '');
  const [lotNumber, setLotNumber] = useState('');
  const [materialName, setMaterialName] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(today);
  const [expiryDate, setExpiryDate] = useState('');
  const [receivedQty, setReceivedQty] = useState('');
  const [unit, setUnit] = useState('kg');
  const [reorderLevel, setReorderLevel] = useState('50');
  const [checkAnswers, setCheckAnswers] = useState<(InspectionAnswer | '')[]>(() =>
    requiredChecks.map(() => '')
  );
  const [decision, setDecision] = useState<MaterialDecision>('Accepted');
  const [errorMsg, setErrorMsg] = useState('');
  const [quickFilter, setQuickFilter] = useState('');
  const [mobileTab, setMobileTab] = useState<'form' | 'list'>(
    canCreate ? 'form' : 'list'
  );

  useEffect(() => {
    setCheckAnswers((prev) =>
      prev.length === requiredChecks.length
        ? prev
        : requiredChecks.map(() => '')
    );
  }, [requiredChecks]);

  const supplierMap = useMemo(
    () => new Map(state.suppliers.map((s) => [s.id, s])),
    [state.suppliers]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (
      !supplierId ||
      !lotNumber.trim() ||
      !materialName.trim() ||
      !deliveryDate ||
      !expiryDate ||
      !receivedQty ||
      Number(receivedQty) <= 0
    ) {
      setErrorMsg(tr(lang, 'requiredField'));
      return;
    }

    if (deliveryDate > today) {
      setErrorMsg(tr(lang, 'errFutureDelivery'));
      return;
    }

    if (
      checkAnswers.length !== requiredChecks.length ||
      checkAnswers.some((a) => !a)
    ) {
      setErrorMsg(tr(lang, 'errChecklistIncompleteDynamic'));
      return;
    }

    const answers = checkAnswers as InspectionAnswer[];
    const hasFail = answers.includes('Fail');
    if (decision === 'Accepted' && hasFail) {
      setErrorMsg(tr(lang, 'errFailCannotAccept'));
      return;
    }

    const sup = supplierMap.get(supplierId);
    const blockExpired =
      verificationCfg?.blockExpiredCertOnReceive !== false;
    if (
      decision === 'Accepted' &&
      !isSupplierValidForDate(sup, deliveryDate, blockExpired)
    ) {
      setErrorMsg(tr(lang, 'errSupplierInvalid'));
      return;
    }

    onAddMaterialLot({
      supplierId,
      lotNumber: lotNumber.trim(),
      materialName: materialName.trim(),
      deliveryDate,
      expiryDate,
      receivedQty: Number(receivedQty),
      unit: unit.trim() || 'kg',
      reorderLevel: Number(reorderLevel) || 0,
      inspection: {
        packagingClean: answers[0] || 'N/A',
        labelNotExpired: answers[1] || 'N/A',
        halalVerified: answers[2] || 'N/A',
        tempVehicleOk: answers[3] || 'N/A',
      },
      customChecks: requiredChecks.map((label, idx) => ({
        label,
        answer: answers[idx],
      })),
      decision,
    });

    setLotNumber('');
    setMaterialName('');
    setReceivedQty('');
    setExpiryDate('');
    setCheckAnswers(requiredChecks.map(() => ''));
    setDecision('Accepted');
  };

  const filteredLots = useMemo(() => {
    return state.materialLots.filter((lot) => {
      if (!quickFilter.trim()) return true;
      const q = quickFilter.toLowerCase();
      const sup = supplierMap.get(lot.supplierId);
      return (
        lot.id.toLowerCase().includes(q) ||
        lot.lotNumber.toLowerCase().includes(q) ||
        lot.materialName.toLowerCase().includes(q) ||
        (sup?.company.toLowerCase().includes(q) ?? false) ||
        lot.decision.toLowerCase().includes(q)
      );
    });
  }, [state.materialLots, quickFilter, supplierMap]);

  const handleExport = () => {
    downloadCSV(
      'safelog-material-lots.csv',
      [
        'MAT ID',
        'Lot Number',
        'Material',
        'Supplier',
        'Delivery Date',
        'Expiry Date',
        'Received Qty',
        'Unit',
        'Decision',
      ],
      filteredLots.map((l) => [
        l.id,
        l.lotNumber,
        l.materialName,
        supplierMap.get(l.supplierId)?.company || '',
        l.deliveryDate,
        l.expiryDate,
        l.receivedQty,
        l.unit,
        tr(lang, l.decision),
      ])
    );
  };

  const renderRadioGroup = (
    label: string,
    name: string,
    val: InspectionAnswer | '',
    onChange: (v: InspectionAnswer) => void
  ) => (
    <div
      className="d-flex flex-wrap align-items-center justify-content-between gap-2 py-2"
      style={{ borderBottom: '1px solid var(--line)' }}
    >
      <span style={{ fontSize: '14px' }}>{label}</span>
      <div className="d-flex flex-wrap gap-3 pt-1">
        {(['Pass', 'Fail', 'N/A'] as InspectionAnswer[]).map((opt) => (
          <label
            key={opt}
            className="d-inline-flex align-items-center gap-2"
            style={{ fontSize: '13.5px', cursor: 'pointer', minHeight: '32px' }}
          >
            <input
              type="radio"
              name={name}
              checked={val === opt}
              onChange={() => onChange(opt)}
            />
            <span>
              {opt === 'Pass'
                ? tr(lang, 'pass')
                : opt === 'Fail'
                ? tr(lang, 'fail')
                : tr(lang, 'na')}
            </span>
          </label>
        ))}
      </div>
    </div>
  );

  return (
    <div>
      <div className="sl-page-header">
        <h2>{tr(lang, 'receiveTitle')}</h2>
        <p>{tr(lang, 'receiveSubtitle')}</p>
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
            {tr(lang, 'tabRecords')} ({filteredLots.length})
          </button>
        </div>
      )}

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
            {errorMsg && (
              <div className="sl-alert sl-alert-danger mb-3" role="alert">
                {errorMsg}
              </div>
            )}
            <div className="row g-3 mb-3">
              <div className="col-12 col-md-6 col-lg-4">
                <label className="form-label fw-medium">
                  {tr(lang, 'supplierLabel')}
                </label>
                <select
                  className="form-select"
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                >
                  {state.suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.company} ({tr(lang, s.status)} · {s.expiryDate})
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-12 col-sm-6 col-lg-4">
                <label className="form-label fw-medium">
                  {tr(lang, 'lotNumberLabel')}
                </label>
                <input
                  type="text"
                  className="form-control mono"
                  value={lotNumber}
                  onChange={(e) => setLotNumber(e.target.value)}
                  placeholder="LOT-2026-001"
                />
              </div>
              <div className="col-12 col-sm-6 col-lg-4">
                <label className="form-label fw-medium">
                  {tr(lang, 'materialNameLabel')}
                </label>
                <input
                  type="text"
                  className="form-control"
                  value={materialName}
                  onChange={(e) => setMaterialName(e.target.value)}
                  placeholder="Fresh Raw Milk"
                />
              </div>
              <div className="col-6 col-md-3">
                <label className="form-label fw-medium">
                  {tr(lang, 'deliveryDateLabel')}
                </label>
                <input
                  type="date"
                  className="form-control"
                  max={today}
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                />
              </div>
              <div className="col-6 col-md-3">
                <label className="form-label fw-medium">
                  {tr(lang, 'expiryDateLabel')}
                </label>
                <input
                  type="date"
                  className="form-control"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                />
              </div>
              <div className="col-6 col-sm-4 col-md-2">
                <label className="form-label fw-medium">
                  {tr(lang, 'receivedQtyLabel')}
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  className="form-control mono"
                  value={receivedQty}
                  onChange={(e) => setReceivedQty(e.target.value)}
                />
              </div>
              <div className="col-6 col-sm-4 col-md-2">
                <label className="form-label fw-medium">
                  {tr(lang, 'unitLabel')}
                </label>
                <select
                  className="form-select"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                >
                  <option value="kg">kg</option>
                  <option value="L">L</option>
                  <option value="pcs">pcs</option>
                </select>
              </div>
              <div className="col-12 col-sm-4 col-md-2">
                <label className="form-label fw-medium">
                  {tr(lang, 'reorderLevelLabel')}
                </label>
                <input
                  type="number"
                  min="0"
                  className="form-control mono"
                  value={reorderLevel}
                  onChange={(e) => setReorderLevel(e.target.value)}
                />
              </div>
            </div>

            <div
              className="p-3 mb-3"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                color: 'var(--ink)',
                border: '1px solid var(--line)',
                borderRadius: '6px',
              }}
            >
              <div className="fw-semibold mb-2" style={{ fontSize: '14px' }}>
                {tr(lang, 'inspectionChecklistTitle')}
              </div>
              {requiredChecks.map((label, idx) => (
                <React.Fragment key={idx}>
                  {renderRadioGroup(
                    `${idx + 1}. ${label}`,
                    `insp-${idx}`,
                    checkAnswers[idx] || '',
                    (val) =>
                      setCheckAnswers((prev) =>
                        prev.map((item, i) => (i === idx ? val : item))
                      )
                  )}
                </React.Fragment>
              ))}
            </div>

            <div className="d-flex flex-wrap align-items-end justify-content-between gap-3">
              <div className="flex-grow-1 flex-sm-grow-0" style={{ minWidth: '200px' }}>
                <label className="form-label fw-medium">
                  {tr(lang, 'decisionLabel')}
                </label>
                <select
                  className="form-select"
                  value={decision}
                  onChange={(e) =>
                    setDecision(e.target.value as MaterialDecision)
                  }
                >
                  <option value="Accepted">{tr(lang, 'Accepted')}</option>
                  <option value="Rejected">{tr(lang, 'Rejected')}</option>
                </select>
              </div>
              <button type="submit" className="btn btn-primary px-4">
                {tr(lang, 'save')}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Lots Table */}
      <div
        className={`dashboard-card ${
          mobileTab !== 'list' ? 'd-none d-md-block' : ''
        }`}
      >
        <TableToolbar
          lang={lang}
          title={tr(lang, 'navReceiveMaterials')}
          filterText={quickFilter}
          onFilterChange={setQuickFilter}
          onDownloadCsv={handleExport}
        />
        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>MAT ID</th>
                <th>{tr(lang, 'lotNumberLabel')}</th>
                <th>{tr(lang, 'materialNameLabel')}</th>
                <th>{tr(lang, 'supplierLabel')}</th>
                <th>{tr(lang, 'deliveryDateLabel')}</th>
                <th>{tr(lang, 'receivedQtyLabel')}</th>
                <th>{tr(lang, 'decisionLabel')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredLots.length === 0 ? (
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
                filteredLots.map((lot) => {
                  const sup = supplierMap.get(lot.supplierId);
                  return (
                    <tr key={lot.id}>
                      <td className="mono">{lot.id}</td>
                      <td className="mono">{lot.lotNumber}</td>
                      <td>{lot.materialName}</td>
                      <td>{sup?.company || '—'}</td>
                      <td className="mono">{lot.deliveryDate}</td>
                      <td className="mono">
                        {lot.receivedQty} {lot.unit}
                      </td>
                      <td>
                        <span
                          className={`sl-badge ${
                            lot.decision === 'Accepted'
                              ? 'sl-badge-success'
                              : 'sl-badge-danger'
                          }`}
                        >
                          {tr(lang, lot.decision)}
                        </span>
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
