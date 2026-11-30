import { Component } from "react";
import PublicError from "../pages/PublicError";

export default class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      return <PublicError resetError={this.reset} />;
    }
    return this.props.children;
  }
}