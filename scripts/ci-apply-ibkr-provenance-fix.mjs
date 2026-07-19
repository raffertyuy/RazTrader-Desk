import { readFile, writeFile } from "node:fs/promises";

async function replaceOnce(path, from, to) {
  let source = await readFile(path, "utf8");
  if (source.includes(to)) return;
  if (!source.includes(from)) {
    throw new Error(`Expected provenance source was not found in ${path}`);
  }
  source = source.replace(from, to);
  await writeFile(path, source);
}

await replaceOnce(
  "src/application/services/market-workspace-service.ts",
  `    revalidating: cache.revalidating,
    lastError,
  };`,
  `    revalidating: cache.revalidating,
    lastError,
    fallback: cache.fallback ?? null,
  };`,
);

await replaceOnce(
  "src/infrastructure/market-data/sqlite-quote-reader.ts",
  `    revalidating: false,
    lastError,
  };`,
  `    revalidating: false,
    lastError,
    fallback: payload?.fallback ?? null,
  };`,
);
