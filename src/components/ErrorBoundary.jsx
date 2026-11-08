import React, { Component } from "react";
import { LOGO } from "../utils/constants";

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("[APPLICATION/CRASH] ErrorBoundary caught an exception:", error, errorInfo);
  }

  handleReload = () => {
    window.location.href = "/";
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-neutral-950 text-white flex flex-col items-center justify-center p-6 text-center">
          <img className="w-36 mb-8" src={LOGO} alt="Netflix Logo" />
          <div className="max-w-md bg-neutral-900 border border-neutral-800 p-8 rounded-2xl shadow-2xl">
            <h1 className="text-2xl font-bold text-red-500 mb-2">
              Something went wrong
            </h1>
            <p className="text-gray-300 text-sm mb-6">
              An unexpected error occurred while rendering this page. Our team has been notified.
            </p>
            <button
              onClick={this.handleReload}
              className="px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition"
            >
              Back to Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
