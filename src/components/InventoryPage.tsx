import React, { useMemo, useState } from 'react';
import { tr } from '../i18n';
import { AppState, Language, PageKey, User } from '../types';
import {
  canAccessPage,
  canCreateProductionRecords,
  daysUntil,
  downloadCSV,
} from '../utils/helpers';
import { TableToolbar } from './TableToolbar';

interface InventoryPageProps {
  lang: Language;
  user: User;
  state: AppState;
  onUpdateReorderLevel: (lotId: string, level: number) => void;
  onNavigate: (page: PageKey) => void;
}

export const InventoryPage: React.FC<InventoryPageProps> = ({
  lang,
  user,
  state,
  onUpdateReorderLevel,
  onNavigate,
}) => {
  const canEdit = canCreateProductionRecords(user.role);
  const [quickFilter, setQuickFilter] = useState('');

  const method = state.factoryConfig?.inventoryMethod || 'FEFO';
  const warnDays = state.factoryConfig?.supplierVerification?.expiryWarningDays ?? 30;
  const storageZones = state.factoryConfig?.storageRequirements || [];

  const supplierMap = useMemo(
    () => new Map(state.suppliers.map((s) => [s.id, s])),
    [state.suppliers]
  );

  // Earliest-Expiry-First (FEFO) or First-In, First-Out (FIFO) ordering
  const sortedLots = useMemo(() => {
    return [...state.materialLots]
      .sort((a, b) =>
        method === 'FIFO'
          ? (a.deliveryDate || a.recordedAt).localeCompare(
              b.deliveryDate || b.recordedAt
            )
          : a.expiryDate.localeCompare(b.expiryDate)
      )
      .filter((l) => {
        if (!quickFilter.trim()) return true;
        const q = quickFilter.toLowerCase();
        const sup = supplierMap.get(l.supplierId);
        return (
          l.lotNumber.toLowerCase().includes(q) ||
          l.materialName.toLowerCase().includes(q) ||
          (sup?.company.toLowerCase().includes(q) ?? false)
        );
      });
  }, [state.materialLots, quickFilter, supplierMap, method]);

  const handleExport = () => {
    downloadCSV(
      `safelog-inventory-${method.toLowerCase()}.csv`,
      [
        'MAT ID',
        'Lot Number',
        'Material',
        'Supplier',
        'Delivery Date',
        'Expiry Date',
        'Received',
        'Used',
        'Remaining',
        'Reorder Level',
        'Decision',
      ],
      sortedLots.map((l) => [
        l.id,
        l.lotNumber,
        l.materialName,
        supplierMap.get(l.supplierId)?.company || '',
        l.deliveryDate,
        l.expiryDate,
        l.receivedQty,
        l.usedQty,
        l.receivedQty - l.usedQty,
        l.reorderLevel,
        tr(lang, l.decision),
      ])
    );
  };

  return (
    <div>
      <div className="sl-page-header">
        <h2>{tr(lang, 'inventoryTitle')}</h2>
        <p>{method === 'FEFO' ? tr(lang, 'fefoDesc') : tr(lang, 'fifoDesc')}</p>
      </div>

      {storageZones.length > 0 && (
        <div className="dashboard-card mb-3 mb-md-4">
          <div className="fw-semibold mb-2" style={{ fontSize: '14px' }}>
            {tr(lang, 'storageRequirementsTitle')}
          </div>
          <div className="row g-2 g-md-3">
            {storageZones.map((zone) => (
              <div key={zone.id} className="col-12 col-md-4">
                <div
                  className="p-2 p-md-3 h-100"
                  style={{
                    backgroundColor: 'var(--surface-subtle)',
                    border: '1px solid var(--line)',
                    borderRadius: '6px',
                  }}
                >
                  <div className="fw-medium" style={{ fontSize: '13.5px' }}>
                    {zone.zoneName}
                  </div>
                  <div
                    className="mono fw-semibold mt-1"
                    style={{ fontSize: '13px', color: 'var(--blue)' }}
                  >
                    {zone.tempRange}
                  </div>
                  <div
                    className="mt-1"
                    style={{ fontSize: '12px', color: 'var(--muted)' }}
                  >
                    {zone.humidityOrNote}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="dashboard-card">
        <TableToolbar
          lang={lang}
          title={`${tr(lang, 'inventoryTitle')} (${method})`}
          filterText={quickFilter}
          onFilterChange={setQuickFilter}
          onDownloadCsv={handleExport}
        />

        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>{tr(lang, 'lotNumberLabel')}</th>
                <th>{tr(lang, 'materialNameLabel')}</th>
                <th>{tr(lang, 'supplierLabel')}</th>
                <th>{tr(lang, 'expiryDateLabel')}</th>
                <th>{tr(lang, 'receivedCol')}</th>
                <th>{tr(lang, 'usedCol')}</th>
                <th>{tr(lang, 'remainingCol')}</th>
                <th>{tr(lang, 'reorderLevelLabel')}</th>
                <th>{tr(lang, 'linkedBatches')}</th>
              </tr>
            </thead>
            <tbody>
              {sortedLots.length === 0 ? (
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
                sortedLots.map((lot) => {
                  const sup = supplierMap.get(lot.supplierId);
                  const remaining = Math.max(0, lot.receivedQty - lot.usedQty);
                  const isLowStock =
                    lot.decision === 'Accepted' && remaining <= lot.reorderLevel;
                  const daysLeft = daysUntil(lot.expiryDate);
                  const isNearExpiry = daysLeft >= 0 && daysLeft <= warnDays;
                  const isExpired = daysLeft < 0;
                  const linkedBatches = state.batches.filter((b) =>
                    b.materials.some((m) => m.lotId === lot.id)
                  );

                  return (
                    <tr key={lot.id}>
                      <td>
                        <div className="mono fw-medium">{lot.lotNumber}</div>
                        <span
                          className={`sl-badge mt-1 ${
                            lot.decision === 'Accepted'
                              ? 'sl-badge-success'
                              : 'sl-badge-danger'
                          }`}
                        >
                          {tr(lang, lot.decision)}
                        </span>
                      </td>
                      <td>{lot.materialName}</td>
                      <td>
                        {canAccessPage(user.role, 'suppliers') ? (
                          <button
                            type="button"
                            className="btn btn-link btn-sm p-0 text-start text-decoration-none"
                            style={{ color: 'var(--blue)' }}
                            onClick={() => onNavigate('suppliers')}
                          >
                            {sup?.company || '—'}
                          </button>
                        ) : (
                          <span>{sup?.company || '—'}</span>
                        )}
                      </td>
                      <td>
                        <div className="mono">{lot.expiryDate}</div>
                        {lot.deliveryDate && (
                          <div
                            className="mono"
                            style={{ fontSize: '11.5px', color: 'var(--muted)' }}
                          >
                            In: {lot.deliveryDate}
                          </div>
                        )}
                        {isExpired ? (
                          <span className="sl-badge sl-badge-danger mt-1">
                            {tr(lang, 'Expired')}
                          </span>
                        ) : (
                          isNearExpiry && (
                            <span className="sl-badge sl-badge-warning mt-1">
                              {tr(lang, 'nearExpiryBadge')} ({daysLeft}d)
                            </span>
                          )
                        )}
                      </td>
                      <td className="mono">
                        {lot.receivedQty} {lot.unit}
                      </td>
                      <td className="mono">
                        {lot.usedQty} {lot.unit}
                      </td>
                      <td>
                        <div className="mono fw-semibold">
                          {remaining} {lot.unit}
                        </div>
                        {isLowStock && (
                          <span className="sl-badge sl-badge-danger mt-1">
                            {tr(lang, 'lowStockBadge')}
                          </span>
                        )}
                      </td>
                      <td>
                        {canEdit ? (
                          <input
                            type="number"
                            min="0"
                            className="form-control form-control-sm mono"
                            style={{ width: '90px' }}
                            value={lot.reorderLevel}
                            onChange={(e) =>
                              onUpdateReorderLevel(
                                lot.id,
                                Math.max(0, Number(e.target.value) || 0)
                              )
                            }
                            aria-label={`Reorder level for ${lot.lotNumber}`}
                          />
                        ) : (
                          <span className="mono">
                            {lot.reorderLevel} {lot.unit}
                          </span>
                        )}
                      </td>
                      <td>
                        {linkedBatches.length === 0 ? (
                          <span style={{ color: 'var(--muted)' }}>—</span>
                        ) : (
                          <div className="d-flex flex-column gap-1">
                            {linkedBatches.map((b) =>
                              canAccessPage(user.role, 'batches') ? (
                                <button
                                  key={b.id}
                                  type="button"
                                  className="btn btn-link btn-sm p-0 mono text-start text-decoration-none"
                                  style={{ color: 'var(--blue)', fontSize: '12px' }}
                                  onClick={() => onNavigate('batches')}
                                >
                                  {b.id}
                                </button>
                              ) : (
                                <span
                                  key={b.id}
                                  className="mono"
                                  style={{ fontSize: '12px' }}
                                >
                                  {b.id}
                                </span>
                              )
                            )}
                          </div>
                        )}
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
