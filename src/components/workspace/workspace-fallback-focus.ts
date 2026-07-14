export type WorkspaceFallbackHref = "/watchlist" | "/portfolio";

export const WORKSPACE_FALLBACK_FOCUS_EVENT = "raz:workspace-fallback-focus";

export function requestWorkspaceFallbackFocus(href: WorkspaceFallbackHref): void {
  window.dispatchEvent(
    new CustomEvent<{ readonly href: WorkspaceFallbackHref }>(WORKSPACE_FALLBACK_FOCUS_EVENT, {
      detail: { href },
    }),
  );
}

export function workspaceFallbackHrefFromEvent(event: Event): WorkspaceFallbackHref | null {
  if (
    !(event instanceof CustomEvent) ||
    typeof event.detail !== "object" ||
    event.detail === null
  ) {
    return null;
  }
  const href = (event.detail as { readonly href?: unknown }).href;
  return href === "/watchlist" || href === "/portfolio" ? href : null;
}
