import { Component } from 'react';

/** Shows a way out instead of a blank page if something breaks while drawing. */
export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="empty" style={{ minHeight: '80svh', alignContent: 'center' }}>
        <h1>This page stopped working</h1>
        <p>Your saved medicines are safe. Reload to continue.</p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Reload</button>
      </main>
    );
  }
}
