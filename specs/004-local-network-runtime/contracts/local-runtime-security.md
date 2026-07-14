# Contract: Local Runtime and Mutation Intent

## Runtime profiles

| Command             | Default listen host | Default port | Network exposure                            | Required operator signal                                                                       |
| ------------------- | ------------------- | ------------ | ------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run dev`       | `127.0.0.1`         | `3000`       | Local machine only                          | None                                                                                           |
| `npm run start`     | `127.0.0.1`         | `3000`       | Local machine only                          | Production build already exists                                                                |
| `npm run dev:lan`   | `0.0.0.0`           | `3000`       | Reachable interfaces subject to OS firewall | Print unauthenticated trusted-network warning before starting                                  |
| `npm run start:lan` | `0.0.0.0`           | `3000`       | Reachable interfaces subject to OS firewall | Print unauthenticated trusted-network warning before starting; production build already exists |

An explicit CLI port override changes the listen port without requiring an environment-origin override. Normal commands do not become LAN-accessible when only the port changes.

## Supported browser address forms

- `http://127.0.0.1:3000` and `http://localhost:3000` are supported when the operating system resolves `localhost` to the bound IPv4 loopback listener.
- An IP-literal URL such as `http://192.168.1.23:3000` is supported only while an explicit LAN command is running and the OS firewall/network permits it.
- The same rules apply to an intentional custom port.
- Custom DNS hostnames, forwarded proxy hosts, public hosting, and domain-based access are unsupported.

During development, the application configures Next.js to allow its internal resources and WebSocket only from `localhost`, loopback, or IP addresses present on the machine when the development server starts. IPv6 addresses use their bracketed URL-hostname form. Changing networks or interface addresses requires restarting the development server. No universal wildcard is allowed.

## Mutation acceptance

A state-changing request is eligible to continue only when all conditions hold:

1. The runtime uses its supported direct local HTTP transport; TLS termination and trusted proxies are outside this contract.
2. The incoming `Host` is present and parses under `http:` as an authority only, with no credentials, path, query, or fragment.
3. The resulting target hostname is exactly `localhost` (case-insensitive after URL normalization) or an IP literal.
4. The `Origin` header is present and parses as an absolute origin.
5. The normalized browser origin exactly equals the derived target origin, including scheme, host, and effective port.
6. If `Sec-Fetch-Site` is present, its value is exactly `same-origin`.
7. The route's existing content-type, size, schema, and domain validations also pass.

The guard uses the supported local runtime's fixed `http:` transport plus the incoming `Host` authority. It does not use `request.url` as a transport-scheme authority because Next.js can derive that value from client-supplied `X-Forwarded-Proto`; it also ignores `Forwarded` and `X-Forwarded-Host`. This distinction is required because Next.js may rewrite both the scheme and the `127.0.0.1` hostname in `NextRequest.url` while retaining the original HTTP `Host`.

## Mutation rejection

The request is rejected with the existing bounded `ORIGIN_NOT_ALLOWED` 403 response before any application service is called when any acceptance condition fails. Rejection must not expose the supplied origin, target, headers, paths, or stack details and must not change stored data.

Required negative coverage includes:

- missing, malformed, and opaque (`null`) origins;
- cross-scheme, cross-host, and cross-port origins;
- arbitrary DNS request-target hostnames;
- missing or malformed `Host` authorities;
- `Sec-Fetch-Site: cross-site`, `same-site`, or `none` when present; and
- forwarded host/protocol metadata that differs from the direct HTTP target, including an attempted forwarded-scheme match.

## Configuration

`RAZ_APP_ORIGIN` is not a supported setting. The actual page/request address is the sole origin authority for local runtime mutations.

## CORS and browser policy

This contract adds no permissive CORS behavior. Client calls remain same-origin, and production CSP continues to scope application connections to `'self'` without development-only policy tokens.
