import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#fff9ec] p-6 text-[#2a2017]">
          <div className="w-full max-w-md rounded-[22px] border-2 border-amber-300 bg-white p-6 text-center shadow-xl">
            <h1 className="font-display text-2xl font-bold text-orange-600">Oops! Something went wrong</h1>
            <p className="mt-2 text-sm text-[#564435]">
              Tap the button below to jump right back into Classic Checkers (Draughts)!
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-[14px] bg-orange-500 px-6 py-2.5 text-sm font-bold text-white shadow hover:bg-orange-600"
            >
              Play Again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
