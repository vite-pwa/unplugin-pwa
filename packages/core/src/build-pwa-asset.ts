import type { SWType } from '@vite-pwa/workbox-build/types'
import type { OutputOptions, RolldownBuild, RolldownOutput } from 'rolldown'
import type { Bundler, PWAPluginContext } from './context-types'
import type { VitePWAStrategy } from './types'
import { isAbsolute } from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveSWNames } from '@vite-pwa/workbox-build/utils/resolve-sw-names'

export type DependenciesResolved = NonNullable<Pick<import('rolldown').Plugin, 'resolveId' | 'load'>>

/**
 * This module will build `registerSW` or any virtual module.
 * @param code The code to build.
 * @param ctx The context of the PWA bundler.
 * @param resolver Rolldown hooks to resolve dependencies.
 */
export async function buildPwaAsset<
  B extends Bundler,
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(
  code: string,
  ctx: PWAPluginContext<B, UserStrategy, T>,
  resolver?: DependenciesResolved,
): Promise<string> {
  const { filename = 'sw.js' } = ctx.consumerOptions
  const {
    strategy,
    scope,
    buildBase,
    base: useBase,
    buildSW,
    injectManifest,
    updateViaCache,
  } = ctx.resolvedOptions
  const useGenerateSW = strategy === 'generate-sw'

  const {
    swDestPath,
    classicSWDestPath,
    moduleSWDestPath,
  } = resolveSWNames(
    filename,
    strategy === 'generate-sw'
      ? ''
      : strategy === 'build-sw'
        ? buildSW!.swSrc!
        : injectManifest!.swSrc!,
    useGenerateSW,
  )

  let swType: 'classic' | 'module' = 'classic'
  if (ctx.devEnvironment) {
    if (ctx.resolvedOptions.devOptions?.type === 'module') {
      swType = 'module'
    }
  }
  else if (ctx.resolvedOptions.swType === 'module') {
    swType = 'module'
  }

  let mode: string | undefined | null
  if (strategy === 'generate-sw') {
    mode = ctx.resolvedOptions.generateSW?.mode
  }
  else if (strategy === 'build-sw') {
    mode = ctx.resolvedOptions.buildSW?.mode
  }
  else if (strategy === 'inject-manifest') {
    mode = ctx.resolvedOptions.injectManifest?.mode
  }

  const isDevMode = ctx.devEnvironment || mode === 'development'
  const devEnabled = ctx.resolvedOptions.devOptions?.enabled === true

  const base = ctx.devEnvironment ? useBase : buildBase

  return await buildPwaAssetWithRolldown(
    code,
    {
      'process.env.NODE_ENV': JSON.stringify(isDevMode ? 'development' : 'production'),
      'import.meta.PWA_ESM_FALLBACK_SW': JSON.stringify(ctx.resolvedOptions.swType === 'classic-and-module'),
      'import.meta.PWA_SELF_DESTROYING_SW': JSON.stringify(ctx.strategy === 'self-destroy-sw'),
      'import.meta.PWA_SW_URL': JSON.stringify(`${base}${swDestPath}`),
      'import.meta.PWA_SW_CLASSIC_URL': JSON.stringify(`${base}${classicSWDestPath}`),
      'import.meta.PWA_SW_MODULE_URL': JSON.stringify(`${base}${moduleSWDestPath}`),
      'import.meta.PWA_SW_SCOPE': JSON.stringify(scope),
      'import.meta.PWA_SW_TYPE': JSON.stringify(swType),
      'import.meta.PWA_SW_UPDATE_VIA_CACHE': JSON.stringify(updateViaCache),
      'import.meta.PWA_DEV_SERVER': JSON.stringify(ctx.devEnvironment),
      // HMR
      'import.meta.PWA_SW_AUTO_UPDATE': JSON.stringify(ctx.resolvedOptions.registerType === 'autoUpdate'),
      'import.meta.PWA_DEV_ENABLED': JSON.stringify(devEnabled),
      'import.meta.PWA_DEV_UI_ENABLED': JSON.stringify(devEnabled && ctx.resolvedOptions.devOptions?.enableUISwitcher === true),
      'import.meta.PWA_DEV_CURRENT_SW_TYPE': JSON.stringify(ctx.dev.options!.swType),
    },
    ctx.devEnvironment,
    ctx.resolvedOptions.minify!,
    resolver,
  )
}

async function writeAsset(
  instance: RolldownBuild,
  options: OutputOptions,
): Promise<RolldownOutput> {
  try {
    return await instance.generate(options)
  }
  finally {
    await instance.close()
  }
}

async function buildPwaAssetWithRolldown(
  code: string,
  define: Record<string, any>,
  isDev: boolean,
  minify: boolean,
  resolver?: DependenciesResolved,
): Promise<string> {
  const { rolldown } = await import('rolldown')

  const input = 'asset.js'

  const plugins: import('rolldown').Plugin[] = [{
    name: 'pwa-asset-resolver',
    resolveId(id) {
      return id === input ? input : undefined
    },
    load(id) {
      return id === input ? code : undefined
    },
  }]

  if (resolver) {
    plugins.push({
      name: 'pwa-asset-custom-resolver',
      resolveId: resolver.resolveId,
      load: resolver.load,
    })
  }

  plugins.push({
    name: 'pwa-asset-workbox-window-resolver',
    resolveId: {
      filter: { id: /^@vite-pwa\/workbox-window(?:\/|$)/ },
      handler(id) {
        return this.resolve(id, fileURLToPath(import.meta.url), { skipSelf: true })
      },
    },
  }, {
    name: 'pwa-asset-external-resolver',
    resolveId(id, importer) {
      if (importer && !isAbsolute(importer) && !/^[./\0]/.test(id)) {
        return { id, external: true }
      }
    },
  })

  const bundle = await rolldown({
    input,
    platform: 'browser',
    treeshake: true,
    logLevel: 'warn',
    checks: {
      // This build runs inside a hook of the host build and shares its event loop, so its
      // callbacks mostly wait behind the host ones: the [PLUGIN_TIMINGS] report would blame
      // this build for the host's work, and users cannot configure it.
      // Every rolldown 1.x accepts `pluginTimings`; 1.2.10+ also reads it as the deprecated
      // alias of `bundlerTimings`, which older versions reject as an invalid option.
      pluginTimings: false,
    },
    plugins,
    transform: {
      define,
    },
  })

  // in memory build
  const result = await writeAsset(
    bundle,
    {
      format: 'esm',
      topLevelVar: true,
      cleanDir: false,
      comments: {
        legal: !isDev && !minify,
        jsdoc: false,
        annotation: false,
      },
      minify: isDev ? false : minify,
      codeSplitting: false,
    },
  )

  const chunk = result.output.find(e => e.fileName === input && e.type === 'chunk') as import('rolldown').OutputChunk

  return chunk.code
}
