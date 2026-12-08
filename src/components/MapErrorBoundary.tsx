"use client";

/**
 * Keeps a Google map's failure inside the map (BUG-33). Without it, anything
 * the Maps API throws while React is drawing or updating the map reaches the
 * route's error.tsx, and the whole page becomes "This page couldn't load"
 * when only the map broke.
 *
 * The case that found it: on a host the browser key does not allow (a
 * deployment's own `study-buddy-<hash>-jdaws.vercel.app` URL), Google refuses
 * the key, and from then on setting an Advanced Marker's `map` throws
 * `TypeError: Cannot read properties of undefined (reading 'getRootNode')`.
 * @vis.gl/react-google-maps sets it in an effect, and that effect can run
 * before or after Google calls gm_authFailure, so <SessionMap>'s
 * gm_authFailure handler alone does not catch it.
 *
 * What the map's caller shows instead is `fallback`: <MapUnavailable> on
 * /sessions, nothing under the location picker (whose map is display only).
 * The error goes on to Sentry when browser monitoring is on (V7), because a
 * boundary hides it from Sentry's global handlers.
 *
 * A class, because React only offers error boundaries as classes. It resets
 * when its parent remounts it: switching to the list and back tries the map
 * again.
 */

import { Component, type ReactNode } from "react";

import { reportClientError } from "@/lib/monitoring-client";

export type MapErrorBoundaryProps = {
  /** What to show once the map has thrown. */
  fallback: ReactNode;
  children: ReactNode;
};

type State = { failed: boolean };

export default class MapErrorBoundary extends Component<MapErrorBoundaryProps, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    void reportClientError(error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
