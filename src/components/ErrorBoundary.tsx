import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed && typeof parsed.error === 'string') {
          friendlyMessage = parsed.error;
        }
      } catch {
        // Non-JSON error message; display as-is
      }

      return (
        <div className="min-h-screen bg-[#FAF9F6] text-[#161817] flex items-center justify-center p-6">
          <div className="w-full max-w-lg bg-white border border-[#E5E2DC] rounded-xl p-8">
            <p className="text-xs font-medium tracking-wide text-[#991B1B] mb-2">
              Unable to complete request
            </p>
            <h1 className="font-display text-2xl font-semibold text-[#161817] mb-3">
              Something went wrong
            </h1>
            <p className="text-sm text-[#4A4E4C] leading-relaxed mb-6 break-words">
              {friendlyMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
