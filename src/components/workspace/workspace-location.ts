const PORTABLE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

export type WorkspaceRoute =
  | { readonly kind: "entry" }
  | { readonly kind: "watchlist" }
  | { readonly kind: "assetResearch"; readonly assetId: string }
  | { readonly kind: "portfolio" }
  | { readonly kind: "position"; readonly assetId: string }
  | { readonly kind: "portfolioImport" }
  | { readonly kind: "invalid" };

export interface WorkspaceFallback {
  readonly href: "/watchlist" | "/portfolio";
  readonly replace: true;
  readonly notice: string | null;
}

function withoutOneTrailingSlash(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

function parseAssetId(segment: string | undefined): string | null {
  if (segment === undefined) return null;
  return PORTABLE_ID_PATTERN.test(segment) ? segment : null;
}

export function parseWorkspacePathname(pathname: string): WorkspaceRoute {
  if (!pathname.startsWith("/") || pathname.includes("?") || pathname.includes("#")) {
    return { kind: "invalid" };
  }

  const normalized = withoutOneTrailingSlash(pathname);
  if (normalized === "/") return { kind: "entry" };
  if (normalized === "/watchlist") return { kind: "watchlist" };
  if (normalized === "/portfolio") return { kind: "portfolio" };
  if (normalized === "/portfolio/import") return { kind: "portfolioImport" };

  const segments = normalized.split("/");
  if (segments.length !== 3 || segments[0] !== "") return { kind: "invalid" };

  const assetId = parseAssetId(segments[2]);
  if (assetId === null) return { kind: "invalid" };
  if (segments[1] === "watchlist") return { kind: "assetResearch", assetId };
  if (segments[1] === "portfolio") return { kind: "position", assetId };
  return { kind: "invalid" };
}

export function serializeWorkspaceRoute(route: WorkspaceRoute): string {
  switch (route.kind) {
    case "entry":
      return "/";
    case "watchlist":
      return "/watchlist";
    case "assetResearch":
      if (!PORTABLE_ID_PATTERN.test(route.assetId)) {
        throw new Error("An asset research route requires a portable asset identifier.");
      }
      return `/watchlist/${route.assetId}`;
    case "portfolio":
      return "/portfolio";
    case "position":
      if (!PORTABLE_ID_PATTERN.test(route.assetId)) {
        throw new Error("A position route requires a portable asset identifier.");
      }
      return `/portfolio/${route.assetId}`;
    case "portfolioImport":
      return "/portfolio/import";
    case "invalid":
      throw new Error("An invalid workspace route cannot be serialized.");
  }
}

export function canonicalizeWorkspacePathname(pathname: string): string {
  const route = parseWorkspacePathname(pathname);
  return route.kind === "entry" || route.kind === "invalid"
    ? "/watchlist"
    : serializeWorkspaceRoute(route);
}

export function getWorkspaceFallback(route: WorkspaceRoute): WorkspaceFallback | null {
  switch (route.kind) {
    case "entry":
      return { href: "/watchlist", replace: true, notice: null };
    case "invalid":
      return {
        href: "/watchlist",
        replace: true,
        notice: "That workspace address is not available. The Watchlist has been restored.",
      };
    case "assetResearch":
      return {
        href: "/watchlist",
        replace: true,
        notice: "That Watchlist asset is no longer available. The Watchlist has been restored.",
      };
    case "position":
      return {
        href: "/portfolio",
        replace: true,
        notice: "That current position is no longer available. The Portfolio has been restored.",
      };
    case "watchlist":
    case "portfolio":
    case "portfolioImport":
      return null;
  }
}
