import React, { useEffect, useState } from 'react';
import {
  buildIndustryPreset,
  MANUFACTURING_CATEGORIES,
} from '../factoryPresets';
import { tr } from '../i18n';
import {
  ComplianceStandard,
  CustomCcpCheckpoint,
  FactoryConfig,
  InventoryMethod,
  Language,
  ManufacturingCategory,
  StorageRequirementRule,
  User,
} from '../types';
import { canManageSetup, generateGenericId } from '../utils/helpers';

interface FactoryConfigPageProps {
  lang: Language;
  user: User;
  config: FactoryConfig;
  onSaveConfig: (nextConfig: FactoryConfig) => void;
}

export const FactoryConfigPage: React.FC<FactoryConfigPageProps> = ({
  lang,
  user,
  config,
  onSaveConfig,
}) => {
  const canEdit = canManageSetup(user.role);
  const [draft, setDraft] = useState<FactoryConfig>(() => structuredClone(config));
  const [presetNotice, setPresetNotice] = useState('');
  const [activeChecklistStd, setActiveChecklistStd] =
    useState<ComplianceStandard>('Halal');

  // New tag inputs
  const [newProductType, setNewProductType] = useState('');
  const [newProcess, setNewProcess] = useState('');
  const [newMonitorParam, setNewMonitorParam] = useState('');
  const [newChecklistItem, setNewChecklistItem] = useState('');
  const [newIncomingCheck, setNewIncomingCheck] = useState('');

  // New CCP checkpoint form
  const [newCcpLabel, setNewCcpLabel] = useState('');
  const [newCcpTarget, setNewCcpTarget] = useState('75');
  const [newCcpLimit, setNewCcpLimit] = useState('72');
  const [newCcpUnit, setNewCcpUnit] = useState('°C');
  const [newCcpDirection, setNewCcpDirection] = useState<'gte' | 'lte'>('gte');

  // New Storage Zone form
  const [newZoneName, setNewZoneName] = useState('');
  const [newTempRange, setNewTempRange] = useState('');
  const [newZoneNote, setNewZoneNote] = useState('');

  useEffect(() => {
    setDraft(structuredClone(config));
  }, [config]);

  const handleLoadPreset = () => {
    const preset = buildIndustryPreset(draft.manufacturingCategory);
    setDraft(structuredClone(preset));
    setPresetNotice(tr(lang, 'presetAppliedToast'));
  };

  const handleAddListTag = (
    field: 'productTypes' | 'productionProcesses' | 'monitoringParameters',
    value: string,
    reset: () => void
  ) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setDraft((prev) => {
      if (prev[field].some((x) => x.toLowerCase() === trimmed.toLowerCase())) {
        return prev;
      }
      return { ...prev, [field]: [...prev[field], trimmed] };
    });
    reset();
  };

  const handleRemoveListTag = (
    field: 'productTypes' | 'productionProcesses' | 'monitoringParameters',
    idx: number
  ) => {
    setDraft((prev) => ({
      ...prev,
      [field]: prev[field].filter((_, i) => i !== idx),
    }));
  };

  const handleUpdateCcp = (
    idx: number,
    patch: Partial<CustomCcpCheckpoint>
  ) => {
    setDraft((prev) => ({
      ...prev,
      ccpCheckpoints: prev.ccpCheckpoints.map((cp, i) =>
        i === idx ? { ...cp, ...patch } : cp
      ),
    }));
  };

  const handleAddCcp = () => {
    const label = newCcpLabel.trim();
    if (!label) return;
    const baseSlug =
      label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '') || 'ccp';
    const uniqueKey = draft.ccpCheckpoints.some((c) => c.key === baseSlug)
      ? `${baseSlug}_${Date.now().toString().slice(-4)}`
      : baseSlug;

    const cp: CustomCcpCheckpoint = {
      key: uniqueKey,
      label,
      target: Number(newCcpTarget) || 0,
      limit: Number(newCcpLimit) || 0,
      unit: newCcpUnit.trim() || '°C',
      direction: newCcpDirection,
    };
    setDraft((prev) => ({
      ...prev,
      ccpCheckpoints: [...prev.ccpCheckpoints, cp],
    }));
    setNewCcpLabel('');
  };

  const handleRemoveCcp = (idx: number) => {
    if (draft.ccpCheckpoints.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      ccpCheckpoints: prev.ccpCheckpoints.filter((_, i) => i !== idx),
    }));
  };

  const handleUpdateChecklistItem = (
    std: ComplianceStandard,
    idx: number,
    val: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      checklists: {
        ...prev.checklists,
        [std]: prev.checklists[std].map((q, i) => (i === idx ? val : q)),
      },
    }));
  };

  const handleAddChecklistItem = (std: ComplianceStandard) => {
    const trimmed = newChecklistItem.trim();
    if (!trimmed) return;
    setDraft((prev) => ({
      ...prev,
      checklists: {
        ...prev.checklists,
        [std]: [...(prev.checklists[std] || []), trimmed],
      },
    }));
    setNewChecklistItem('');
  };

  const handleRemoveChecklistItem = (std: ComplianceStandard, idx: number) => {
    if ((draft.checklists[std] || []).length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      checklists: {
        ...prev.checklists,
        [std]: prev.checklists[std].filter((_, i) => i !== idx),
      },
    }));
  };

  const handleAddStorageZone = () => {
    if (!newZoneName.trim() || !newTempRange.trim()) return;
    const rule: StorageRequirementRule = {
      id: generateGenericId('STG-'),
      zoneName: newZoneName.trim(),
      tempRange: newTempRange.trim(),
      humidityOrNote: newZoneNote.trim() || 'Daily log check',
    };
    setDraft((prev) => ({
      ...prev,
      storageRequirements: [...prev.storageRequirements, rule],
    }));
    setNewZoneName('');
    setNewTempRange('');
    setNewZoneNote('');
  };

  const handleRemoveStorageZone = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      storageRequirements: prev.storageRequirements.filter((z) => z.id !== id),
    }));
  };

  const handleAddIncomingCheck = () => {
    const trimmed = newIncomingCheck.trim();
    if (!trimmed) return;
    setDraft((prev) => ({
      ...prev,
      supplierVerification: {
        ...prev.supplierVerification,
        requiredChecks: [...prev.supplierVerification.requiredChecks, trimmed],
      },
    }));
    setNewIncomingCheck('');
  };

  const handleRemoveIncomingCheck = (idx: number) => {
    if (draft.supplierVerification.requiredChecks.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      supplierVerification: {
        ...prev.supplierVerification,
        requiredChecks: prev.supplierVerification.requiredChecks.filter(
          (_, i) => i !== idx
        ),
      },
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    setPresetNotice('');
    onSaveConfig({
      ...draft,
      productTypes: draft.productTypes.length
        ? draft.productTypes
        : ['Packaged Food'],
      supplierVerification: {
        ...draft.supplierVerification,
        expiryWarningDays: Math.max(
          1,
          Number(draft.supplierVerification.expiryWarningDays) || 30
        ),
      },
    });
  };

  return (
    <form onSubmit={handleSave}>
      <div className="sl-page-header d-flex flex-wrap align-items-end justify-content-between gap-2">
        <div>
          <h2>{tr(lang, 'factoryConfigTitle')}</h2>
          <p>{tr(lang, 'factoryConfigSubtitle')}</p>
        </div>
        {canEdit && (
          <button type="submit" className="btn btn-primary text-nowrap">
            <i className="bi bi-check2-circle me-2" />
            {tr(lang, 'saveConfigBtn')}
          </button>
        )}
      </div>

      {!canEdit && (
        <div className="sl-alert sl-alert-info mb-3">
          <i className="bi bi-info-circle me-2" />
          {tr(lang, 'readOnlyAlert')}
        </div>
      )}

      {presetNotice && (
        <div className="sl-alert sl-alert-warning mb-3">{presetNotice}</div>
      )}

      {/* 1. Manufacturing Category & Inventory Method */}
      <div className="dashboard-card mb-3 mb-md-4">
        <div className="row g-3 align-items-end">
          <div className="col-12 col-md-6 col-lg-5">
            <label className="form-label fw-medium">
              {tr(lang, 'manufacturingCategoryLabel')}
            </label>
            <select
              className="form-select"
              disabled={!canEdit}
              value={draft.manufacturingCategory}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  manufacturingCategory: e.target
                    .value as ManufacturingCategory,
                }))
              }
            >
              {MANUFACTURING_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 col-md-6 col-lg-3">
            {canEdit && (
              <button
                type="button"
                className="btn btn-outline-primary w-100"
                onClick={handleLoadPreset}
              >
                <i className="bi bi-arrow-repeat me-1" />
                {tr(lang, 'applyPresetBtn')}
              </button>
            )}
          </div>
          <div className="col-12 col-lg-4">
            <label className="form-label fw-medium">
              {tr(lang, 'inventoryMethodLabel')}
            </label>
            <select
              className="form-select"
              disabled={!canEdit}
              value={draft.inventoryMethod}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  inventoryMethod: e.target.value as InventoryMethod,
                }))
              }
            >
              <option value="FEFO">FEFO (Earliest-Expiry-First)</option>
              <option value="FIFO">FIFO (First-In, First-Out)</option>
            </select>
          </div>
        </div>
        <div className="mt-2" style={{ fontSize: '12.5px', color: 'var(--muted)' }}>
          {draft.inventoryMethod === 'FEFO'
            ? tr(lang, 'fefoDesc')
            : tr(lang, 'fifoDesc')}
        </div>
      </div>

      {/* 2. Product Types, Production Processes, Monitoring Parameters */}
      <div className="dashboard-card mb-3 mb-md-4">
        <div className="row g-4">
          {/* Product Types */}
          <div className="col-12 col-lg-4">
            <h5 className="mb-2">{tr(lang, 'productTypesConfigTitle')}</h5>
            <div className="d-flex flex-wrap gap-2 mb-3">
              {draft.productTypes.map((pt, idx) => (
                <span
                  key={`${pt}-${idx}`}
                  className="sl-badge sl-badge-info d-inline-flex align-items-center gap-1"
                >
                  <span>{pt}</span>
                  {canEdit && draft.productTypes.length > 1 && (
                    <button
                      type="button"
                      className="btn-close"
                      style={{ fontSize: '0.5rem' }}
                      aria-label={`Remove ${pt}`}
                      onClick={() => handleRemoveListTag('productTypes', idx)}
                    />
                  )}
                </span>
              ))}
            </div>
            {canEdit && (
              <div className="input-group input-group-sm">
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Frozen Dim Sum"
                  value={newProductType}
                  onChange={(e) => setNewProductType(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddListTag('productTypes', newProductType, () =>
                        setNewProductType('')
                      );
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={() =>
                    handleAddListTag('productTypes', newProductType, () =>
                      setNewProductType('')
                    )
                  }
                >
                  {tr(lang, 'addItemBtn')}
                </button>
              </div>
            )}
          </div>

          {/* Production Processes */}
          <div className="col-12 col-lg-4">
            <h5 className="mb-2">{tr(lang, 'processesConfigTitle')}</h5>
            <div className="d-flex flex-wrap gap-2 mb-3">
              {draft.productionProcesses.map((proc, idx) => (
                <span
                  key={`${proc}-${idx}`}
                  className="sl-badge sl-badge-secondary d-inline-flex align-items-center gap-1"
                >
                  <span>
                    {idx + 1}. {proc}
                  </span>
                  {canEdit && draft.productionProcesses.length > 1 && (
                    <button
                      type="button"
                      className="btn-close"
                      style={{ fontSize: '0.5rem' }}
                      aria-label={`Remove ${proc}`}
                      onClick={() =>
                        handleRemoveListTag('productionProcesses', idx)
                      }
                    />
                  )}
                </span>
              ))}
            </div>
            {canEdit && (
              <div className="input-group input-group-sm">
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Dough Laminating"
                  value={newProcess}
                  onChange={(e) => setNewProcess(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddListTag(
                        'productionProcesses',
                        newProcess,
                        () => setNewProcess('')
                      );
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={() =>
                    handleAddListTag('productionProcesses', newProcess, () =>
                      setNewProcess('')
                    )
                  }
                >
                  {tr(lang, 'addItemBtn')}
                </button>
              </div>
            )}
          </div>

          {/* Monitoring Parameters */}
          <div className="col-12 col-lg-4">
            <h5 className="mb-2">{tr(lang, 'monitoringParamsConfigTitle')}</h5>
            <div className="d-flex flex-wrap gap-2 mb-3">
              {draft.monitoringParameters.map((mp, idx) => (
                <span
                  key={`${mp}-${idx}`}
                  className="sl-badge sl-badge-success d-inline-flex align-items-center gap-1"
                >
                  <span>{mp}</span>
                  {canEdit && draft.monitoringParameters.length > 1 && (
                    <button
                      type="button"
                      className="btn-close"
                      style={{ fontSize: '0.5rem' }}
                      aria-label={`Remove ${mp}`}
                      onClick={() =>
                        handleRemoveListTag('monitoringParameters', idx)
                      }
                    />
                  )}
                </span>
              ))}
            </div>
            {canEdit && (
              <div className="input-group input-group-sm">
                <input
                  type="text"
                  className="form-control"
                  placeholder="e.g. Water Activity (aw)"
                  value={newMonitorParam}
                  onChange={(e) => setNewMonitorParam(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddListTag(
                        'monitoringParameters',
                        newMonitorParam,
                        () => setNewMonitorParam('')
                      );
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={() =>
                    handleAddListTag(
                      'monitoringParameters',
                      newMonitorParam,
                      () => setNewMonitorParam('')
                    )
                  }
                >
                  {tr(lang, 'addItemBtn')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. CCP Checkpoints & Critical Limits */}
      <div className="dashboard-card mb-3 mb-md-4">
        <h5 className="mb-3">{tr(lang, 'ccpConfigTitle')}</h5>
        <div className="table-responsive mb-3">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>{tr(lang, 'checkpointKeyLabel')}</th>
                <th>Rule</th>
                <th>{tr(lang, 'targetLabel')}</th>
                <th>{tr(lang, 'limitLabel')}</th>
                <th>{tr(lang, 'unitLabel')}</th>
                {canEdit && <th>{tr(lang, 'actions')}</th>}
              </tr>
            </thead>
            <tbody>
              {draft.ccpCheckpoints.map((cp, idx) => (
                <tr key={cp.key}>
                  <td>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      disabled={!canEdit}
                      value={cp.label}
                      onChange={(e) =>
                        handleUpdateCcp(idx, { label: e.target.value })
                      }
                    />
                  </td>
                  <td style={{ minWidth: '140px' }}>
                    <select
                      className="form-select form-select-sm"
                      disabled={!canEdit}
                      value={cp.direction}
                      onChange={(e) =>
                        handleUpdateCcp(idx, {
                          direction: e.target.value as 'gte' | 'lte',
                        })
                      }
                    >
                      <option value="gte">{tr(lang, 'directionGte')}</option>
                      <option value="lte">{tr(lang, 'directionLte')}</option>
                    </select>
                  </td>
                  <td style={{ width: '110px' }}>
                    <input
                      type="number"
                      step="0.01"
                      className="form-control form-control-sm mono"
                      disabled={!canEdit}
                      value={cp.target}
                      onChange={(e) =>
                        handleUpdateCcp(idx, {
                          target: Number(e.target.value),
                        })
                      }
                    />
                  </td>
                  <td style={{ width: '110px' }}>
                    <input
                      type="number"
                      step="0.01"
                      className="form-control form-control-sm mono"
                      disabled={!canEdit}
                      value={cp.limit}
                      onChange={(e) =>
                        handleUpdateCcp(idx, { limit: Number(e.target.value) })
                      }
                    />
                  </td>
                  <td style={{ width: '90px' }}>
                    <input
                      type="text"
                      className="form-control form-control-sm mono"
                      disabled={!canEdit}
                      value={cp.unit}
                      onChange={(e) =>
                        handleUpdateCcp(idx, { unit: e.target.value })
                      }
                    />
                  </td>
                  {canEdit && (
                    <td>
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm"
                        disabled={draft.ccpCheckpoints.length <= 1}
                        onClick={() => handleRemoveCcp(idx)}
                      >
                        <i className="bi bi-trash" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {canEdit && (
          <div
            className="row g-2 align-items-end p-3"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              border: '1px solid var(--line)',
              borderRadius: '6px',
            }}
          >
            <div className="col-12 col-md-6 col-xl-4">
              <label className="form-label small fw-medium mb-1">
                {tr(lang, 'checkpointKeyLabel')}
              </label>
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="e.g. Metal Detector Fe Check"
                value={newCcpLabel}
                onChange={(e) => setNewCcpLabel(e.target.value)}
              />
            </div>
            <div className="col-6 col-md-3 col-xl-2">
              <label className="form-label small fw-medium mb-1">Rule</label>
              <select
                className="form-select form-select-sm"
                value={newCcpDirection}
                onChange={(e) =>
                  setNewCcpDirection(e.target.value as 'gte' | 'lte')
                }
              >
                <option value="gte">{tr(lang, 'directionGte')}</option>
                <option value="lte">{tr(lang, 'directionLte')}</option>
              </select>
            </div>
            <div className="col-6 col-md-3 col-xl-2">
              <label className="form-label small fw-medium mb-1">
                {tr(lang, 'targetLabel')}
              </label>
              <input
                type="number"
                step="0.01"
                className="form-control form-control-sm mono"
                value={newCcpTarget}
                onChange={(e) => setNewCcpTarget(e.target.value)}
              />
            </div>
            <div className="col-6 col-md-4 col-xl-2">
              <label className="form-label small fw-medium mb-1">
                {tr(lang, 'limitLabel')}
              </label>
              <input
                type="number"
                step="0.01"
                className="form-control form-control-sm mono"
                value={newCcpLimit}
                onChange={(e) => setNewCcpLimit(e.target.value)}
              />
            </div>
            <div className="col-6 col-md-4 col-xl-1">
              <label className="form-label small fw-medium mb-1">
                {tr(lang, 'unitLabel')}
              </label>
              <input
                type="text"
                className="form-control form-control-sm mono"
                value={newCcpUnit}
                onChange={(e) => setNewCcpUnit(e.target.value)}
              />
            </div>
            <div className="col-12 col-md-4 col-xl-1">
              <button
                type="button"
                className="btn btn-primary btn-sm w-100"
                onClick={handleAddCcp}
              >
                <span className="d-xl-none">+ {tr(lang, 'addItemBtn')}</span>
                <span className="d-none d-xl-inline">+</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. Inspection Checklists Editor */}
      <div className="dashboard-card mb-3 mb-md-4">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <h5 className="mb-0">{tr(lang, 'checklistsConfigTitle')}</h5>
          <div className="btn-group" role="group">
            {(['Halal', 'MeSTI', 'HACCP'] as ComplianceStandard[]).map((std) => (
              <button
                key={std}
                type="button"
                className={`btn btn-sm ${
                  activeChecklistStd === std
                    ? 'btn-primary'
                    : 'btn-outline-primary'
                }`}
                onClick={() => setActiveChecklistStd(std)}
              >
                {std}
              </button>
            ))}
          </div>
        </div>

        <div className="d-flex flex-column gap-2 mb-3">
          {(draft.checklists[activeChecklistStd] || []).map((q, idx) => (
            <div key={idx} className="d-flex align-items-center gap-2">
              <span
                className="mono"
                style={{ width: '24px', color: 'var(--muted)' }}
              >
                {idx + 1}.
              </span>
              <input
                type="text"
                className="form-control form-control-sm"
                disabled={!canEdit}
                value={q}
                onChange={(e) =>
                  handleUpdateChecklistItem(
                    activeChecklistStd,
                    idx,
                    e.target.value
                  )
                }
              />
              {canEdit && (
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  disabled={(draft.checklists[activeChecklistStd] || []).length <= 1}
                  onClick={() =>
                    handleRemoveChecklistItem(activeChecklistStd, idx)
                  }
                >
                  <i className="bi bi-trash" />
                </button>
              )}
            </div>
          ))}
        </div>

        {canEdit && (
          <div className="input-group input-group-sm">
            <input
              type="text"
              className="form-control"
              placeholder={`Add ${activeChecklistStd} verification question...`}
              value={newChecklistItem}
              onChange={(e) => setNewChecklistItem(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-outline-primary"
              onClick={() => handleAddChecklistItem(activeChecklistStd)}
            >
              {tr(lang, 'addItemBtn')}
            </button>
          </div>
        )}
      </div>

      {/* 5. Storage Requirements & Supplier Verification */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-lg-6">
          <div className="dashboard-card h-100">
            <h5 className="mb-3">{tr(lang, 'storageConfigTitle')}</h5>
            <div className="d-flex flex-column gap-2 mb-3">
              {draft.storageRequirements.map((z) => (
                <div
                  key={z.id}
                  className="d-flex align-items-start justify-content-between gap-2 p-2"
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: '6px',
                  }}
                >
                  <div className="min-w-0">
                    <div className="fw-medium" style={{ fontSize: '13.5px' }}>
                      {z.zoneName} ·{' '}
                      <span className="mono" style={{ color: 'var(--blue)' }}>
                        {z.tempRange}
                      </span>
                    </div>
                    <div style={{ fontSize: '12.5px', color: 'var(--muted)' }}>
                      {z.humidityOrNote}
                    </div>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm flex-shrink-0"
                      onClick={() => handleRemoveStorageZone(z.id)}
                    >
                      <i className="bi bi-trash" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {canEdit && (
              <div className="row g-2 align-items-end">
                <div className="col-12 col-sm-6">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Zone name (e.g. Dry Store)"
                    value={newZoneName}
                    onChange={(e) => setNewZoneName(e.target.value)}
                  />
                </div>
                <div className="col-12 col-sm-6">
                  <input
                    type="text"
                    className="form-control form-control-sm mono"
                    placeholder="15 – 25 °C"
                    value={newTempRange}
                    onChange={(e) => setNewTempRange(e.target.value)}
                  />
                </div>
                <div className="col-12 d-flex gap-2">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Notes"
                    value={newZoneNote}
                    onChange={(e) => setNewZoneNote(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm text-nowrap"
                    onClick={handleAddStorageZone}
                  >
                    + {tr(lang, 'addItemBtn')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="col-12 col-lg-6">
          <div className="dashboard-card h-100">
            <h5 className="mb-3">{tr(lang, 'supplierVerifyConfigTitle')}</h5>

            <div className="form-check form-switch mb-2">
              <input
                className="form-check-input"
                type="checkbox"
                id="cfg-req-halal"
                disabled={!canEdit}
                checked={draft.supplierVerification.requireHalalCert}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    supplierVerification: {
                      ...prev.supplierVerification,
                      requireHalalCert: e.target.checked,
                    },
                  }))
                }
              />
              <label className="form-check-label" htmlFor="cfg-req-halal">
                {tr(lang, 'requireHalalCertLabel')}
              </label>
            </div>

            <div className="form-check form-switch mb-3">
              <input
                className="form-check-input"
                type="checkbox"
                id="cfg-block-exp"
                disabled={!canEdit}
                checked={draft.supplierVerification.blockExpiredCertOnReceive}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    supplierVerification: {
                      ...prev.supplierVerification,
                      blockExpiredCertOnReceive: e.target.checked,
                    },
                  }))
                }
              />
              <label className="form-check-label" htmlFor="cfg-block-exp">
                {tr(lang, 'blockExpiredCertLabel')}
              </label>
            </div>

            <div className="mb-3" style={{ maxWidth: '280px' }}>
              <label className="form-label small fw-medium mb-1">
                {tr(lang, 'expiryWarningDaysLabel')}
              </label>
              <input
                type="number"
                min="1"
                max="365"
                className="form-control form-control-sm mono"
                disabled={!canEdit}
                value={draft.supplierVerification.expiryWarningDays}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    supplierVerification: {
                      ...prev.supplierVerification,
                      expiryWarningDays: Number(e.target.value) || 30,
                    },
                  }))
                }
              />
            </div>

            <label className="form-label small fw-medium mb-1">
              {tr(lang, 'incomingChecksLabel')}
            </label>
            <div className="d-flex flex-column gap-2 mb-2">
              {draft.supplierVerification.requiredChecks.map((chk, idx) => (
                <div key={idx} className="d-flex align-items-center gap-2">
                  <span
                    className="mono"
                    style={{ width: '20px', color: 'var(--muted)' }}
                  >
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    disabled={!canEdit}
                    value={chk}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        supplierVerification: {
                          ...prev.supplierVerification,
                          requiredChecks:
                            prev.supplierVerification.requiredChecks.map(
                              (item, i) => (i === idx ? e.target.value : item)
                            ),
                        },
                      }))
                    }
                  />
                  {canEdit && (
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm"
                      disabled={
                        draft.supplierVerification.requiredChecks.length <= 1
                      }
                      onClick={() => handleRemoveIncomingCheck(idx)}
                    >
                      <i className="bi bi-trash" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {canEdit && (
              <div className="input-group input-group-sm">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Add incoming receiving check..."
                  value={newIncomingCheck}
                  onChange={(e) => setNewIncomingCheck(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={handleAddIncomingCheck}
                >
                  {tr(lang, 'addItemBtn')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {canEdit && (
        <div className="d-flex justify-content-end">
          <button type="submit" className="btn btn-primary">
            <i className="bi bi-check2-circle me-2" />
            {tr(lang, 'saveConfigBtn')}
          </button>
        </div>
      )}
    </form>
  );
};
