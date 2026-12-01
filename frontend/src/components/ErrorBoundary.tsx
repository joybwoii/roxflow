import React from 'react';
import { Button, Card } from './ui';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected application error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F9F9FB] p-6">
          <Card className="max-w-md w-full p-8 text-center space-y-4">
            <h2 className="text-xl font-bold text-zinc-900">Something went wrong</h2>
            <p className="text-sm text-zinc-600">{this.state.message}</p>
            <Button onClick={() => window.location.reload()}>Reload Userox flow</Button>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}
