import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { Plugin } from 'vite'
import type { ViteBundler, VitePWAPluginContext } from '../vite-context'
import type { ViteSSGPWAAPI } from './api'
import { preparePWAContextDefaults } from '../helpers'
import { getViteSSGPWAApi } from './api'

export function ViteSSGPlugin<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: VitePWAPluginContext<ViteBundler, UserStrategy, T>): Plugin {
  return <Plugin>{
    name: 'unplugin-pwa:vite-ssg',
    enforce: 'pre',
    sharedDuringBuild: true,
    apply: (_, { command, isPreview }) => {
      ctx.isPreview = isPreview === true
      ctx.devEnvironment = !(command === 'build') && !ctx.isPreview
      return true
    },
    async configResolved(config) {
      // just change the vite config at pwa context
      if (config.build.ssr) {
        ctx.viteConfig = config
        await ctx.hooks.callHook('context:ready')
        return
      }

      ctx.viteConfig = config

      try {
        await preparePWAContextDefaults(true, config, ctx)
      }
      catch (e) {
        await ctx.hooks.callHook('context:ready', e)
        throw e
      }

      await ctx.hooks.callHook('context:ready')
    },
    api: {
      generate: async () => {
        await getViteSSGPWAApi()?.generate()
      },
    } satisfies ViteSSGPWAAPI,
  }
}
