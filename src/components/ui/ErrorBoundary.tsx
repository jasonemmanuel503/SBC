import { Component, type ErrorInfo, type ReactNode } from 'react';
import { captureError } from '@/lib/monitoring';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    captureError(error, { componentStack: info.componentStack || undefined });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-[18px] bg-white border border-[var(--line)] p-7 text-center shadow-sm">
            <h1 className="text-lg font-extrabold text-[var(--ink)]">Something went wrong</h1>
            <p className="mt-2 text-xs text-[var(--mut)] leading-relaxed">
              Your offline drafts (marks, attendance, and lesson logs) are still safely stored on this device. Reload the app to continue.
            </p>
            <div className="mt-5 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="h-9 px-4 rounded-[10px] bg-[var(--p)] text-white text-xs font-bold cursor-pointer"
              >
                Reload app
              </button>
              <a
                href="/"
                className="h-9 px-4 rounded-[10px] border border-[var(--line)] text-[var(--ink)] text-xs font-bold inline-flex items-center"
              >
                Go home
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
