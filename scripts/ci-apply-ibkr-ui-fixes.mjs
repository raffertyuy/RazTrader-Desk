import { readFile, writeFile } from "node:fs/promises";

const path = "src/features/preferences/settings-drawer.tsx";
let source = await readFile(path, "utf8");

const replacements = [
  {
    from: 'import { preferenceFailure, usePreferences } from "./use-preferences";',
    to: 'import { useIbkrDiagnostics } from "./use-ibkr-diagnostics";\nimport { preferenceFailure, usePreferences } from "./use-preferences";',
  },
  {
    from: "  const preferences = usePreferences({ enabled: open });",
    to: "  const preferences = usePreferences({ enabled: open });\n  const ibkr = useIbkrDiagnostics({ enabled: open });",
  },
  {
    from: `            </Field>
          </fieldset>
          <p className={styles.help}>`,
    to: `            </Field>
          </fieldset>
          <fieldset className={styles.fields}>
            <legend>Interactive Brokers</legend>
            {ibkr.isLoading ? <p role="status">Checking the local IBKR gateway…</p> : null}
            {ibkr.error === undefined ? null : (
              <p role="alert">The local IBKR gateway status could not be read.</p>
            )}
            {ibkr.data === undefined ? null : (
              <>
                <p>
                  <strong>{ibkr.data.state.replaceAll("_", " ")}</strong> — {ibkr.data.safeMessage}
                </p>
                <p>
                  Gateway: <code>{ibkr.data.gatewayOrigin}</code>
                </p>
                {ibkr.data.fallbackActive ? (
                  <p>Yahoo Finance fallback is active for eligible market-data requests.</p>
                ) : null}
                {ibkr.data.loginUrl === null ? null : (
                  <p>
                    <a href={ibkr.data.loginUrl} target="_blank" rel="noopener noreferrer">
                      Open local IBKR login
                    </a>
                  </p>
                )}
              </>
            )}
            <Button type="button" variant="quiet" onClick={() => void ibkr.refresh()}>
              Refresh IBKR status
            </Button>
          </fieldset>
          <p className={styles.help}>`,
  },
];

for (const replacement of replacements) {
  if (source.includes(replacement.to)) continue;
  if (!source.includes(replacement.from)) {
    throw new Error(`Expected settings source was not found: ${replacement.from}`);
  }
  source = source.replace(replacement.from, replacement.to);
}

await writeFile(path, source);
await import("./ci-apply-ibkr-doc-fixes.mjs");
await import("./ci-fix-ibkr-test-lint.mjs");
