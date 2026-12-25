import * as nodeModule from 'node:module'
import { dirname, resolve } from 'node:path'

/**
 * Locate the built-in inspector folder.
 *
 * @param base Module URL or file path to resolve `@unplugin-pwa/inspector` from.
 */
export function resolveInspectorDist(base: string | URL = import.meta.url): string | undefined {
  let inspectorJSON: string | undefined

  try {
    // Bun does not expose findPackageJSON as a named export.
    inspectorJSON = nodeModule.findPackageJSON?.('@unplugin-pwa/inspector', base)
  }
  catch {}

  if (!inspectorJSON) {
    try {
      inspectorJSON = nodeModule.createRequire(base).resolve('@unplugin-pwa/inspector/package.json')
    }
    catch {}
  }

  return inspectorJSON
    ? resolve(dirname(inspectorJSON), 'dist')
    : undefined
}
