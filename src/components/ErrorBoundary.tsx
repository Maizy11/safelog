import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let parsedDetail: string | null = null;
    try {
      const parsed = JSON.parse(this.state.errorMessage);
      if (parsed && parsed.error && parsed.path) {
        parsedDetail = `${parsed.operationType?.toUpperCase() || 'OP'} on ${parsed.path}: ${parsed.error}`;
      }
    } catch {
      parsedDetail = null;
    }

    return (
      <div
        className="min-vh-100 d-flex align-items-center justify-content-center p-4"
        style={{ backgroundColor: 'var(--paper)' }}
      >
        <div
          className="dashboard-card"
          style={{ maxWidth: '540px', width: '100%' }}
        >
          <div className="d-flex align-items-center gap-2 mb-2">
            <i
              className="bi bi-exclamation-octagon"
              style={{ color: 'var(--fail)', fontSize: '22px' }}
            />
            <h4 className="mb-0">Unable to complete request</h4>
          </div>
          <p style={{ color: 'var(--muted)', fontSize: '14px' }}>
            {parsedDetail || this.state.errorMessage}
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => window.location.reload()}
          >
            Reload SafeLog
          </button>
        </div>
      </div>
    );
  }
}
