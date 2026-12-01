import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Terjadi kesalahan aplikasi.' };
  }

  componentDidCatch(error: Error) {
    console.error('Belajarkuy ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#EFF6FF] dark:bg-[#050D1E] p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#2563EB]/30 bg-[#DCEBFF] dark:bg-[#0A1936] p-8 text-center shadow-lg">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#1D4ED8]/15 text-[#1D4ED8] dark:text-[#60A5FA]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-semibold text-[#07142C] dark:text-[#E0EEFF] mb-2">
              Terjadi Gangguan Sementara
            </h2>
            <p className="text-sm text-[#1E3A8A] dark:text-[#93C5FD] mb-6 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-medium text-[#EFF6FF] hover:bg-[#1E40AF] transition-colors cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
