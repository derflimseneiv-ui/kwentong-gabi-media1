import React from 'react';
import { Radio, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onRecoverToFeed?: () => void;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.warn('KwentongGabi recovery boundary caught render error:', error?.message || error, info?.componentStack);
  }

  private handleRecover = () => {
    try {
      if (typeof window !== 'undefined' && window.location.pathname !== '/') {
        window.history.replaceState({ kgNav: true, kind: 'base', tab: 'feed' }, '', '/');
      }
    } catch {
      // Ignore history restrictions in embedded WebViews
    }

    if (this.props.onRecoverToFeed) {
      try {
        this.props.onRecoverToFeed();
      } catch {
        // Ignore callback failure
      }
    }

    this.setState({ hasError: false });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-[60vh] w-full bg-[#09090b] text-zinc-100 flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-[#160a0f] border border-[#4a202d] rounded-3xl p-6 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-[#9f1d35] via-rose-600 to-amber-500 flex items-center justify-center shadow-lg shadow-rose-950/60">
            <Radio className="w-7 h-7 text-white" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-extrabold text-zinc-100">
              {this.props.fallbackTitle || 'KwentongGabi · Midnight Radio'}
            </h2>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Nagkaroon ng saglit na aberya sa paglipat ng pahina. I-tap ang button sa ibaba para bumalik nang maayos sa pangunahing feed.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
            <button
              type="button"
              onClick={this.handleRecover}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#9f1d35] via-rose-600 to-amber-500 hover:from-rose-600 hover:to-amber-400 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Bumalik sa KwentongGabi Feed</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
