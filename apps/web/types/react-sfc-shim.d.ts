/**
 * `react-gutenberg` still references `React.SFC` (removed in newer `@types/react`).
 * This shim restores the alias so those dependencies typecheck.
 */
import type { FunctionComponent } from "react";

declare global {
  namespace React {
    type SFC<P = object> = FunctionComponent<P>;
  }
}

export {};
