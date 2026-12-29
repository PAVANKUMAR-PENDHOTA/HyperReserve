import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import { Button, Card } from './ui';

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('HyperReserve UI error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="center-page">
          <Card className="max-w-md text-center">
            <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
              <ShieldAlert />
            </div>
            <h1 className="mt-4 text-xl font-bold text-ink-900">This screen hit an unexpected error</h1>
            <p className="mt-2 text-sm text-slate-500">
              Your reservation is not assumed to have succeeded. Check your reservation history before retrying a payment.
            </p>
            {import.meta.env.DEV && this.state.error && (
              <details className="mt-4 rounded-lg bg-slate-50 p-3 text-left">
                <summary className="cursor-pointer text-sm font-semibold text-slate-700">Developer error details</summary>
                <pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap break-words text-xs text-rose-700">
                  {this.state.error.stack || this.state.error.message}
                </pre>
              </details>
            )}
            <Button className="mt-5 justify-center" onClick={() => window.location.assign('/')}>
              <RefreshCw className="h-4 w-4" />Reload application
            </Button>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
