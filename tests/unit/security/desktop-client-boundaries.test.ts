import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, relative, resolve } from "node:path";

import { describe, expect, it } from "vitest";

const plannedClientRoots = [
  "src/app/(workspace)",
  "src/components/workspace",
  "src/components/ui",
  "src/features",
  "src/styles",
] as const;

const guardedExtensions = new Set([".css", ".ts", ".tsx"]);
const authoritativeNumberAdapter = "src/features/research/chart/financial-chart.tsx";

interface GuardPattern {
  readonly category: string;
  readonly expression: RegExp;
  readonly explanation: string;
}

const importAndNetworkPatterns: readonly GuardPattern[] = [
  {
    category: "restricted import",
    expression: /["']@\/(?:application|domain|infrastructure)(?:\/|["'])/u,
    explanation: "desktop client code must use provider-neutral client contracts",
  },
  {
    category: "restricted import",
    expression: /["'][^"']*\/(?:application|domain|infrastructure)\//u,
    explanation: "relative imports cannot bypass the client boundary",
  },
  {
    category: "restricted package",
    expression:
      /["'](?:better-sqlite3|decimal\.js|drizzle-kit|drizzle-orm|server-only|yahoo-finance2)(?:\/[^"']*)?["']/u,
    explanation: "database, arithmetic, and provider packages stay outside the client",
  },
  {
    category: "restricted Node API",
    expression: /["']node:(?:crypto|fs|http|https|net|path|tls|url)["']/u,
    explanation: "browser presentation code must not depend on server-only APIs",
  },
  {
    category: "direct network access",
    expression: /\b(?:EventSource|WebSocket|XMLHttpRequest|fetch)\s*(?:\(|\.)/u,
    explanation: "network access must use the established client API boundary",
  },
  {
    category: "direct network access",
    expression: /\bnavigator\.sendBeacon\s*\(/u,
    explanation: "client presentation code cannot create an independent network path",
  },
  {
    category: "remote stylesheet access",
    expression: /(?:@import\s+)?url\(\s*["']?https?:\/\//iu,
    explanation: "desktop styles cannot load arbitrary remote resources",
  },
];

const financialTerms =
  "amount|averageCost|basis|cost|fee|fxRate|marketValue|price|proceeds|profit|quantity|rate|realized|result|unrealized";
const authoritativeArithmeticPatterns: readonly GuardPattern[] = [
  {
    category: "authoritative numeric conversion",
    expression: new RegExp(
      `\\b(?:Number|parseFloat|parseInt)\\s*\\([^)]*\\b(?:${financialTerms})\\w*\\b`,
      "iu",
    ),
    explanation: "authoritative decimal strings cannot be converted in presentation code",
  },
  {
    category: "authoritative arithmetic",
    expression: new RegExp(`\\b(?:${financialTerms})\\w*\\b\\s*(?:\\+\\+|--|[-+*/%]=?)`, "iu"),
    explanation: "financial calculations remain in the domain/application projection",
  },
  {
    category: "authoritative arithmetic",
    expression: new RegExp(`[-+*/%]=?\\s*\\b(?:${financialTerms})\\w*\\b`, "iu"),
    explanation: "financial calculations remain in the domain/application projection",
  },
];

const unsafeMarkupPatterns: readonly GuardPattern[] = [
  {
    category: "unsafe markup",
    expression: /\bdangerouslySetInnerHTML\b/u,
    explanation: "provider and user content must use the audited safe renderer",
  },
  {
    category: "unsafe markup",
    expression: /\b(?:innerHTML|outerHTML)\s*=/u,
    explanation: "raw HTML assignment bypasses React and sanitization",
  },
  {
    category: "unsafe markup",
    expression: /\b(?:document\.write|eval|insertAdjacentHTML)\s*\(/u,
    explanation: "dynamic markup or code evaluation is prohibited",
  },
  {
    category: "unsafe markup",
    expression: /\bnew\s+Function\s*\(/u,
    explanation: "dynamic code evaluation is prohibited",
  },
  {
    category: "unsafe markup",
    expression: /(?:<script\b|\bsrcDoc\s*=)/iu,
    explanation: "raw script and document markup are prohibited in feature components",
  },
];

function collectGuardedFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return collectGuardedFiles(path);
    return entry.isFile() && guardedExtensions.has(extname(entry.name)) ? [path] : [];
  });
}

function plannedFiles(): string[] {
  return plannedClientRoots
    .filter((root) => existsSync(resolve(root)))
    .flatMap((root) => collectGuardedFiles(resolve(root)));
}

function productionServiceWorkerRegistrations(): string[] {
  return collectGuardedFiles(resolve("src")).flatMap((absolutePath) => {
    const repositoryPath = relative(process.cwd(), absolutePath).replaceAll("\\", "/");
    const source = readFileSync(absolutePath, "utf8");
    const registrationCall =
      /\b(?:navigator\s*(?:\?\.|\.)\s*)?serviceWorker\s*(?:\?\.|\.)\s*register\s*\(/gu;

    return [...source.matchAll(registrationCall)].map((match) => {
      const line = source.slice(0, match.index).split(/\r?\n/u).length;
      return `${repositoryPath}:${line} [service worker registration] desktop code must never register a worker`;
    });
  });
}

function violationsFor(patterns: readonly GuardPattern[], skipArithmeticAdapter = false): string[] {
  return plannedFiles().flatMap((absolutePath) => {
    const repositoryPath = relative(process.cwd(), absolutePath).replaceAll("\\", "/");
    if (skipArithmeticAdapter && repositoryPath === authoritativeNumberAdapter) return [];
    if (skipArithmeticAdapter && extname(absolutePath) === ".css") return [];

    return readFileSync(absolutePath, "utf8")
      .split(/\r?\n/u)
      .flatMap((line, index) => {
        const inspectedLine = skipArithmeticAdapter
          ? line.replace(/(["'`])(?:\\.|(?!\1).)*\1/gu, "").replace(/\/\/.*$/u, "")
          : line;

        return patterns
          .filter(({ expression }) => expression.test(inspectedLine))
          .map(
            ({ category, explanation }) =>
              `${repositoryPath}:${index + 1} [${category}] ${explanation}`,
          );
      });
  });
}

describe("desktop client source boundaries", () => {
  it("keeps every planned client directory under the static guard", () => {
    const missing = plannedClientRoots.filter((root) => !existsSync(resolve(root)));

    expect(missing, "Create every planned client root before making this guard green.").toEqual([]);
  });

  it("prevents restricted imports and independent network paths", () => {
    expect(violationsFor(importAndNetworkPatterns)).toEqual([]);
  });

  it("prevents authoritative financial arithmetic outside the chart display adapter", () => {
    expect(violationsFor(authoritativeArithmeticPatterns, true)).toEqual([]);
  });

  it("prevents unsafe provider or user markup paths", () => {
    expect(violationsFor(unsafeMarkupPatterns)).toEqual([]);
  });

  it("does not register service workers from production source", () => {
    expect(productionServiceWorkerRegistrations()).toEqual([]);
  });

  it("denies worker and manifest loading in the production CSP", () => {
    const nextConfig = readFileSync(resolve("next.config.ts"), "utf8");

    expect(nextConfig).toContain(`"worker-src 'none'"`);
    expect(nextConfig).toContain(`"manifest-src 'none'"`);
    expect(nextConfig).not.toContain(`"worker-src 'self'"`);
    expect(nextConfig).not.toContain(`"manifest-src 'self'"`);
  });
});
