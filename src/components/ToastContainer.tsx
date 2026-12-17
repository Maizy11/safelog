import React from 'react';
import { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({
  toasts,
  onDismiss,
}) => {
  if (toasts.length === 0) return null;
  return (
    <div className="sl-toast-container sl-no-print" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className="sl-toast" role="status">
          <div className="d-flex align-items-center gap-2">
            <i className="bi bi-check-circle-fill" style={{ color: 'var(--green)' }} />
            <span>{toast.text}</span>
          </div>
          <button
            type="button"
            className="btn-close"
            style={{ fontSize: '0.65rem' }}
            aria-label="Close"
            onClick={() => onDismiss(toast.id)}
          />
        </div>
      ))}
    </div>
  );
};
