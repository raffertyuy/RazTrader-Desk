# Quickstart: Reliable Local Runtime Defaults

## Clean PowerShell start

From the repository root:

```powershell
$env:Path = "$env:NVM_HOME\v24.18.0;$env:Path"
node --version
# Must print v24.18.0

npm ci

if (-not (Test-Path -LiteralPath .env.local)) {
  Copy-Item -LiteralPath .env.example -Destination .env.local
}

npm run db:migrate
npm run dev
```

Open exactly <http://127.0.0.1:3100>. Do not use `localhost`; it can resolve to a different IPv6
listener.

## Production mode

```powershell
npm run build
npm run start
```

Production uses the same loopback port 3100 but retains the strict production CSP.

## Intentional custom port

```powershell
$env:RAZ_APP_ORIGIN = "http://127.0.0.1:3200"
npm run dev -- --port 3200
```

Use the same port in the browser and origin. Remove the process override when finished:

```powershell
Remove-Item Env:RAZ_APP_ORIGIN
```

## Verification

```powershell
npm run format:check
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration
npm run test:contract
npm run test:coverage
npm run test:runtime
npm run build
npm run test:e2e
npm run verify
npm audit --omit=dev --audit-level=high
npm audit --audit-level=high
```

`test:runtime` is deterministic and isolated; it verifies development CSP, browser/runtime errors,
and captured server-log policy errors. Normal `test:e2e` remains production-backed and verifies the
strict production policy plus all desktop workflows.
