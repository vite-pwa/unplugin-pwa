import type { BuildGenerateSWOptions } from '@vite-pwa/workbox-build/build/types'
import type { LegacyBuildServiceWorkerOptions } from '@vite-pwa/workbox-build/build/vite/legacy-types'
import type {
  InjectManifestStrategyOptions,
  SelfDestroyingStrategyOptions,
} from '@vite-pwa/workbox-build/config/types'
import type { BuildResult, SWType } from '@vite-pwa/workbox-build/types'
import type { BuildSWType, Bundler, PWAPluginContext } from './context-types'
import type { RegisterSWData, ResolvedVitePWAOptions, VitePWAStrategy, WebManifestData } from './types'
import { DEV_SW_NAME, FILE_SW_REGISTER } from './constants'
import { createGenerateRegisterSW } from './create-generate-register-sw-script'
import { createWebManifestHtmlLink } from './create-web-manifest-html-link'
import { isDualServiceWorker } from './dual-sw-utilities'

const INJECT_MANIFEST_OPTIONS: Record<keyof InjectManifestStrategyOptions, true> = {
  additionalManifestEntries: true,
  additionalManifestEntriesGenerator: true,
  bundlerLogLevel: true,
  dontCacheBustURLsMatching: true,
  failOnDuplicateManifestEntries: true,
  globDirectory: true,
  globFollow: true,
  globIgnores: true,
  globPatterns: true,
  globStrict: true,
  injectionPoint: true,
  logLevel: true,
  manifestTransforms: true,
  maximumFileSizeToCacheInBytes: true,
  modifyURLPrefix: true,
  swDest: true,
  swSrc: true,
  templatedURLs: true,
  throwMaximumFileSizeToCacheInBytes: true,
}

function pickInjectManifestOptions(options: object): InjectManifestStrategyOptions {
  return Object.fromEntries(
    Object.entries(options).filter(([key]) => Object.hasOwn(INJECT_MANIFEST_OPTIONS, key)),
  ) as InjectManifestStrategyOptions
}

export function preparePWAContext<
  B extends Bundler,
  UserStrategy extends VitePWAStrategy,
  T extends SWType,
>(ctx: PWAPluginContext<B, UserStrategy, T>) {
  // pwa web manifest always generated if present
  ctx.webManifestData = () => {
    const options = ctx.resolvedOptions as ResolvedVitePWAOptions<any, any>
    if (!options.manifest)
      return undefined

    const url = options.manifestFilename
    const manifest = createWebManifestHtmlLink(ctx)

    return <WebManifestData>{
      href: `${ctx.devEnvironment ? options.base : options.buildBase}${url}`,
      useCredentials: options.useCredentials,
      toLinkTag: () => {
        return manifest
      },
    }
  }

  ctx.registerSWData = async () => {
  // we'll return the info only when it is required
    // 1: exclude if not enabled
    const options = ctx.resolvedOptions as ResolvedVitePWAOptions<any, any>
    if (options.disable || (ctx.devEnvironment && !options.devOptions?.enabled))
      return undefined

    // 2: if manual registration or using virtual
    let mode = options.injectRegister
    if (!mode || ctx.useImportRegister) {
      return undefined
    }

    if (mode === 'auto') {
      options.injectRegister = 'script'
      mode = 'script'
    }

    // 3: otherwise we always return the info
    let type: WorkerType = 'classic'
    let script: string | undefined
    let shouldRegisterSW = options.injectRegister === 'inline' || options.injectRegister === 'script' || options.injectRegister === 'script-defer'
    if (ctx.devEnvironment) {
      if (options.devOptions?.enabled === true) {
        type = options.devOptions?.type ?? 'classic'
        script = await createGenerateRegisterSW(ctx, true, true)
        shouldRegisterSW = true
      }
    }
    else {
      script = await createGenerateRegisterSW(ctx, false, true)
      shouldRegisterSW = true
    }

    const base = ctx.devEnvironment ? options.base : options.buildBase

    return <RegisterSWData & { module: boolean }>{
      // hint when required
      shouldRegisterSW,
      module: isDualServiceWorker(ctx),
      mode,
      scope: options.scope,
      // todo: review this, this may be wrong
      inlinePath: `${base}${ctx.devEnvironment ? DEV_SW_NAME : FILE_SW_REGISTER}`,
      registerPath: `${base}${FILE_SW_REGISTER}`,
      type,
      toScriptTag: () => {
        return script
      },
    }
  }
  ctx.build = {
    generateSW: async () => {
      switch (ctx.bundler) {
        case 'rsbuild':
          return await import('@vite-pwa/workbox-build/build/rsbuild/generate-sw').then(({
            generateSW: runGenerateSW,
          }) => runGenerateSW(
            ctx.resolvedOptions.generateSW as import('@vite-pwa/workbox-build/build/types').BuildGenerateSWOptions<T>,
          ))
        case 'vite':
          return await import('@vite-pwa/workbox-build/build/vite/generate-sw').then(({
            generateSW: runGenerateSW,
          }) => runGenerateSW(
            ctx.resolvedOptions.generateSW as BuildGenerateSWOptions<T>,
          ))
        case 'vite-legacy':
          return await import('@vite-pwa/workbox-build/build/vite/legacy-generate-sw').then(({
            generateSWLegacy: runGenerateSWLegacy,
          }) => runGenerateSWLegacy(
            ctx.resolvedOptions.generateSW as LegacyBuildServiceWorkerOptions<T>,
          ))
        case 'rspack':
        case 'webpack':
          return await import('@vite-pwa/workbox-build/build/rolldown/generate-sw').then(({
            generateSW: runGenerateSW,
          }) => runGenerateSW(
            ctx.resolvedOptions.generateSW as BuildGenerateSWOptions<T>,
          ))
      }
    },
    buildSW: async () => {
      switch (ctx.bundler) {
        case 'rsbuild':
          return await import('@vite-pwa/workbox-build/build/rsbuild/build-sw').then(({
            buildSW: runBuildSW,
          }) => runBuildSW(
            ctx.resolvedOptions.buildSW as BuildSWType<'rsbuild', T>,
          ))
        case 'vite':
          return await import('@vite-pwa/workbox-build/build/vite/build-sw').then(({
            buildSW: runBuildSW,
          }) => runBuildSW(
            ctx.resolvedOptions.buildSW as BuildSWType<'vite', T>,
          ))
        case 'vite-legacy':
          return await import('@vite-pwa/workbox-build/build/vite/legacy-build-sw').then(({
            buildSWLegacy: runBuildSWLegacy,
          }) => runBuildSWLegacy(
            ctx.resolvedOptions.buildSW as BuildSWType<'vite-legacy', T>,
          ))
        case 'rspack':
        case 'webpack':
          return await import('@vite-pwa/workbox-build/build/rolldown/build-sw').then(({
            buildSW: runBuildSW,
          }) => runBuildSW(
            ctx.bundler === 'webpack'
              ? ctx.resolvedOptions.buildSW as BuildSWType<'webpack', T>
              : ctx.resolvedOptions.buildSW as BuildSWType<'rspack', T>,
          ))
      }
    },
    injectManifest: () => import('@vite-pwa/workbox-build/inject-manifest').then(({
      injectManifest: runInjectManifest,
    }) => runInjectManifest(
      pickInjectManifestOptions(ctx.resolvedOptions.injectManifest ?? {}),
    )),
    selfDestroyingSW: () => import('@vite-pwa/workbox-build/self-destroying-sw').then(({
      selfDestroyingSW: runSelfDestroyingSW,
    }) => runSelfDestroyingSW(
      ctx.resolvedOptions.selfDestroying as SelfDestroyingStrategyOptions,
    )).then(() => Promise.resolve(true)),
  }
  ctx.dev = {
    options: {
      swName: '',
      swGenerated: false,
      registerSWGenerated: false,
      registerVirtualSWGenerated: false,
      hmrEntryPointGenerated: false,
      swType: ctx.consumerOptions.devOptions?.type ?? 'classic',
      swAssetKeys: new Set(),
      swAssetsPaths: new Map(),
      virtualModules: new Map(),
      tempFolder: undefined!,
      swNames: {
        hasNames: false,
        name: '',
        classic: '',
        module: '',
        path: '',
        classicPath: '',
        modulePath: '',
        devSWDest: '',
      },
      globDirectory: '',
    },
    generateSW: async (options) => {
      switch (ctx.bundler) {
        case 'rsbuild':
          return await import('@vite-pwa/workbox-build/build/rsbuild/generate-sw').then(({
            generateSW: runGenerateSW,
          }) => runGenerateSW(
            Object.assign({}, ctx.resolvedOptions.generateSW ?? {}, options) as import('@vite-pwa/workbox-build/build/types').BuildGenerateSWOptions<T>,
          ))
        case 'vite':
          return await import('@vite-pwa/workbox-build/build/vite/generate-sw').then(({
            generateSW: runGenerateSW,
          }) => runGenerateSW(
            Object.assign({}, ctx.resolvedOptions.generateSW ?? {}, options) as BuildGenerateSWOptions<T>,
          ))
        case 'vite-legacy':
          return await import('@vite-pwa/workbox-build/build/vite/legacy-generate-sw').then(({
            generateSWLegacy: runGenerateSWLegacy,
          }) => runGenerateSWLegacy(
            Object.assign({}, ctx.resolvedOptions.generateSW ?? {}, options) as LegacyBuildServiceWorkerOptions<T>,
          ))
        case 'rspack':
        case 'webpack':
          return await import('@vite-pwa/workbox-build/build/rolldown/generate-sw').then(({
            generateSW: runGenerateSW,
          }) => runGenerateSW(
            Object.assign({}, ctx.resolvedOptions.generateSW ?? {}, options) as BuildGenerateSWOptions<T>,
          ))
      }
    },
    buildSW: async (options) => {
      switch (ctx.bundler) {
        case 'rsbuild':
          return await import('@vite-pwa/workbox-build/build/rsbuild/build-sw').then(({
            buildSW: runBuildSW,
          }) => runBuildSW(
            Object.assign({}, ctx.resolvedOptions.buildSW ?? {}, options) as BuildSWType<'rsbuild', T>,
          ))
        case 'vite':
          return await import('@vite-pwa/workbox-build/build/vite/build-sw').then(({
            buildSW: runBuildSW,
          }) => runBuildSW(
            Object.assign({}, ctx.resolvedOptions.buildSW ?? {}, options) as BuildSWType<'vite', T>,
          ))
        case 'vite-legacy':
          return await import('@vite-pwa/workbox-build/build/vite/legacy-build-sw').then(({
            buildSWLegacy: runBuildSWLegacy,
          }) => runBuildSWLegacy(
            Object.assign({}, ctx.resolvedOptions.buildSW ?? {}, options) as BuildSWType<'vite-legacy', T>,
          ))
        case 'rspack':
        case 'webpack':
          return await import('@vite-pwa/workbox-build/build/rolldown/build-sw').then(({
            buildSW: runBuildSW,
          }) => runBuildSW(
            ctx.bundler === 'webpack'
              ? Object.assign({}, ctx.resolvedOptions.buildSW ?? {}, options) as BuildSWType<'webpack', T>
              : Object.assign({}, ctx.resolvedOptions.buildSW ?? {}, options) as BuildSWType<'rspack', T>,
          ))
      }
    },
    injectManifest: options => import('@vite-pwa/workbox-build/inject-manifest').then(({
      injectManifest: runInjectManifest,
    }) => runInjectManifest(
      pickInjectManifestOptions(Object.assign({}, ctx.resolvedOptions.injectManifest ?? {}, options)),
    )),
    selfDestroyingSW: options => import('@vite-pwa/workbox-build/self-destroying-sw').then(({
      selfDestroyingSW: runSelfDestroyingSW,
    }) => runSelfDestroyingSW(
      options,
    )).then(() => Promise.resolve(true)),
  }

  ctx.runBuild = async (): Promise<BuildResult | boolean> => {
    switch (ctx.strategy) {
      case 'self-destroy-sw':
        return await ctx.build.selfDestroyingSW()
      case 'build-sw':
        return await ctx.build.buildSW()
      case 'generate-sw':
        return await ctx.build.generateSW()
      case 'inject-manifest':
        return await ctx.build.injectManifest()
    }
  }

  return ctx
}
