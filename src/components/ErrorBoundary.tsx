import React from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected display error' };
  }

  componentDidCatch(error: Error) {
    console.error('Planet Savers ErrorBoundary caught error:', error);
  }

  handleRecover = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#f4f9f5] dark:bg-[#091710] text-[#0f291c] dark:text-[#eefaf2]">
          <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#11241a] p-8 border border-[#d5e5d8] dark:border-[#234332] text-center">
            <div className="mx-auto mb-4 w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold mb-2">Planet Savers Recovery</h1>
            <p className="text-sm text-[#496656] dark:text-[#9ab9a8] mb-5">
              Something interrupted the view. Your saved garden and spots are safely stored on this device.
            </p>
            <button
              onClick={this.handleRecover}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Restore View
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
