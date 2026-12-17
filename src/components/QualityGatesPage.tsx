import React, { useMemo, useState } from 'react';
import { tr } from '../i18n';
import {
  AppState,
  BatchGateRecord,
  GateParameterTemplate,
  GateParameterValue,
  GateStageKey,
  Language,
  ProductType,
  User,
} from '../types';
import { buildDefaultGateTemplate } from '../factoryPresets';
import {
  canCreateProductionRecords,
  downloadCSV,
  getBatchGateProgress,
  getProductTypeOptions,
} from '../utils/helpers';
import { TableToolbar } from './TableToolbar';

interface QualityGatesPageProps {
  lang: Language;
  user: User;
  state: AppState;
  onSaveGateEvaluation: (
    batchId: string,
    stageKey: GateStageKey,
    record: BatchGateRecord
  ) => void;
  onAddGateParam: (
    productType: ProductType,
    stageKey: GateStageKey,
    param: GateParameterTemplate
  ) => void;
}

export const QualityGatesPage: React.FC<QualityGatesPageProps> = ({
  lang,
  user,
  state,
  onSaveGateEvaluation,
  onAddGateParam,
}) => {
  const canEdit = canCreateProductionRecords(user.role);
  const [tab, setTab] = useState<'execution' | 'templates'>('execution');
  const [selectedBatchId, setSelectedBatchId] = useState(
    state.batches.find((b) => b.status === 'In Progress')?.id ||
      state.batches[0]?.id ||
      ''
  );
  const [activeStage, setActiveStage] = useState<GateStageKey | null>(null);
  const [paramInputs, setParamInputs] = useState<
    Record<string, string>
  >({});
  const [deviationNote, setDeviationNote] = useState('');
  const [stageErr, setStageErr] = useState('');

  const productTypes = useMemo(() => getProductTypeOptions(state), [state]);

  // Template editor state
  const [tplType, setTplType] = useState<ProductType>(
    productTypes[0] || 'Packaged Food'
  );
  const selectedTplType = productTypes.includes(tplType)
    ? tplType
    : productTypes[0] || 'Packaged Food';
  const [tplStage, setTplStage] = useState<GateStageKey>('receiving');
  const [newParamName, setNewParamName] = useState('');
  const [newParamType, setNewParamType] = useState<
    'numeric' | 'boolean' | 'duration' | 'count'
  >('numeric');
  const [newParamUnit, setNewParamUnit] = useState('°C');
  const [newParamMin, setNewParamMin] = useState('0');
  const [newParamMax, setNewParamMax] = useState('10');
  const [quickFilter, setQuickFilter] = useState('');

  const productMap = useMemo(
    () => new Map(state.products.map((p) => [p.id, p])),
    [state.products]
  );

  const selectedBatch = state.batches.find((b) => b.id === selectedBatchId) || state.batches[0];
  const selectedProd = selectedBatch
    ? productMap.get(selectedBatch.productId)
    : undefined;
  const targetProdType = selectedProd?.type || productTypes[0] || 'Packaged Food';
  const activeTemplate =
    state.gateTemplates.find((t) => t.productType === targetProdType) ||
    buildDefaultGateTemplate(targetProdType);

  const openStageModal = (stageKey: GateStageKey) => {
    setStageErr('');
    setDeviationNote('');
    const existing = selectedBatch?.gates.find((g) => g.stageKey === stageKey);
    const initial: Record<string, string> = {};
    existing?.values.forEach((v) => {
      initial[v.paramId] = v.value === '' ? '' : String(v.value);
    });
    setParamInputs(initial);
    setActiveStage(stageKey);
  };

  const handleEvaluateStage = (asDeviation: boolean) => {
    if (!selectedBatch || !activeStage || !activeTemplate) return;
    setStageErr('');

    const stageTpl = activeTemplate.stages.find(
      (s) => s.stageKey === activeStage
    );
    if (!stageTpl) return;

    const evaluatedValues: GateParameterValue[] = [];
    for (const p of stageTpl.parameters) {
      const raw = paramInputs[p.id] ?? '';
      if (raw === '') {
        setStageErr(tr(lang, 'requiredField'));
        return;
      }
      if (p.type === 'boolean') {
        const passed = raw === 'Pass';
        evaluatedValues.push({
          paramId: p.id,
          value: raw === 'Pass' ? 'Pass' : 'Fail',
          passed,
        });
      } else {
        const num = Number(raw);
        if (Number.isNaN(num)) {
          setStageErr(tr(lang, 'ccpValueInvalid'));
          return;
        }
        const minOk = p.min === undefined || num >= p.min;
        const maxOk = p.max === undefined || num <= p.max;
        evaluatedValues.push({
          paramId: p.id,
          value: num,
          passed: minOk && maxOk,
        });
      }
    }

    const allPassed = evaluatedValues.every((v) => v.passed);
    if (!allPassed && !asDeviation) {
      setStageErr(
        'One or more parameters failed specification. Record a deviation to advance, or correct the measurement.'
      );
      return;
    }
    if (asDeviation && !deviationNote.trim()) {
      setStageErr(tr(lang, 'requiredField'));
      return;
    }

    const prevGate = selectedBatch.gates.find((g) => g.stageKey === activeStage);
    const updated: BatchGateRecord = {
      stageKey: activeStage,
      status: asDeviation ? 'Deviation' : 'Passed',
      firstPass: prevGate?.status === 'Pending' && !asDeviation,
      deviationNote: asDeviation ? deviationNote.trim() : undefined,
      completedAt: new Date().toISOString(),
      completedBy: user.name,
      durationFromPrevMinutes: 35,
      values: evaluatedValues,
    };

    onSaveGateEvaluation(selectedBatch.id, activeStage, updated);
    setActiveStage(null);
  };

  const handleAddTemplateParam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newParamName.trim()) return;
    onAddGateParam(selectedTplType, tplStage, {
      id: `custom_${Date.now()}`,
      name: newParamName.trim(),
      type: newParamType,
      unit: newParamType === 'boolean' ? undefined : newParamUnit,
      min: newParamType === 'boolean' ? undefined : Number(newParamMin),
      max: newParamType === 'boolean' ? undefined : Number(newParamMax),
    });
    setNewParamName('');
  };

  const currentTplView =
    state.gateTemplates.find((t) => t.productType === selectedTplType) ||
    buildDefaultGateTemplate(selectedTplType);

  const stageTableRows = (selectedBatch?.gates || []).filter((g) => {
    if (!quickFilter.trim()) return true;
    const q = quickFilter.toLowerCase();
    return (
      tr(lang, `stage_${g.stageKey}`).toLowerCase().includes(q) ||
      g.status.toLowerCase().includes(q)
    );
  });

  const handleExport = () => {
    if (!selectedBatch) return;
    downloadCSV(
      `safelog-gates-${selectedBatch.id}.csv`,
      ['Batch ID', 'Stage', 'Status', 'First Pass', 'Completed By', 'Deviation Note'],
      stageTableRows.map((g) => [
        selectedBatch.id,
        tr(lang, `stage_${g.stageKey}`),
        tr(lang, g.status),
        g.firstPass ? 'Yes' : 'No',
        g.completedBy || '—',
        g.deviationNote || '—',
      ])
    );
  };

  return (
    <div>
      <div className="sl-page-header d-flex flex-wrap align-items-end justify-content-between gap-2">
        <div>
          <h2>{tr(lang, 'gatesTitle')}</h2>
          <p>{tr(lang, 'gatesSubtitle')}</p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button
            type="button"
            className={`btn btn-sm ${
              tab === 'execution' ? 'btn-primary' : 'btn-outline-primary'
            }`}
            onClick={() => setTab('execution')}
          >
            {tr(lang, 'batchGateExecutionTab')}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${
              tab === 'templates' ? 'btn-primary' : 'btn-outline-primary'
            }`}
            onClick={() => setTab('templates')}
          >
            {tr(lang, 'gateTemplatesTab')}
          </button>
        </div>
      </div>

      {tab === 'execution' ? (
        <>
          <div className="dashboard-card mb-4">
            <div className="row g-3 align-items-center">
              <div className="col-12 col-md-5">
                <label className="form-label fw-medium">
                  {tr(lang, 'batchLabel').split(' ')[0]}
                </label>
                <select
                  className="form-select mono"
                  value={selectedBatch?.id || ''}
                  onChange={(e) => setSelectedBatchId(e.target.value)}
                >
                  {state.batches.map((b) => {
                    const p = productMap.get(b.productId);
                    return (
                      <option key={b.id} value={b.id}>
                        {b.id} — {p?.name} ({tr(lang, b.status)})
                      </option>
                    );
                  })}
                </select>
              </div>
              {selectedBatch && (
                <div className="col-12 col-md-7">
                  <div style={{ fontSize: '13px', color: 'var(--muted)' }}>
                    {tr(lang, 'gateProgress')} ({selectedProd?.type})
                  </div>
                  {(() => {
                    const gp = getBatchGateProgress(selectedBatch);
                    return (
                      <div className="d-flex align-items-center gap-3 mt-1">
                        <div
                          style={{
                            flex: 1,
                            height: '10px',
                            backgroundColor: 'var(--donut-track)',
                            borderRadius: '4px',
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${gp.percent}%`,
                              height: '100%',
                              backgroundColor: 'var(--green)',
                            }}
                          />
                        </div>
                        <span className="mono fw-semibold">
                          {gp.completed}/{gp.total} ({gp.percent}%)
                        </span>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>

          <div className="dashboard-card">
            <TableToolbar
              lang={lang}
              title={selectedBatch ? `${selectedBatch.id} Gates` : tr(lang, 'gatesTitle')}
              filterText={quickFilter}
              onFilterChange={setQuickFilter}
              onDownloadCsv={handleExport}
            />
            <div className="table-responsive">
              <table className="table sl-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Stage</th>
                    <th>Parameters</th>
                    <th>{tr(lang, 'status')}</th>
                    <th>{tr(lang, 'notes')}</th>
                    <th>{tr(lang, 'actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {stageTableRows.map((gate, idx) => {
                    const prevGate =
                      idx > 0 ? selectedBatch!.gates[idx - 1] : null;
                    const canAdvance =
                      !prevGate ||
                      prevGate.status === 'Passed' ||
                      prevGate.status === 'Deviation';
                    const stageTpl = activeTemplate?.stages.find(
                      (s) => s.stageKey === gate.stageKey
                    );
                    const badgeCls =
                      gate.status === 'Passed'
                        ? 'sl-badge-success'
                        : gate.status === 'Deviation'
                        ? 'sl-badge-warning'
                        : 'sl-badge-secondary';

                    return (
                      <tr key={gate.stageKey}>
                        <td className="mono">{idx + 1}</td>
                        <td className="fw-medium">
                          {tr(lang, `stage_${gate.stageKey}`)}
                        </td>
                        <td style={{ fontSize: '12.5px' }}>
                          {stageTpl?.parameters.map((p) => {
                            const valObj = gate.values.find(
                              (v) => v.paramId === p.id
                            );
                            return (
                              <div key={p.id}>
                                {p.name}:{' '}
                                <span className="mono fw-medium">
                                  {valObj?.value !== '' && valObj?.value !== undefined
                                    ? `${valObj.value}${p.unit ? ' ' + p.unit : ''}`
                                    : '—'}
                                </span>
                              </div>
                            );
                          })}
                        </td>
                        <td>
                          <span className={`sl-badge ${badgeCls}`}>
                            {tr(lang, gate.status)}
                          </span>
                        </td>
                        <td style={{ fontSize: '13px', color: 'var(--muted)' }}>
                          {gate.deviationNote || '—'}
                        </td>
                        <td>
                          {canEdit && (
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm"
                              disabled={!canAdvance}
                              title={
                                !canAdvance ? tr(lang, 'gateLockedMsg') : undefined
                              }
                              onClick={() => openStageModal(gate.stageKey)}
                            >
                              {tr(lang, 'recordGateCheck')}
                            </button>
                          )}
                          {!canAdvance && (
                            <div
                              style={{
                                fontSize: '11px',
                                color: 'var(--muted)',
                                marginTop: '3px',
                              }}
                            >
                              {tr(lang, 'gateLockedMsg')}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Templates Config Tab */
        <div className="dashboard-card">
          <div className="d-flex flex-wrap gap-2 mb-4">
            {productTypes.map((pt) => (
              <button
                key={pt}
                type="button"
                className={`btn btn-sm ${
                  selectedTplType === pt ? 'btn-primary' : 'btn-outline-primary'
                }`}
                onClick={() => setTplType(pt)}
              >
                {tr(lang, pt)}
              </button>
            ))}
          </div>

          {canEdit && (
            <form
              onSubmit={handleAddTemplateParam}
              className="row g-2 align-items-end p-3 mb-4"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                color: 'var(--ink)',
                border: '1px solid var(--line)',
                borderRadius: '6px',
              }}
            >
              <div className="col-12 col-md-6 col-xl-3">
                <label className="form-label small fw-medium mb-1">Stage</label>
                <select
                  className="form-select form-select-sm"
                  value={tplStage}
                  onChange={(e) => setTplStage(e.target.value as GateStageKey)}
                >
                  {currentTplView?.stages.map((s) => (
                    <option key={s.stageKey} value={s.stageKey}>
                      {tr(lang, `stage_${s.stageKey}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-12 col-md-6 col-xl-3">
                <label className="form-label small fw-medium mb-1">
                  {tr(lang, 'parameterLabel')}
                </label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={newParamName}
                  onChange={(e) => setNewParamName(e.target.value)}
                  placeholder="e.g. Vacuum Pressure"
                />
              </div>
              <div className="col-6 col-md-3 col-xl-2">
                <label className="form-label small fw-medium mb-1">Type</label>
                <select
                  className="form-select form-select-sm"
                  value={newParamType}
                  onChange={(e) =>
                    setNewParamType(
                      e.target.value as
                        | 'numeric'
                        | 'boolean'
                        | 'duration'
                        | 'count'
                    )
                  }
                >
                  <option value="numeric">Numeric</option>
                  <option value="boolean">Pass / Fail</option>
                  <option value="duration">Duration</option>
                  <option value="count">Count</option>
                </select>
              </div>
              {newParamType !== 'boolean' && (
                <>
                  <div className="col-6 col-md-3 col-xl-1">
                    <label className="form-label small fw-medium mb-1">Unit</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={newParamUnit}
                      onChange={(e) => setNewParamUnit(e.target.value)}
                    />
                  </div>
                  <div className="col-6 col-md-3 col-xl-1">
                    <label className="form-label small fw-medium mb-1">Min</label>
                    <input
                      type="number"
                      step="0.01"
                      className="form-control form-control-sm mono"
                      value={newParamMin}
                      onChange={(e) => setNewParamMin(e.target.value)}
                    />
                  </div>
                  <div className="col-6 col-md-3 col-xl-1">
                    <label className="form-label small fw-medium mb-1">Max</label>
                    <input
                      type="number"
                      step="0.01"
                      className="form-control form-control-sm mono"
                      value={newParamMax}
                      onChange={(e) => setNewParamMax(e.target.value)}
                    />
                  </div>
                </>
              )}
              <div className="col-12 col-xl-1">
                <button type="submit" className="btn btn-primary btn-sm w-100">
                  <span className="d-xl-none">+ {tr(lang, 'addItemBtn')}</span>
                  <span className="d-none d-xl-inline">+</span>
                </button>
              </div>
            </form>
          )}

          <div className="row g-3">
            {currentTplView?.stages.map((st, idx) => (
              <div key={st.stageKey} className="col-12 col-md-6">
                <div
                  className="p-3 h-100"
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: '6px',
                  }}
                >
                  <div className="fw-semibold mb-2">
                    {idx + 1}. {tr(lang, `stage_${st.stageKey}`)}
                  </div>
                  <ul className="mb-0 ps-3" style={{ fontSize: '13.5px' }}>
                    {st.parameters.map((p) => (
                      <li key={p.id} className="mb-1">
                        <span className="fw-medium">{p.name}</span>{' '}
                        <span className="sl-badge sl-badge-secondary">
                          {p.type}
                        </span>{' '}
                        {p.type !== 'boolean' && (
                          <span className="mono" style={{ color: 'var(--muted)' }}>
                            ({p.min} – {p.max} {p.unit})
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stage Evaluation Modal */}
      {activeStage && activeTemplate && (
        <div
          className="modal d-block"
          tabIndex={-1}
          role="dialog"
          style={{ backgroundColor: 'rgba(11, 22, 38, 0.55)' }}
          onClick={() => setActiveStage(null)}
        >
          <div
            className="modal-dialog modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content" style={{ borderRadius: '6px' }}>
              <div className="modal-header">
                <h5 className="modal-title">
                  {tr(lang, `stage_${activeStage}`)} —{' '}
                  <span className="mono">{selectedBatch?.id}</span>
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setActiveStage(null)}
                />
              </div>
              <div className="modal-body">
                {stageErr && (
                  <div className="sl-alert sl-alert-danger mb-3">
                    {stageErr}
                  </div>
                )}
                {activeTemplate.stages
                  .find((s) => s.stageKey === activeStage)
                  ?.parameters.map((p) => (
                    <div key={p.id} className="mb-3">
                      <label className="form-label fw-medium">
                        {p.name}{' '}
                        {p.type !== 'boolean' && (
                          <span
                            className="mono"
                            style={{ fontSize: '12px', color: 'var(--muted)' }}
                          >
                            ({p.min} – {p.max} {p.unit})
                          </span>
                        )}
                      </label>
                      {p.type === 'boolean' ? (
                        <select
                          className="form-select"
                          value={paramInputs[p.id] || ''}
                          onChange={(e) =>
                            setParamInputs((prev) => ({
                              ...prev,
                              [p.id]: e.target.value,
                            }))
                          }
                        >
                          <option value="">{tr(lang, 'selectOption')}</option>
                          <option value="Pass">{tr(lang, 'pass')}</option>
                          <option value="Fail">{tr(lang, 'fail')}</option>
                        </select>
                      ) : (
                        <input
                          type="number"
                          step="0.01"
                          className="form-control mono"
                          value={paramInputs[p.id] || ''}
                          onChange={(e) =>
                            setParamInputs((prev) => ({
                              ...prev,
                              [p.id]: e.target.value,
                            }))
                          }
                        />
                      )}
                    </div>
                  ))}
                <div className="mb-2">
                  <label className="form-label fw-medium">
                    {tr(lang, 'deviationNoteLabel')}
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    value={deviationNote}
                    onChange={(e) => setDeviationNote(e.target.value)}
                    placeholder="Required only when recording a deviation"
                  />
                </div>
              </div>
              <div className="modal-footer justify-content-between">
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => handleEvaluateStage(true)}
                >
                  {tr(lang, 'markDeviation')}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleEvaluateStage(false)}
                >
                  {tr(lang, 'save')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
