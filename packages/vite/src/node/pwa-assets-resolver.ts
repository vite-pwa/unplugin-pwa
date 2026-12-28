import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { CustomPwaAssetResolver } from '@unplugin-pwa/core/context-types'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { ViteBundler, VitePWAPluginContext } from './vite-context'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildPwaAsset } from '@unplugin-pwa/core/build-pwa-asset'
import { DEV_PWA_DUAL_SW_SWITCHER_NAME, DEV_PWA_REGISTER_NAME } from '@unplugin-pwa/core/constants'

export function pwaAssetsResolver<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  ctx: VitePWAPluginContext<ViteBundler, UserStrategy, T>,
): CustomPwaAssetResolver {
  const base = path.dirname(fileURLToPath(import.meta.url))
  const isDev = ctx.devEnvironment
  const useCache = !isDev
  const folder = isDev
    ? '../client/dev/vite'
    : '../client/build'

  // to resolve ./register.js for framework virtual modules at rolldown memory build
  const registerPath = isDev
    ? path.resolve(base, folder, 'register.js')
    : path.resolve(base, '../client/build', 'register.js')
  const registerDir = path.dirname(registerPath)

  const fileCache = new Map<string, string>()

  function readAssetSync(filePath: string): string {
    if (useCache) {
      const cached = fileCache.get(filePath)
      if (cached !== undefined) {
        return cached
      }
    }
    const content = readFileSync(filePath, 'utf-8')
    if (useCache) {
      fileCache.set(filePath, content)
    }
    return content
  }

  return async (asset, virtualName) => {
    if (asset === 'register-sw') {
      return await buildPwaAsset(
        readAssetSync(path.resolve(base, `${folder}/registerSW.js`)),
        ctx,
      )
    }

    const virtualPath = isDev
      ? virtualName === 'register'
        ? registerPath
        : path.resolve(base, '../client/build', `${virtualName}.js`)
      : path.resolve(base, folder, `${virtualName}.js`)

    let code = readAssetSync(virtualPath)
    if (isDev) {
      if (ctx.bundler === 'vite' && ctx.inspectorRequiresViteDevtools && ctx.resolvedOptions.devOptions?.inspector === 'vite-devtools') {
        code += `
if (typeof window !== 'undefined' && import.meta.env.DEV) {
  const script = document.createElement('script');
  script.type = 'module';
  script.src = \`\${new URL(import.meta.url).origin}/__devtools/embedded.js\`;
  document.body.appendChild(script);
}
`
      }

      if (ctx.hmrRequiresSwitcher) {
        const prefaceIdx = code.indexOf('export function registerSW(')
        if (prefaceIdx !== -1) {
          const imports = code.slice(0, prefaceIdx)
          const registerSWCode = code.slice(prefaceIdx)
          code = `import { registerDevSW } from "./hmr.js";
${imports}

if (import.meta.hot) {
  registerDevSW();
}

${registerSWCode}
`
        }
      }
    }

    return await buildPwaAsset(
      code,
      ctx,
      {
        resolveId(id) {
          return id === DEV_PWA_REGISTER_NAME || id === DEV_PWA_DUAL_SW_SWITCHER_NAME || id === './hmr.js' ? id : undefined
        },
        load(id) {
          if (id === DEV_PWA_REGISTER_NAME) {
            return readAssetSync(registerPath)
          }

          if (id === './hmr.js') {
            return readAssetSync(path.resolve(registerDir, 'hmr.js'))
          }

          if (id === DEV_PWA_DUAL_SW_SWITCHER_NAME) {
            return readAssetSync(path.resolve(registerDir, DEV_PWA_DUAL_SW_SWITCHER_NAME))
          }

          return undefined
        },
      },
    )
  }
}
