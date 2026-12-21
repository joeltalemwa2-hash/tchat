import { Component, type ErrorInfo, type ReactNode } from 'react';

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
    console.error('Tchat encountered an unexpected error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="grid min-h-screen place-items-center px-6 text-center">
          <div className="max-w-sm">
            <img className="mx-auto h-12 w-12" src={`${import.meta.env.BASE_URL}tchat-mark.svg`} alt="" />
            <h1 className="mt-5 text-2xl font-semibold text-ink">Something went wrong</h1>
            <p className="mt-2 text-sm text-muted">Reload Tchat to continue your conversation.</p>
            <button className="button-primary mt-6" onClick={() => window.location.reload()}>
              Reload app
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
