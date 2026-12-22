import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'An unexpected issue interrupted this view.';
    try {
      const parsed = JSON.parse(message) as { error?: string };
      if (parsed && typeof parsed.error === 'string') {
        message = parsed.error;
      }
    } catch {
      // Plain error string
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error): void {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F3EC] flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-[#E0D8CB] bg-[#FCFBF8] p-8">
            <p className="text-xs font-medium tracking-widest text-[#7C2332] mb-3">
              Editorial Notice
            </p>
            <h1 className="font-display text-3xl text-[#1A1816] mb-3">
              Something interrupted this edition.
            </h1>
            <p className="font-editorial text-[16px] leading-relaxed text-[#57524A] mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#1A1816] text-[#F7F3EC] text-sm font-medium hover:bg-[#7C2332] transition-colors cursor-pointer"
            >
              Reload Publication
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
