import { Component } from "react";
import { Link, useLocation } from "react-router-dom";

class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(previousProps) {
    if (this.state.hasError && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main className="page-shell error-page" role="alert">
        <p className="eyebrow">ROUTELY</p>
        <h1>Something went wrong.</h1>
        <p>We could not load this page. Return home and try again.</p>
        <Link className="button button-primary" to="/">Go to Routely home</Link>
      </main>
    );
  }
}

export default function RouteErrorBoundary({ children }) {
  const location = useLocation();
  return <ErrorBoundary resetKey={location.pathname}>{children}</ErrorBoundary>;
}
