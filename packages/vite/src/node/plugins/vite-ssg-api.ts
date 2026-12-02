import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { Plugin } from 'vite'
import type { ViteBundler, VitePWAPluginContext } from '../vite-context'
import type { ViteSSGPWAAPI } from '../vite-ssg-types'

export function ViteSSGApiPlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: VitePWAPluginContext<ViteBundler, UserStrategy, T>): Plugin {
  return {
    name: 'unplugin-pwa:vite-ssg:api',
    api: {
      async generatePWAAssets() {
        const pwaAssetsGenerator = await ctx.pwaAssetsGenerator
        if (pwaAssetsGenerator) {
          await pwaAssetsGenerator.generate()
        }
      },
      async generateSW() {
        if (!ctx.resolvedOptions.disable) {
          await ctx.runBuild()
        }
      },
    } satisfies ViteSSGPWAAPI,
  }
}
