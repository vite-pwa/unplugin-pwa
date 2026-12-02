import type {
  VitePWAPluginContext,
} from '../vite-context'
import type { ViteSSGPWAAPI } from './api'

let pwaApi: ViteSSGPWAAPI | undefined

export function getViteSSGPWAApi(): ViteSSGPWAAPI | undefined {
  return pwaApi
}

export function setViteSSGPWAAPI(ctx: VitePWAPluginContext<any, any, any>): void {
  pwaApi = {
    async generate() {
      const pwaAssetsGenerator = await ctx.pwaAssetsGenerator
      if (pwaAssetsGenerator) {
        await pwaAssetsGenerator.generate()
      }

      if (!ctx.resolvedOptions.disable) {
        await ctx.runBuild()
      }
    },
  }
}
