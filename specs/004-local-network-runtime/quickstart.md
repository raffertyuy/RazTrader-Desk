# Quickstart: Verify Flexible Local Runtime Access

## Preconditions

- Use the repository-pinned Node.js 24.18.0.
- Keep the existing installed dependency tree; this feature changes no dependency or lockfile.
- Use an isolated temporary data directory/database for runtime acceptance.
- Do not stop an unrelated process merely to free port 3000.

```powershell
$env:Path = "$env:NVM_HOME\v24.18.0;$env:Path"
node --version
```

Expected: `v24.18.0`.

## Focused feedback

```powershell
npx vitest run --project node-unit tests/unit/scripts/local-runtime.test.ts tests/unit/lib/config.test.ts tests/unit/security/runtime-headers.test.ts
npx vitest run --project contract tests/integration/api/security-boundaries.test.ts
npm run test:contract
```

The focused cases must prove port/binding literals, absence of fixed origin configuration, exact local-interface development origins without wildcards, accepted loopback/localhost/LAN-IP/custom-port origins, rejected unsafe variants, no application-service call after rejection, and actual Next-route handling of spoofed forwarded protocol metadata.

## Final automated gates

Run each underlying gate once:

```powershell
npm run verify
npm run test:runtime
npm audit --audit-level=high
```

`verify` already includes formatting, lint, strict type checking, all deterministic Vitest projects, and the production build. Do not repeat those constituent commands on the unchanged tree.

## Direct runtime acceptance

First confirm whether port 3000 is free:

```powershell
Get-NetTCPConnection -State Listen -LocalPort 3000 -ErrorAction SilentlyContinue
```

If it is free, use an isolated environment, run `npm run dev`, and verify both `http://127.0.0.1:3000` and `http://localhost:3000`, including one read and one mutation. After the existing production build, run `npm run start` and confirm it listens on `127.0.0.1:3000`.

If port 3000 is occupied, leave its owner untouched. The unit contract remains the default-port evidence and the following override smoke exercises the same runtime/origin path:

```powershell
npm run dev -- --port 3200
```

Open `http://127.0.0.1:3200`, then `http://localhost:3200`, and complete one mutation without setting `RAZ_APP_ORIGIN`.

For trusted LAN acceptance, start the warning-bearing command on an unoccupied port if necessary:

```powershell
npm run dev:lan -- --port 3200
```

Confirm the warning is printed before startup. From a trusted-network browser, open the host's IP-literal URL, perform one read and one mutation, and then stop the server. Do not port-forward it or use public Wi-Fi.

## Expected security failures

Contract and runtime evidence must show `ORIGIN_NOT_ALLOWED` with no service call or data change for missing/malformed origins, scheme/host/port mismatches, arbitrary DNS targets, forwarded-host attempts, forwarded-protocol attempts to select a forged scheme, and non-same-origin fetch metadata.
