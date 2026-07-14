const warning = [
  "WARNING: LAN mode exposes this unauthenticated local application to your network.",
  "Use it only on a trusted network. Do not expose it directly to the public internet.",
].join(" ");

export function main(): void {
  process.stderr.write(`${warning}\n`);
}

if (
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main();
}
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
