import { readFile, writeFile } from "node:fs/promises";

const replacements = [
  {
    path: "README.md",
    from: "The application is informational only. It does not connect to a broker, place orders, or\nprovide financial advice. Yahoo Finance data is unofficial, may be delayed or incomplete,\nand has no availability guarantee.",
    to: "The application is informational only. It can optionally read market data from a locally\nauthenticated Interactive Brokers Client Portal Gateway, but it never places, previews, modifies,\nor cancels orders and does not provide financial advice. Yahoo Finance data remains unofficial,\nmay be delayed or incomplete, and has no availability guarantee.",
  },
  {
    path: "README.md",
    from: "No cloud database, API key, login, broker account, or paid service is required. Internet\naccess is needed for the first dependency/browser install and for optional live Yahoo data.",
    to: "No cloud database, API key, login, broker account, or paid service is required for normal\nYahoo/offline operation. Internet access is needed for the first dependency/browser install and\nfor optional live data. Hybrid/IBKR mode additionally requires the official Client Portal Gateway,\na suitable Java runtime, and an interactive local IBKR login with two-factor authentication.",
  },
  {
    path: "README.md",
    from: "RAZ_MARKET_DATA_MODE=yahoo\n```",
    to: "RAZ_MARKET_DATA_MODE=yahoo\nRAZ_IBKR_BASE_URL=https://127.0.0.1:5000/v1/api\nRAZ_IBKR_TLS_MODE=local-self-signed\n```",
  },
  {
    path: "README.md",
    from: "| `RAZ_MARKET_DATA_MODE` | `yahoo` for optional live requests or `offline` for no provider calls. |",
    to: "| `RAZ_MARKET_DATA_MODE` | `yahoo` (default), `hybrid`, strict `ibkr`, or `offline`. |\n| `RAZ_IBKR_BASE_URL` | Exact HTTPS loopback Client Portal Gateway API root ending in `/v1/api`. |\n| `RAZ_IBKR_TLS_MODE` | `local-self-signed` for the gateway default or `strict` for a trusted local certificate. |",
  },
  {
    path: "README.md",
    from: "## Market-data modes\n\n- `yahoo`: server-side requests through `yahoo-finance2`; normalized results are stored in\n  SQLite. A failure may return the last successful value as cached/stale, but never silently\n  substitutes fixtures.\n- `offline`: makes no provider calls.",
    to: "## Market-data modes\n\n- `yahoo`: server-side requests through `yahoo-finance2`; normalized results are stored in\n  SQLite. A failure may return the last successful value as cached/stale, but never silently\n  substitutes fixtures.\n- `hybrid`: uses Yahoo for search and research, prefers IBKR for quotes, FX, and charts through\n  one year, and visibly falls back to Yahoo when IBKR is unavailable or not entitled.\n- `ibkr`: strict read-only IBKR market-data mode for existing assets; IBKR-owned capabilities do\n  not silently fall back to Yahoo. Research sections unsupported by IBKR remain unavailable.\n- `offline`: makes no provider calls.",
  },
  {
    path: "docs/data-sources.md",
    from: "RazTrader Desk uses Yahoo Finance through the server-only `yahoo-finance2` adapter as its normal\nzero-cost market-data source.",
    to: "RazTrader Desk uses Yahoo Finance through the server-only `yahoo-finance2` adapter as its default\nzero-cost market-data source. Optional hybrid mode also uses the official local IBKR Client Portal\nGateway for read-only quotes, FX, and charts through one year. IBKR never becomes a startup\nrequirement and no trading endpoint is implemented.",
  },
  {
    path: "docs/data-sources.md",
    from: "| `yahoo`                | Makes bounded server-side Yahoo requests and persists normalized successes/failures          | Normal local use                                               |\n| `offline`",
    to: "| `yahoo`                | Makes bounded server-side Yahoo requests and persists normalized successes/failures          | Normal local use                                               |\n| `hybrid`               | Yahoo research/search plus IBKR-preferred quote, FX, and <=1-year chart requests              | Optional local Client Portal Gateway use                       |\n| `ibkr`                 | Strict read-only IBKR market data for supported capabilities                                  | Diagnostics and broker-aligned data without Yahoo fallback     |\n| `offline`",
  },
  {
    path: "docs/architecture.md",
    from: "selects `yahoo`, `offline`, or\n guarded `fixture` provider mode",
    to: "selects `yahoo`, `hybrid`, strict `ibkr`, `offline`, or guarded `fixture` provider mode",
  },
  {
    path: "docs/architecture.md",
    from: "Only `YahooMarketDataProvider` imports `yahoo-finance2`.",
    to: "Only `YahooMarketDataProvider` imports `yahoo-finance2`. `IbkrMarketDataProvider` calls the\nfixed loopback Client Portal Gateway through typed read-only infrastructure clients, while\n`HybridMarketDataProvider` routes capabilities and preserves the provider that actually supplied\neach normalized value.",
  },
];

for (const replacement of replacements) {
  let source = await readFile(replacement.path, "utf8");
  if (source.includes(replacement.to)) continue;
  if (!source.includes(replacement.from)) {
    throw new Error(`Expected documentation source not found in ${replacement.path}: ${replacement.from}`);
  }
  source = source.replace(replacement.from, replacement.to);
  await writeFile(replacement.path, source);
}

const securityPath = "docs/security.md";
let security = await readFile(securityPath, "utf8");
const section = `
## Optional IBKR gateway boundary

Hybrid and strict IBKR modes call only the official Client Portal Gateway on an exact HTTPS
loopback origin. The adapter exports typed read-only operations rather than an arbitrary request
passthrough, rejects redirects, bounds responses and timeouts, and scopes local self-signed TLS
handling to the IBKR client. It never uses process-wide TLS weakening.

RazTrader never asks for or stores the IBKR username, password, two-factor code, cookies, session
identifier, raw account identifier, or raw upstream response body. The application implements no
order placement, preview, reply, modification, cancellation, or automated-trading endpoint. IBKR
reads remain disabled in unauthenticated LAN mode. Normal tests use deterministic fixtures; live
paper-account validation is a separate local operator action.
`;
if (!security.includes("## Optional IBKR gateway boundary")) {
  security += section;
  await writeFile(securityPath, security);
}
