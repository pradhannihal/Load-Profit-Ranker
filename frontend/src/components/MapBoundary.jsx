import { Component } from "react";

/** If the map can't load or crashes, the rest of the screen stays. */
export default class MapBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail("no_map");
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
