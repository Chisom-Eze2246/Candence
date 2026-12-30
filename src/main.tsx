import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import { App } from './App';
import './index.css';
import { registerServiceWorker } from './services/push';
import { cleanAnalyticsEvent } from './services/analytics';

/** Shows a reload screen instead of a blank page if anything crashes. */
class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Candence runtime error:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen bg-parchment text-ink flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-paper rounded-3xl p-6 space-y-4 text-center">
          <h1 className="text-lg font-semibold">Something went wrong loading Candence</h1>
          <p className="text-sm text-stone">{this.state.message}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-xl bg-wine text-white text-sm font-medium hover:opacity-90"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }
}

registerServiceWorker();
// Dark mode was removed: forget any old Appearance choice saved on this device.
try {
  localStorage.removeItem('candence-theme');
} catch {
  /* storage blocked */
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
    <Analytics beforeSend={cleanAnalyticsEvent} />
  </StrictMode>,
);
