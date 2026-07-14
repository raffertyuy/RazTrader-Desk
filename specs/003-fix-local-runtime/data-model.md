# Data Model: Reliable Local Runtime Defaults

This feature changes no persistent business data and requires no migration. The following
configuration records describe the testable runtime state.

## Local Runtime Profile

| Field            | Values / validation                                                              | Meaning                                |
| ---------------- | -------------------------------------------------------------------------------- | -------------------------------------- |
| Mode             | `development`, `production`                                                      | Selects the executable and CSP profile |
| Bind address     | `127.0.0.1` normal; `0.0.0.0` explicit LAN                                       | Network interface contract             |
| Port             | Integer 1–65535; default 3100                                                    | Browser/server port                    |
| Accepted origin  | Absolute HTTP(S) origin with no path/query/auth; default `http://127.0.0.1:3100` | Exact mutation-origin boundary         |
| Node version     | Exact `.nvmrc` value, 24.18.0                                                    | Native dependency/runtime contract     |
| Market-data mode | Existing `yahoo`, `offline`, guarded `fixture`                                   | Unchanged provider behavior            |

### Invariants

- Normal bind address is never widened from loopback.
- A custom port and accepted origin must use the same scheme/host/port before mutations succeed.
- An explicit unavailable port fails; it is not silently replaced with another port.
- LAN mode remains an explicit warned diagnostic and does not alter authentication assumptions.

## Security Policy Profile

| Field                  | Development                          | Production                     |
| ---------------------- | ------------------------------------ | ------------------------------ |
| Script sources         | Existing tokens plus `'unsafe-eval'` | Existing strict tokens only    |
| Worker sources         | `'none'`                             | `'none'`                       |
| Manifest sources       | `'none'`                             | `'none'`                       |
| Frame ancestors        | `'none'`                             | `'none'`                       |
| Object sources         | `'none'`                             | `'none'`                       |
| Other CSP directives   | Existing values                      | Byte-identical existing values |
| Other security headers | Existing values                      | Byte-identical existing values |

### State transition

Header generation receives the runtime mode for each call. It does not cache a profile across mode
changes, so tests or tooling that evaluate development and production in one process cannot leak the
development exception into production.

## Runtime Preflight Result

| State                                     | Output                                       | Next transition                         |
| ----------------------------------------- | -------------------------------------------- | --------------------------------------- |
| Supported                                 | No user-facing output                        | Continue to install/build/migrate/start |
| Unsupported                               | One bounded actionable message; nonzero exit | Stop before native module load          |
| Native mismatch observed during migration | Same bounded recovery class                  | Stop safely                             |
| Other migration failure                   | Existing generic public-safe message         | Stop safely and preserve database       |

No result contains an absolute path, stack trace, environment value, or portfolio data.
