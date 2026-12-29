import { Component } from 'react';
import { Heart, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('Love-Space UI error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center bg-[#fff5f8] px-6 text-center">
          <div className="glass-strong max-w-sm rounded-3xl p-8">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-400 to-rose-500 shadow-lg shadow-pink-300/60">
              <Heart className="h-7 w-7 fill-white text-white" />
            </div>
            <h1 className="font-display text-xl font-bold text-[#2a1824]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#7a586b]">
              Don&apos;t worry — your chats are safe. Tap below to reload Love-Space.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 px-6 py-3 text-sm font-bold text-white shadow-md shadow-pink-300/60"
            >
              <RefreshCw className="h-4 w-4" />
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
