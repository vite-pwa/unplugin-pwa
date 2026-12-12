import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type {
  SWType,
} from '@vite-pwa/workbox-build/types'
import type { Plugin } from 'vite'
import type { ViteBundler, VitePWAPluginContext } from '../vite-context'
import { exactRegex, prefixRegex } from '@rolldown/pluginutils'
import {
  DEV_SW_VIRTUAL_VIRTUAL,
  RESOLVED_DEV_SW_VIRTUAL_VIRTUAL,
  VIRTUAL_MODULES,
  VIRTUAL_MODULES_MAP,
  VIRTUAL_MODULES_RESOLVED_PREFIX,
} from '@unplugin-pwa/core/constants'
import { generateVirtualModule } from '../generate-virtual-module'

export function VirtualModulesPlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: VitePWAPluginContext<ViteBundler, UserStrategy, T>): Plugin {
  return {
    name: 'unplugin-pwa:virtual-modules',
    enforce: 'pre',
    sharedDuringBuild: true,
    async buildStart() {
      // the dev server generates the modules on request and regenerates them when the
      // service worker changes
      if (ctx.devEnvironment || ctx.resolvedOptions.disable) {
        return
      }

      // Generate every virtual module once, before the build starts loading modules: a
      // nested build started from `load` shares the event loop with the busy host build,
      // and its callbacks wait behind the host ones (seconds instead of milliseconds).
      // A module that fails here is generated again, and its error reported, when loaded.
      await Promise.all(VIRTUAL_MODULES.map(
        id => generateVirtualModule(ctx, VIRTUAL_MODULES_MAP[id]).catch(() => {}),
      ))
    },
    resolveId: {
      filter: { id: [prefixRegex('virtual:pwa-register'), exactRegex(DEV_SW_VIRTUAL_VIRTUAL)] },
      handler(id) {
        // resolve this at build time: won't be resolved by dev plugin
        if (!ctx.devEnvironment && id === DEV_SW_VIRTUAL_VIRTUAL) {
          return RESOLVED_DEV_SW_VIRTUAL_VIRTUAL
        }

        // condition is kept for backward compatibility for below Vite v6.3
        return VIRTUAL_MODULES.includes(id) ? VIRTUAL_MODULES_RESOLVED_PREFIX + id : undefined
      },
    },
    load: {
      filter: { id: [prefixRegex(VIRTUAL_MODULES_RESOLVED_PREFIX), exactRegex(RESOLVED_DEV_SW_VIRTUAL_VIRTUAL)] },
      async handler(id) {
        /* if (!ctx.envApi && ctx.bundler === 'vite-legacy' && ctx.viteConfig.build.ssr) {
          return
        } */

        // resolve this at build time: won't be resolved by dev plugin
        if (!ctx.devEnvironment && id === RESOLVED_DEV_SW_VIRTUAL_VIRTUAL) {
          return `export function registerDevSW() {}\nexport function setDevPWASwitcherReady() {}`
        }

        // condition is kept for backward compatibility for below Vite v6.3
        if (id.startsWith(VIRTUAL_MODULES_RESOLVED_PREFIX)) {
          id = id.slice(VIRTUAL_MODULES_RESOLVED_PREFIX.length)
        }
        else {
          return
        }

        if (VIRTUAL_MODULES.includes(id)) {
          ctx.useImportRegister = true
          return await generateVirtualModule(ctx, VIRTUAL_MODULES_MAP[id])
        }
      },
    },
  }
}
