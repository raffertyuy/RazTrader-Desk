# Read-Only Local AI Context

RazTrader Desk can produce a versioned machine-readable snapshot for a local AI assistant. This is
an export boundary, not an agent, recommendation engine, broker integration, MCP server, or
write API. It has no operation that changes watchlist, ledger, thesis, target, preference, or
market data and cannot place or simulate a trade.

## Surfaces

Compact JSON to stdout:

```powershell
npm run ai:context
```

Pretty JSON to stdout:

```powershell
npm run ai:context -- --pretty
```

Write to an explicit private path:

```powershell
npm run ai:context -- --pretty --output ".data/exports/ai-context.json"
```

Only `--pretty` and `--output <path>` are accepted. The CLI creates a missing parent directory
for an explicit output and otherwise writes nothing. On failure its entry point emits a generic
safe message rather than portfolio content or a stack.

The local API equivalent is:

```http
GET /api/v1/ai/context
```

It returns the document directly as JSON with `Cache-Control: no-store` and
`X-Content-Type-Options: nosniff`. This GET is local/read-only; it is still private financial
data and must not be exposed on an untrusted LAN or public internet.

## Contract

The schema is
`specs/001-investor-watchlist-ledger/contracts/ai-context-v1.schema.json`. The root is strict
and contains:

```text
schema = raz-trader-watchlist-ai-context
schemaVersion = 1.0
generatedAt
readOnly = true
disclaimer
watchlist[]
positions[]
ledgerEvents[]
theses[]
personalTargets[]
cachedQuotes[]
cachedNews[]
completeness
```

Collections have explicit limits (10,000 watchlist/positions/theses/quotes, 200,000 ledger
events, 50,000 targets, and 1,000 cached news items). IDs, UTC instants, currencies, decimal
strings, URLs, text lengths, freshness, and enum values are validated before output.

`completeness` reports whether market data is complete, which asset IDs lack it, and bounded
warnings. The current SQLite read adapter includes normalized cached quote data and reports a
truthful warning when no normalized local news cache entry is available to export. Missing
provider values remain missing; generation does not call Yahoo to invent or silently refresh
them.

## Content provenance

Every content-bearing record is classified:

| Classification     | Current content                                                                       |
| ------------------ | ------------------------------------------------------------------------------------- |
| `USER_ENTERED`     | Ledger notes/events, theses, risks/exits, and personal targets                        |
| `PROVIDER_SOURCED` | Normalized cached quotes and news with source/freshness                               |
| `CALCULATED`       | Ledger-derived position quantity, basis, average, realized/unrealized, market value   |
| `AI_GENERATED`     | Reserved by the shared classification vocabulary; the current exporter generates none |

Provider freshness includes provider, status, source/retrieval/last-success times where
available, and a safe error code. Calculated positions include their calculation time. Personal
targets remain visibly separate from provider analyst targets.

The document includes this informational boundary in its disclaimer: market data may be delayed
and the content is not financial advice. A downstream model must preserve provenance and not
present user plans or calculated values as provider facts.

## Privacy

The context may contain sensitive holdings, exact transaction history, rationale, exits,
targets, and article interests. Treat it like a backup:

- keep outputs under an ignored private directory;
- inspect before sharing with a model or person;
- do not commit, attach to issues, paste into public chat, or include in logs;
- do not send it to a remote AI unless the user deliberately accepts that provider's data
  handling and retention terms; and
- remove old exports when no longer needed.

The read adapter is limited to domain/repository reads. The contract excludes credentials,
environment values, Yahoo cookie/crumb state, database URL, absolute filesystem paths,
idempotency records, restore tokens, preview secrets, and raw provider payloads. The service
validates the assembled document; a source adapter that cannot represent data safely fails
instead of emitting an unvalidated structure.

The `--output` path is user-selected and therefore can reveal its own location to the local
shell, but the path is not embedded in the JSON document.

## Limitations

- This is a point-in-time export; it does not subscribe to changes.
- Cached market sections can be stale, incomplete, or absent.
- No historical FX reconstruction, tax treatment, broker state, or guaranteed real-time data
  is provided.
- User-authored rationale may be mistaken or outdated.
- The exporter does not generate recommendations, rankings, trades, or AI-authored notes.
- `readOnly: true` describes the context contract, not the security of an arbitrary downstream
  program. A tool given separate filesystem/browser access may have other capabilities.

Any future writable AI integration requires a new, separately reviewed contract with explicit
authorization. It must not be added by extending this v1 document or CLI flags.
