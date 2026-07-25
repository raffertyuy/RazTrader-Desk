import { closeSync, mkdtempSync, mkdirSync, openSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  gatewayCommand,
  gatewayFiles,
  hybridEnvironment,
  IbkrStartupError,
  isRazTraderHealthPayload,
  isRazTraderProcessCommand,
  isTcpPortListening,
  isValidApplicationPort,
  listeningProcessId,
  nextDevelopmentArguments,
  parseOccupiedAppChoice,
  parseProcessId,
  razTraderDevelopmentCommand,
  validateGatewayFiles,
} from "../../../scripts/start-with-ibkr";

const temporaryDirectories: string[] = [];

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { force: true, recursive: true });
  }
});

function temporaryRepository(): string {
  const directory = mkdtempSync(join(tmpdir(), "raztrader-ibkr-start-"));
  temporaryDirectories.push(directory);
  return directory;
}

function touch(path: string): void {
  closeSync(openSync(path, "w"));
}

describe("IBKR local startup launcher", () => {
  it("exposes Windows and macOS wrappers through the shared package command", () => {
    const manifest = JSON.parse(readFileSync("package.json", "utf8")) as {
      readonly scripts: Readonly<Record<string, string>>;
    };
    expect(manifest.scripts["dev:ibkr"]).toBe("tsx scripts/start-with-ibkr.ts");
    expect(readFileSync("start-with-ibkr.ps1", "utf8")).toContain("npm.cmd run dev:ibkr");
    expect(readFileSync("start-with-ibkr.sh", "utf8")).toContain("npm run dev:ibkr");
  });

  it("forces hybrid mode while retaining explicit loopback client overrides", () => {
    expect(hybridEnvironment({ RAZ_MARKET_DATA_MODE: "yahoo" })).toMatchObject({
      RAZ_IBKR_BASE_URL: "https://127.0.0.1:5000/v1/api",
      RAZ_IBKR_TLS_MODE: "local-self-signed",
      RAZ_MARKET_DATA_MODE: "hybrid",
    });
    expect(
      hybridEnvironment({
        RAZ_IBKR_BASE_URL: "https://localhost:5000/v1/api",
        RAZ_IBKR_TLS_MODE: "strict",
      }),
    ).toMatchObject({
      RAZ_IBKR_BASE_URL: "https://localhost:5000/v1/api",
      RAZ_IBKR_TLS_MODE: "strict",
      RAZ_MARKET_DATA_MODE: "hybrid",
    });
  });

  it("uses safe defaults for an occupied app port", () => {
    expect(parseOccupiedAppChoice("", { restartAllowed: true })).toBe("keep");
    expect(parseOccupiedAppChoice("restart", { restartAllowed: true })).toBe("restart-default");
    expect(parseOccupiedAppChoice("port", { restartAllowed: true })).toBe("restart-other-port");
    expect(parseOccupiedAppChoice("restart", { restartAllowed: false })).toBeNull();
    expect(parseOccupiedAppChoice("unknown", { restartAllowed: true })).toBeNull();
  });

  it("validates alternate ports and passes the selected port through Next development startup", () => {
    expect(isValidApplicationPort(3000)).toBe(true);
    expect(isValidApplicationPort(3200)).toBe(true);
    expect(isValidApplicationPort(5000)).toBe(false);
    expect(isValidApplicationPort(1023)).toBe(false);
    expect(nextDevelopmentArguments(3000)).toEqual(["run", "dev"]);
    expect(nextDevelopmentArguments(3200)).toEqual(["run", "dev", "--", "--port", "3200"]);
    expect(() => nextDevelopmentArguments(5000)).toThrow(IbkrStartupError);
  });

  it("launches npm through the Windows command processor instead of spawning npm.cmd directly", () => {
    expect(razTraderDevelopmentCommand(3000, "win32", "C:\\Windows\\System32\\cmd.exe")).toEqual({
      command: "C:\\Windows\\System32\\cmd.exe",
      args: ["/d", "/s", "/c", "npm.cmd", "run", "dev"],
    });
    expect(razTraderDevelopmentCommand(3200, "darwin")).toEqual({
      command: "npm",
      args: ["run", "dev", "--", "--port", "3200"],
    });
  });

  it("recognizes only the exact RazTrader health shape", () => {
    expect(
      isRazTraderHealthPayload({
        data: {
          appVersion: "0.1.0",
          database: "READY",
          localOnly: true,
          schemaVersion: 2,
          status: "READY",
        },
      }),
    ).toBe(true);
    expect(isRazTraderHealthPayload({ status: "ok" })).toBe(false);
    expect(
      isRazTraderHealthPayload({
        data: {
          appVersion: "other",
          database: "READY",
          localOnly: true,
          schemaVersion: 2,
          status: "READY",
        },
      }),
    ).toBe(false);
  });

  it("requires an exact checkout-owned Next process before automatic restart", () => {
    const windowsRoot = "C:\\work\\RazTrader-Desk";
    expect(
      isRazTraderProcessCommand(
        '"C:\\node\\node.exe" "C:\\work\\RazTrader-Desk\\node_modules\\next\\dist\\server\\lib\\start-server.js"',
        windowsRoot,
        "win32",
      ),
    ).toBe(true);
    expect(
      isRazTraderProcessCommand(
        '"C:\\node\\node.exe" "C:\\work\\RazTrader-Desk-copy\\node_modules\\next\\dist\\server\\lib\\start-server.js"',
        windowsRoot,
        "win32",
      ),
    ).toBe(false);
    expect(
      isRazTraderProcessCommand(
        "/usr/local/bin/node /work/RazTrader-Desk/node_modules/next/dist/server/lib/start-server.js",
        "/work/RazTrader-Desk",
        "darwin",
      ),
    ).toBe(true);
    expect(isRazTraderProcessCommand("node unrelated-server.js", windowsRoot, "win32")).toBe(false);
  });

  it("accepts one unique listener PID and rejects ambiguous ownership", () => {
    expect(parseProcessId("1234")).toBe(1234);
    expect(parseProcessId("1234\n1234")).toBe(1234);
    expect(parseProcessId("1234\n5678")).toBeNull();
    expect(parseProcessId("not-a-pid")).toBeNull();
  });

  it("uses the ignored workspace Gateway layout on Windows and macOS", () => {
    const root = join("workspace", "RazTrader-Desk");

    const windows = gatewayFiles(root, "win32");
    expect(windows.launcher).toBe(join(root, "clientportal.gw", "bin", "run.bat"));
    expect(windows.configArgument).toBe("root\\conf.yaml");
    expect(gatewayCommand(windows, "win32").args.at(-1)).toBe("bin\\run.bat root\\conf.yaml");

    const macos = gatewayFiles(root, "darwin");
    expect(macos.launcher).toBe(join(root, "clientportal.gw", "bin", "run.sh"));
    expect(macos.configArgument).toBe("root/conf.yaml");
    expect(gatewayCommand(macos, "darwin")).toEqual({
      command: "/bin/sh",
      args: [macos.launcher, "root/conf.yaml"],
    });
  });

  it("fails clearly when the Gateway distribution is missing or incomplete", () => {
    const files = gatewayFiles(temporaryRepository(), "win32");
    expect(() => validateGatewayFiles(files)).toThrow(IbkrStartupError);

    mkdirSync(join(files.root, "bin"), { recursive: true });
    mkdirSync(join(files.root, "root"), { recursive: true });
    touch(files.launcher);
    touch(files.config);
    expect(() => validateGatewayFiles(files)).not.toThrow();
  });

  it("detects an existing loopback listener without contacting an upstream service", async () => {
    const server = createServer();
    await new Promise<void>((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
    const address = server.address();
    if (address === null || typeof address === "string") {
      throw new Error("Expected a TCP server address.");
    }

    expect(await isTcpPortListening(address.port)).toBe(true);
    expect(await listeningProcessId(address.port)).toBe(process.pid);
    await new Promise<void>((resolveClose, rejectClose) =>
      server.close((error) => (error === undefined ? resolveClose() : rejectClose(error))),
    );
    expect(await isTcpPortListening(address.port)).toBe(false);
  });
});
