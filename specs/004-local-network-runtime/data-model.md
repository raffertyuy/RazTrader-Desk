# Data Model: Flexible Local Runtime Access

## Persistent Data

No persistent entity, field, relationship, lifecycle, migration, or backup contract changes.

The feature changes only process startup configuration and per-request transport validation. Watchlist, asset, ledger, import, preference, planning, backup, cache, and market-data records remain byte-for-byte governed by their existing schemas and domain rules.

## Transient Validation Inputs

The mutation guard evaluates these request-scoped values without persisting them:

| Value          | Source                                          | Validation                                                                                            | Persistence            |
| -------------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------- |
| Request target | Fixed local HTTP transport plus incoming `Host` | Authority is parseable without path/query/credentials; hostname is `localhost` or an IP literal       | Never stored           |
| Browser origin | `Origin` header                                 | Present, parseable, HTTP, and normalized scheme/host/port equals the local HTTP request target origin | Never stored or echoed |
| Fetch context  | `Sec-Fetch-Site` header                         | When present, exactly `same-origin`                                                                   | Never stored or echoed |

Forwarded host/protocol headers and the framework URL scheme they can rewrite are outside the trust model and do not participate in validation. The incoming `Host` is retained because Next.js normalizes the hostname in `NextRequest.url`; exact HTTP-origin equality and the local-hostname/IP-literal restriction bound that authority.
