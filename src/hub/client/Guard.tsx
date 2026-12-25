"use client";

/**
 * A fence around a game's own screen. When a game's drawing fails, only that
 * drawing goes: the room, the menu and the Skip button stay, and the screen is
 * tried again by itself, soon after and at every new step of the game.
 */

import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  /** Whatever changes when it's worth another try, such as `table.step`. */
  at: string | number;
  /** What to show instead. */
  fallback: ReactNode;
  children: ReactNode;
}

const AGAIN_MS = 2_000;
/** Tries by the clock within one step. After that only a new step helps. */
const TRIES = 3;

export class Guard extends Component<Props, { broken: boolean }> {
  state = { broken: false };
  private tries = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  static getDerivedStateFromError() {
    return { broken: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("A game's screen failed", error, info.componentStack);
    clearTimeout(this.timer);
    if (++this.tries <= TRIES) this.timer = setTimeout(() => this.setState({ broken: false }), AGAIN_MS);
  }

  componentDidUpdate(before: Props) {
    if (before.at === this.props.at) return;
    this.tries = 0;
    if (this.state.broken) {
      clearTimeout(this.timer);
      this.setState({ broken: false });
    }
  }

  componentWillUnmount() {
    clearTimeout(this.timer);
  }

  render() {
    return this.state.broken ? this.props.fallback : this.props.children;
  }
}
