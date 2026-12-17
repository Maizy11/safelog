import React from 'react';
import { tr } from '../i18n';
import { Language } from '../types';

interface TableToolbarProps {
  lang: Language;
  filterText: string;
  onFilterChange: (value: string) => void;
  onDownloadCsv: () => void;
  title?: string;
  extraRight?: React.ReactNode;
}

export const TableToolbar: React.FC<TableToolbarProps> = ({
  lang,
  filterText,
  onFilterChange,
  onDownloadCsv,
  title,
  extraRight,
}) => {
  return (
    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
      {title ? <h5 className="mb-0">{title}</h5> : <div />}
      <div className="d-flex flex-wrap align-items-center gap-2 w-100 w-md-auto justify-content-md-end">
        {extraRight}
        <div
          className="input-group input-group-sm flex-grow-1 flex-md-grow-0"
          style={{ minWidth: '150px', maxWidth: '240px' }}
        >
          <span className="input-group-text">
            <i className="bi bi-search" style={{ color: 'var(--muted)' }} />
          </span>
          <input
            type="text"
            className="form-control form-control-sm"
            placeholder={tr(lang, 'searchPlaceholder')}
            value={filterText}
            onChange={(e) => onFilterChange(e.target.value)}
            aria-label={tr(lang, 'searchPlaceholder')}
          />
        </div>
        <button
          type="button"
          className="btn btn-outline-primary btn-sm text-nowrap flex-shrink-0"
          onClick={onDownloadCsv}
        >
          <i className="bi bi-download me-1" />
          <span className="d-none d-sm-inline">{tr(lang, 'downloadCsv')}</span>
          <span className="d-sm-none">CSV</span>
        </button>
      </div>
    </div>
  );
};
