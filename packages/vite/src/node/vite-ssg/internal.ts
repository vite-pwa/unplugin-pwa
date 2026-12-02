import type { VitePWAStrategy } from '@unplugin-pwa/core'
import type { SWType } from '@vite-pwa/workbox-build/types'
import type {
  ViteBundler,
  VitePWAPluginContext,
} from '../vite-context'
import { pwaAssetsResolver } from '../pwa-assets-resolver'
import { setViteSSGPWAAPI } from './context'

let pwaContext: VitePWAPluginContext<any, any, any> | undefined

function createPWAContext<
  B extends ViteBundler,
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  factory: () => VitePWAPluginContext<B, UserStrategy, T>,
): VitePWAPluginContext<B, UserStrategy, T> {
  const ctx = factory()
  ctx.customPwaAssetResolver = pwaAssetsResolver(ctx)
  setViteSSGPWAAPI(ctx)

  return ctx
}

export function getOrCreateViteSSGContext<
  B extends ViteBundler,
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  factory: () => VitePWAPluginContext<B, UserStrategy, T>,
): VitePWAPluginContext<B, UserStrategy, T> {
  if (!pwaContext || pwaContext.devEnvironment) {
    pwaContext = createPWAContext(factory)
  }

  return pwaContext as VitePWAPluginContext<B, UserStrategy, T>
}
