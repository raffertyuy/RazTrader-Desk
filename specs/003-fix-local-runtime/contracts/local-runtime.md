# Local Runtime Contract

## Default commands

| Command             | Bind address            | Default port | Expected origin             | Security profile |
| ------------------- | ----------------------- | -----------: | --------------------------- | ---------------- |
| `npm run dev`       | `127.0.0.1`             |         3100 | `http://127.0.0.1:3100`     | Development      |
| `npm run start`     | `127.0.0.1`             |         3100 | `http://127.0.0.1:3100`     | Production       |
| `npm run dev:lan`   | `0.0.0.0` after warning |         3100 | Explicit trusted-LAN origin | Development      |
| `npm run start:lan` | `0.0.0.0` after warning |         3100 | Explicit trusted-LAN origin | Production       |

The exact local URL is `http://127.0.0.1:3100`. Documentation must not substitute `localhost`
because a different IPv6 listener can own that name and port.

## Custom port

An intentional custom local port uses both values in the same shell:

```powershell
$env:RAZ_APP_ORIGIN = "http://127.0.0.1:3200"
npm run dev -- --port 3200
```

The explicit port is authoritative. If it is unavailable, startup fails rather than retrying on a
different port. A mismatched origin continues to fail mutation checks.

## Runtime preflight

Runtime-sensitive commands accept only the exact version in `.nvmrc`. On mismatch they exit before
native loading and emit a message semantically equivalent to:

```text
Raz Trader requires Node.js 24.18.0; the active runtime is unsupported.
Activate the pinned runtime, then run npm ci and retry.
```

The output may show the active semantic version, but must not include a stack or absolute path.

## CSP profile

- Development `script-src`: `'self' 'unsafe-inline' 'unsafe-eval'`.
- Production `script-src`: `'self' 'unsafe-inline'`.
- All other directives and security headers are identical between profiles.
- Both profiles retain `worker-src 'none'` and `manifest-src 'none'`.

## Browser evidence

The development smoke must load a primary workspace and fail on any unexpected console error, page
error, request failure, or server-log policy error. The production E2E suite must separately assert
that the response CSP does not contain `'unsafe-eval'`.
