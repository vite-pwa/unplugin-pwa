import type { VitePWAOptions, VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type { PluginOption } from 'vite'
import { BuildPwaAssetsPlugin } from '../plugins/build-pwa-assets'
import { BuildRegisterSWPlugin } from '../plugins/build-register-sw'
import { DevPlugin } from '../plugins/dev'
import { DevMiddlewarePlugin } from '../plugins/dev-middleware'
import { DevAssetsMiddlewarePlugin } from '../plugins/dev-pwa-assets-middleware'
import { DevtoolsPlugin } from '../plugins/devtools'
import { InfoPlugin } from '../plugins/info'
import { InspectorPlugin } from '../plugins/inspector'
import { AssetsPlugin } from '../plugins/pwa-assets'
import { VirtualModulesPlugin } from '../plugins/virtual-modules'
import { createVitePWAContext } from '../vite-context'
import { getOrCreateViteSSGContext } from './internal'
import { ViteSSGPlugin } from './vite-ssg'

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
  const ctx = getOrCreateViteSSGContext(() => createVitePWAContext(
    true,
    options,
  ))

  return [
    ViteSSGPlugin(ctx),
    VirtualModulesPlugin(ctx),
    InfoPlugin(ctx),
    DevPlugin(ctx),
    DevMiddlewarePlugin(ctx),
    DevAssetsMiddlewarePlugin(ctx),
    AssetsPlugin(ctx),
    BuildRegisterSWPlugin(ctx),
    BuildPwaAssetsPlugin(ctx),
    InspectorPlugin(ctx),
    DevtoolsPlugin(ctx),
  ]
}
