# RazTrader Desk

Local watchlist and portfolio research with Yahoo Finance and optional Interactive Brokers market data.

## First-time setup

Install Node.js `24.18.0`, then run these commands from the repository root:

```powershell
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run db:migrate
```

On macOS:

```sh
npm ci
test -f .env.local || cp .env.example .env.local
npm run db:migrate
```

## Start with IBKR

1. Download the official [IBKR Client Portal Gateway](https://ibkrcampus.com/campus/ibkr-api-page/webapi-doc/).
2. Extract it into `clientportal.gw/` in this repository. For example, Windows should have:

   ```text
   clientportal.gw/bin/run.bat
   clientportal.gw/root/conf.yaml
   ```

3. Start everything with the script for your operating system.

Windows:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\start-with-ibkr.ps1
```

macOS:

```sh
bash ./start-with-ibkr.sh
```

The script starts the Gateway when needed, starts RazTrader in IBKR/Yahoo hybrid mode, and prints the app URL. Next.js automatically recompiles changed code. If RazTrader is already running, the script asks whether to keep it, restart it, or use another port.

Open <https://localhost:5000>, complete the IBKR login and MFA, then open the RazTrader URL printed by the script. In RazTrader, check **Settings → Interactive Brokers**, then refresh the Watchlist.

IBKR is used only for market data. It does not import broker holdings or change the local portfolio.

## Start without IBKR

```powershell
npm run dev
```

Open <http://127.0.0.1:3000>.

For troubleshooting, see [the detailed IBKR setup guide](docs/ibkr-local-setup.md).
