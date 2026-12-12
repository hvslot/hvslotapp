import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || 'Unexpected application error.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('HVSlot ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-cream text-espresso flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl border-2 border-champagne p-6 space-y-3 text-center">
            <h1 className="text-lg font-bold text-espresso">Something went wrong</h1>
            <p className="text-xs text-slate leading-relaxed break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 min-h-[42px] rounded-xl bg-sunburst text-espresso font-bold text-xs"
            >
              Reload HVSlot
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
