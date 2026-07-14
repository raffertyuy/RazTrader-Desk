import { mkdir as mkdirFile, writeFile as writeFileSystem } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import {
  getDefaultAiContextService,
  type AiContextService,
} from "@/application/services/ai-context-service";
import { getCompositionRoot } from "@/infrastructure/composition-root";
import { AppError } from "@/lib/api/errors";

interface WritableOutput {
  write(chunk: string): unknown;
}

export interface AiContextCliDependencies {
  readonly service: Pick<AiContextService, "generate">;
  readonly stdout: WritableOutput;
  readonly writeFile: (
    path: string,
    contents: string,
    options: { readonly encoding: "utf8" },
  ) => Promise<unknown>;
  readonly mkdir: (path: string, options: { readonly recursive: true }) => Promise<unknown>;
}

interface ParsedArguments {
  readonly pretty: boolean;
  readonly output: string | null;
}

function parseArguments(arguments_: readonly string[]): ParsedArguments {
  let pretty = false;
  let output: string | null = null;
  for (let index = 0; index < arguments_.length; index += 1) {
    const argument = arguments_[index];
    if (argument === "--pretty" && !pretty) {
      pretty = true;
      continue;
    }
    if (argument === "--output" && output === null) {
      const value = arguments_[index + 1];
      if (value === undefined || value.length === 0 || value.startsWith("--")) {
        throw new AppError({
          code: "INVALID_CLI_ARGUMENT",
          status: 400,
          message: "--output requires an explicit path.",
        });
      }
      output = value;
      index += 1;
      continue;
    }
    throw new AppError({
      code: "INVALID_CLI_ARGUMENT",
      status: 400,
      message: "Only --pretty and --output <path> are supported.",
    });
  }
  return { pretty, output };
}

export async function main(
  arguments_: readonly string[] = process.argv.slice(2),
  overrides: Partial<AiContextCliDependencies> = {},
): Promise<void> {
  const parsed = parseArguments(arguments_);
  if (overrides.service === undefined) getCompositionRoot();
  const dependencies: AiContextCliDependencies = {
    service: overrides.service ?? getDefaultAiContextService(),
    stdout: overrides.stdout ?? process.stdout,
    writeFile: overrides.writeFile ?? writeFileSystem,
    mkdir: overrides.mkdir ?? mkdirFile,
  };
  const document = await dependencies.service.generate();
  const json = `${JSON.stringify(document, null, parsed.pretty ? 2 : undefined)}\n`;
  if (parsed.output === null) {
    dependencies.stdout.write(json);
    return;
  }
  const parent = dirname(parsed.output);
  if (parent !== ".") await dependencies.mkdir(parent, { recursive: true });
  await dependencies.writeFile(parsed.output, json, { encoding: "utf8" });
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    await main();
  } catch {
    process.stderr.write("AI context export failed safely.\n");
    process.exitCode = 1;
  }
}
