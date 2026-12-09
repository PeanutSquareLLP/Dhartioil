/** @tawk.to/tawk-messenger-react ships without TypeScript types; these cover the props the plugin uses. */
declare module "@tawk.to/tawk-messenger-react" {
  import type { ForwardRefExoticComponent, RefAttributes } from "react";

  export interface TawkMessengerProps {
    propertyId: string;
    widgetId: string;
    basePath?: string;
    embedId?: string;
    customStyle?: Record<string, unknown>;
    onLoad?: () => void;
    onBeforeLoad?: () => void;
  }

  /** Imperative API exposed through the ref (subset of window.Tawk_API). */
  export interface TawkMessengerApi {
    maximize: () => void;
    minimize: () => void;
    toggle: () => void;
    popup: () => void;
    showWidget: () => void;
    hideWidget: () => void;
    setAttributes: (attributes: Record<string, string>, callback?: (error?: unknown) => void) => void;
  }

  const TawkMessengerReact: ForwardRefExoticComponent<TawkMessengerProps & RefAttributes<TawkMessengerApi>>;
  export default TawkMessengerReact;
}
