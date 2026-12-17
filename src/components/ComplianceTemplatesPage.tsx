import React, { useEffect, useMemo, useState } from 'react';
import { CHECKLIST_QUESTIONS, tr } from '../i18n';
import {
  AppState,
  ComplianceStandard,
  InspectionAnswer,
  Language,
  ProductType,
  User,
} from '../types';
import {
  canSubmitChecklists,
  downloadCSV,
  formatDateTime,
  getProductTypeOptions,
} from '../utils/helpers';
import { TableToolbar } from './TableToolbar';

interface ComplianceTemplatesPageProps {
  lang: Language;
  user: User;
  state: AppState;
  onSubmitChecklist: (payload: {
    standard: ComplianceStandard;
    batchId?: string;
    answers: InspectionAnswer[];
    notes: string;
    status: 'Compliant' | 'Non-Compliant';
    passedCount: number;
    applicableCount: number;
  }) => void;
}

export const ComplianceTemplatesPage: React.FC<
  ComplianceTemplatesPageProps
> = ({ lang, user, state, onSubmitChecklist }) => {
  const canSubmit = canSubmitChecklists(user.role);
  const [standard, setStandard] = useState<ComplianceStandard>('Halal');
  const [batchId, setBatchId] = useState('');
  const questions = useMemo(() => {
    const configured = state.factoryConfig?.checklists?.[standard];
    if (configured && configured.length > 0) return configured;
    return CHECKLIST_QUESTIONS[lang][standard];
  }, [state.factoryConfig, standard, lang]);
  const productTypes = useMemo(() => getProductTypeOptions(state), [state]);

  const [answers, setAnswers] = useState<(InspectionAnswer | '')[]>(() =>
    questions.map(() => '')
  );
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Table filters
  const [filterProduct, setFilterProduct] = useState('');
  const [filterProductType, setFilterProductType] = useState<'' | ProductType>('');
  const [quickFilter, setQuickFilter] = useState('');
  const [mobileTab, setMobileTab] = useState<'form' | 'list'>(
    canSubmit ? 'form' : 'list'
  );

  useEffect(() => {
    setAnswers((prev) =>
      prev.length === questions.length ? prev : questions.map(() => '')
    );
  }, [questions]);

  const batchMap = useMemo(
    () => new Map(state.batches.map((b) => [b.id, b])),
    [state.batches]
  );
  const productMap = useMemo(
    () => new Map(state.products.map((p) => [p.id, p])),
    [state.products]
  );

  const allAnswered =
    answers.length === questions.length && answers.every((a) => a !== '');
  const passedCount = answers.filter((a) => a === 'Pass').length;
  const applicableCount = answers.filter((a) => a === 'Pass' || a === 'Fail').length;
  const hasFail = answers.includes('Fail');

  const handleAnswerChange = (idx: number, val: InspectionAnswer) => {
    setAnswers((prev) => prev.map((item, i) => (i === idx ? val : item)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!allAnswered) {
      setErrorMsg(tr(lang, 'errChecklistIncompleteDynamic'));
      return;
    }
    const finalAnswers = answers as InspectionAnswer[];
    onSubmitChecklist({
      standard,
      batchId: batchId || undefined,
      answers: finalAnswers,
      notes: notes.trim(),
      status: hasFail ? 'Non-Compliant' : 'Compliant',
      passedCount,
      applicableCount,
    });
    setAnswers(questions.map(() => ''));
    setNotes('');
  };

  const handlePrintBlank = () => {
    window.print();
  };

  const filteredRecords = useMemo(() => {
    return state.complianceRecords.filter((rec) => {
      const batch = rec.batchId ? batchMap.get(rec.batchId) : undefined;
      const prod = batch ? productMap.get(batch.productId) : undefined;
      if (filterProduct && batch?.productId !== filterProduct) return false;
      if (filterProductType && prod?.type !== filterProductType) return false;
      if (quickFilter.trim()) {
        const q = quickFilter.toLowerCase();
        if (
          !rec.id.toLowerCase().includes(q) &&
          !rec.standard.toLowerCase().includes(q) &&
          !(rec.batchId?.toLowerCase().includes(q) ?? false) &&
          !rec.submittedBy.toLowerCase().includes(q) &&
          !rec.notes.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [
    state.complianceRecords,
    batchMap,
    productMap,
    filterProduct,
    filterProductType,
    quickFilter,
  ]);

  const handleExport = () => {
    downloadCSV(
      'safelog-compliance-checklists.csv',
      ['ID', 'Standard', 'Batch ID', 'Result', 'Score', 'Notes', 'Submitted By', 'Time'],
      filteredRecords.map((r) => [
        r.id,
        r.standard,
        r.batchId || '—',
        tr(lang, r.status),
        `${r.passedCount}/${r.applicableCount}`,
        r.notes,
        r.submittedBy,
        formatDateTime(r.capturedAt || r.submittedAt),
      ])
    );
  };

  return (
    <div>
      <div className="sl-page-header d-flex flex-wrap align-items-end justify-content-between gap-2 sl-no-print">
        <div>
          <h2>{tr(lang, 'complianceTitle')}</h2>
          <p>{tr(lang, 'complianceSubtitle')}</p>
        </div>
        <button
          type="button"
          className="btn btn-outline-primary btn-sm"
          onClick={handlePrintBlank}
        >
          <i className="bi bi-printer me-1" />
          {tr(lang, 'printBlankForm')}
        </button>
      </div>

      {canSubmit && (
        <div className="sl-mobile-tabs d-md-none sl-no-print">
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
            {tr(lang, 'tabRecords')} ({filteredRecords.length})
          </button>
        </div>
      )}

      {/* Form */}
      <div
        className={`dashboard-card mb-3 mb-md-4 ${
          canSubmit && mobileTab !== 'form' ? 'd-none d-md-block' : ''
        }`}
      >
        {!canSubmit ? (
          <div className="sl-alert sl-alert-info mb-0 sl-no-print">
            <i className="bi bi-info-circle me-2" />
            {tr(lang, 'readOnlyAlert')}
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {errorMsg && (
              <div className="sl-alert sl-alert-danger mb-3 sl-no-print">
                {errorMsg}
              </div>
            )}
            <div className="row g-3 mb-3">
              <div className="col-12 col-md-4">
                <label className="form-label fw-medium">
                  {tr(lang, 'standardLabel')}
                </label>
                <select
                  className="form-select"
                  value={standard}
                  onChange={(e) => {
                    const nextStd = e.target.value as ComplianceStandard;
                    setStandard(nextStd);
                    const nextQ =
                      state.factoryConfig?.checklists?.[nextStd] ||
                      CHECKLIST_QUESTIONS[lang][nextStd];
                    setAnswers(nextQ.map(() => ''));
                  }}
                >
                  <option value="Halal">Halal (JAKIM MS 1500)</option>
                  <option value="MeSTI">MeSTI (KKM)</option>
                  <option value="HACCP">HACCP (MS 1480)</option>
                </select>
              </div>
              <div className="col-12 col-md-4">
                <label className="form-label fw-medium">
                  {tr(lang, 'optionalBatchLabel')}
                </label>
                <select
                  className="form-select mono"
                  value={batchId}
                  onChange={(e) => setBatchId(e.target.value)}
                >
                  <option value="">{tr(lang, 'selectOption')}</option>
                  {state.batches.map((b) => {
                    const p = productMap.get(b.productId);
                    return (
                      <option key={b.id} value={b.id}>
                        {b.id} — {p?.name || ''}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="col-12 col-md-4 d-flex align-items-end">
                <div className="d-flex align-items-center gap-2">
                  <span style={{ color: 'var(--muted)', fontSize: '13.5px' }}>
                    {tr(lang, 'status')}:
                  </span>
                  {allAnswered ? (
                    <span
                      className={`sl-badge ${
                        hasFail ? 'sl-badge-danger' : 'sl-badge-success'
                      }`}
                    >
                      {hasFail ? tr(lang, 'Non-Compliant') : tr(lang, 'Compliant')} ·{' '}
                      {tr(lang, 'passedCountLabel')} {passedCount}{' '}
                      {tr(lang, 'ofWord')} {applicableCount}
                    </span>
                  ) : (
                    <span className="sl-badge sl-badge-secondary">
                      {tr(lang, 'passedCountLabel')} {passedCount}{' '}
                      {tr(lang, 'ofWord')} {applicableCount}
                    </span>
                  )}
                </div>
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
                {tr(lang, 'checklistItemsLabel')} — {standard}
              </div>
              {questions.map((qText, idx) => (
                <div
                  key={idx}
                  className="d-flex flex-wrap align-items-center justify-content-between gap-2 py-2"
                  style={{
                    borderBottom:
                      idx < questions.length - 1
                        ? '1px solid var(--line)'
                        : 'none',
                  }}
                >
                  <span style={{ fontSize: '14px', maxWidth: '640px' }}>
                    {idx + 1}. {qText}
                  </span>
                  <div className="d-flex flex-wrap gap-3 pt-1">
                    {(['Pass', 'Fail', 'N/A'] as InspectionAnswer[]).map(
                      (opt) => (
                        <label
                          key={opt}
                          className="d-inline-flex align-items-center gap-2"
                          style={{ fontSize: '13.5px', cursor: 'pointer', minHeight: '32px' }}
                        >
                          <input
                            type="radio"
                            name={`chk-${idx}`}
                            checked={answers[idx] === opt}
                            onChange={() => handleAnswerChange(idx, opt)}
                          />
                          <span>
                            {opt === 'Pass'
                              ? tr(lang, 'pass')
                              : opt === 'Fail'
                              ? tr(lang, 'fail')
                              : tr(lang, 'na')}
                          </span>
                        </label>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="mb-3">
              <label className="form-label fw-medium">{tr(lang, 'notes')}</label>
              <textarea
                rows={2}
                className="form-control"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary sl-no-print">
              {tr(lang, 'submit')}
            </button>
          </form>
        )}
      </div>

      {/* Records Table */}
      <div
        className={`dashboard-card sl-no-print ${
          mobileTab !== 'list' ? 'd-none d-md-block' : ''
        }`}
      >
        <TableToolbar
          lang={lang}
          title={tr(lang, 'navComplianceTemplates')}
          filterText={quickFilter}
          onFilterChange={setQuickFilter}
          onDownloadCsv={handleExport}
          extraRight={
            <>
              <select
                className="form-select form-select-sm sl-filter-select"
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
                className="form-select form-select-sm sl-filter-select"
                value={filterProductType}
                onChange={(e) =>
                  setFilterProductType(e.target.value as '' | ProductType)
                }
                aria-label={tr(lang, 'productType')}
              >
                <option value="">
                  {tr(lang, 'productType')}: {tr(lang, 'all')}
                </option>
                {productTypes.map((pt) => (
                  <option key={pt} value={pt}>
                    {tr(lang, pt)}
                  </option>
                ))}
              </select>
            </>
          }
        />

        <div className="table-responsive">
          <table className="table sl-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{tr(lang, 'standardLabel')}</th>
                <th>{tr(lang, 'batchLabel').split(' ')[0]}</th>
                <th>{tr(lang, 'status')}</th>
                <th>{tr(lang, 'passedCountLabel')}</th>
                <th>{tr(lang, 'notes')}</th>
                <th>{tr(lang, 'recordedBy')}</th>
                <th>{tr(lang, 'recordedAt')}</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="text-center py-4"
                    style={{ color: 'var(--muted)' }}
                  >
                    {tr(lang, 'noRecordsFound')}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => (
                  <tr key={r.id}>
                    <td className="mono">{r.id}</td>
                    <td>
                      <span className="sl-badge sl-badge-info">{r.standard}</span>
                    </td>
                    <td className="mono">{r.batchId || '—'}</td>
                    <td>
                      <span
                        className={`sl-badge ${
                          r.status === 'Compliant'
                            ? 'sl-badge-success'
                            : 'sl-badge-danger'
                        }`}
                      >
                        {tr(lang, r.status)}
                      </span>
                    </td>
                    <td className="mono">
                      {r.passedCount}/{r.applicableCount}
                    </td>
                    <td>{r.notes || '—'}</td>
                    <td>{r.submittedBy}</td>
                    <td className="mono">
                      {formatDateTime(r.capturedAt || r.submittedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
