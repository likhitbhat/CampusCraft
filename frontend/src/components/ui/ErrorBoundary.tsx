import React from "react";
import { ArrowClockwise, Warning } from "@phosphor-icons/react";
import { Button } from "./button";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || "Unexpected rendering error." };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#a16207]/25 bg-[#fef3c7]/60 text-[#854d0e]">
            <Warning size={20} />
          </div>
          <h1 className="font-display heading-3 mt-4 text-[#1f1b16]">Something went wrong</h1>
          <p className="mt-2 text-sm text-[#5e554a]">{this.state.message}</p>
          <Button
            variant="navy"
            className="mt-6"
            onClick={() => window.location.reload()}
          >
            <ArrowClockwise size={16} />
            <span>Reload page</span>
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}
