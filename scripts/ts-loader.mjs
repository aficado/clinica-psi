import { registerHooks } from "node:module";
import { existsSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function tryFile(basePath) {
  const candidates = [basePath, `${basePath}.ts`, `${basePath}.tsx`, join(basePath, "index.ts")];
  for (const c of candidates) {
    if (existsSync(c) && statSync(c).isFile()) {
      return pathToFileURL(c).href;
    }
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = join(rootDir, specifier.slice(2));
      const found = tryFile(target);
      if (found) return { url: found, shortCircuit: true };
    }
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL) {
      const parentDir = dirname(fileURLToPath(context.parentURL));
      const found = tryFile(resolve(parentDir, specifier));
      if (found) return { url: found, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
