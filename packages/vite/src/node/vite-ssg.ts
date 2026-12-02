import type { VitePWAOptions, VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { PluginOption } from 'vite'
import { BuildPwaAssetsPlugin } from './plugins/build-pwa-assets'
import { BuildRegisterSWPlugin } from './plugins/build-register-sw'
import { BuildSWPlugin } from './plugins/build-sw'
import { DevPlugin } from './plugins/dev'
import { DevMiddlewarePlugin } from './plugins/dev-middleware'
import { DevAssetsMiddlewarePlugin } from './plugins/dev-pwa-assets-middleware'
import { DevtoolsPlugin } from './plugins/devtools'
import { InfoPlugin } from './plugins/info'
import { InspectorPlugin } from './plugins/inspector'
import { MainPlugin } from './plugins/main'
import { AssetsPlugin } from './plugins/pwa-assets'
import { VirtualModulesPlugin } from './plugins/virtual-modules'
import { ViteSSGApiPlugin } from './plugins/vite-ssg-api'
import { pwaAssetsResolver } from './pwa-assets-resolver'
import { createVitePWAContext } from './vite-context'

/**
 * Vite SSG PWA plugin (Vite > 5).
 * @param options The PWA options
 */
export function ViteSSGPWA<
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  options: Partial<VitePWAOptions<UserStrategy, T>> = {},
): PluginOption {
  const ctx = createVitePWAContext(
    true,
    options,
  )

  ctx.customPwaAssetResolver = pwaAssetsResolver(ctx)

  return [
    MainPlugin(ctx),
    VirtualModulesPlugin(ctx),
    ViteSSGApiPlugin(ctx),
    InfoPlugin(ctx),
    DevPlugin(ctx),
    DevMiddlewarePlugin(ctx),
    DevAssetsMiddlewarePlugin(ctx),
    AssetsPlugin(ctx),
    BuildRegisterSWPlugin(ctx),
    BuildPwaAssetsPlugin(ctx),
    BuildSWPlugin(ctx),
    InspectorPlugin(ctx),
    DevtoolsPlugin(ctx),
  ]
}
