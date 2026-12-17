import { existsSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SRC_DIR = resolvePath(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const EXTENSIONS = ['.ts', '.tsx', '.js', '.mjs'];

function resolveWithExtension(basePath) {
  if (existsSync(basePath) && !basePath.endsWith('/')) {
    for (const ext of EXTENSIONS) {
      if (basePath.endsWith(ext)) return pathToFileURL(basePath).href;
    }
  }
  for (const ext of EXTENSIONS) {
    const candidate = `${basePath}${ext}`;
    if (existsSync(candidate)) return pathToFileURL(candidate).href;
  }
  for (const ext of EXTENSIONS) {
    const indexCandidate = resolvePath(basePath, `index${ext}`);
    if (existsSync(indexCandidate)) return pathToFileURL(indexCandidate).href;
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const target = resolveWithExtension(resolvePath(SRC_DIR, specifier.slice(2)));
    if (target) return { url: target, shortCircuit: true };
  }
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && context.parentURL?.startsWith('file:')) {
    const parentDir = dirname(fileURLToPath(context.parentURL));
    const target = resolveWithExtension(resolvePath(parentDir, specifier));
    if (target) return { url: target, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
