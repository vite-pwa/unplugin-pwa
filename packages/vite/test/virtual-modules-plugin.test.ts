import { DEV_SW_VIRTUAL_VIRTUAL, RESOLVED_DEV_SW_VIRTUAL_VIRTUAL, VIRTUAL_MODULES, VIRTUAL_MODULES_MAP, VIRTUAL_MODULES_RESOLVED_PREFIX } from '@unplugin-pwa/core/constants'
import { describe, expect, it } from 'vitest'
import { VirtualModulesPlugin } from '../src/node/plugins/virtual-modules'

function createPlugin(envApi: boolean, buildSsr = false) {
  const plugin: any = VirtualModulesPlugin({
    envApi,
    devEnvironment: false,
    viteConfig: { build: { ssr: buildSsr } },
  } as any)
  return {
    plugin,
    resolveId: (id: string, ssr?: boolean) => plugin.resolveId.handler.call({}, id, undefined, ssr === undefined ? undefined : { ssr }),
  }
}

describe('virtual modules plugin', () => {
  it('should resolve virtual modules for the client without the environment api', () => {
    const { resolveId } = createPlugin(false)
    expect(resolveId('virtual:pwa-register')).toBe(`${VIRTUAL_MODULES_RESOLVED_PREFIX}virtual:pwa-register`)
    expect(resolveId('virtual:pwa-register/svelte', false)).toBe(`${VIRTUAL_MODULES_RESOLVED_PREFIX}virtual:pwa-register/svelte`)
    expect(resolveId(DEV_SW_VIRTUAL_VIRTUAL)).toBe(RESOLVED_DEV_SW_VIRTUAL_VIRTUAL)
  })

  it('should resolve virtual modules for ssr without the environment api', () => {
    const { resolveId } = createPlugin(false)
    expect(resolveId('virtual:pwa-register', true)).toBeDefined()
    expect(resolveId('virtual:pwa-register/svelte', true)).toBeDefined()
    expect(resolveId(DEV_SW_VIRTUAL_VIRTUAL, true)).toBeDefined()
  })

  it('should resolve virtual modules in an ssr build without the environment api', () => {
    const { resolveId } = createPlugin(false, true)
    expect(resolveId('virtual:pwa-register')).toBeDefined()
  })

  it('should leave environment filtering to applyToEnvironment with the environment api', () => {
    const { resolveId } = createPlugin(true, true)
    expect(resolveId('virtual:pwa-register', true)).toBe(`${VIRTUAL_MODULES_RESOLVED_PREFIX}virtual:pwa-register`)
  })
})

function createBuildPlugin(options: { devEnvironment?: boolean, disable?: boolean, fail?: string } = {}) {
  const calls: string[] = []
  const ctx: any = {
    resolvedOptions: { disable: options.disable },
    devEnvironment: options.devEnvironment === true,
    useImportRegister: false,
    dev: {
      options: {
        registerVirtualSWGenerated: false,
        swAssetsPaths: new Map<string, string>(),
        virtualModules: new Map<string, Promise<string>>(),
      },
    },
    customPwaAssetResolver: async (_type: string, source: string) => {
      calls.push(source)
      if (source === options.fail)
        throw new Error(`cannot build ${source}`)
      return `code for ${source}`
    },
  }
  const plugin: any = VirtualModulesPlugin(ctx)
  return {
    ctx,
    calls,
    buildStart: () => plugin.buildStart.call({}),
    load: (id: string) => plugin.load.handler.call({}, `${VIRTUAL_MODULES_RESOLVED_PREFIX}${id}`),
  }
}

describe('virtual modules plugin: build start', () => {
  it('should generate every virtual module before the build loads them', async () => {
    const { ctx, calls, buildStart, load } = createBuildPlugin()
    await buildStart()
    expect(calls.toSorted()).toEqual(VIRTUAL_MODULES.map(id => VIRTUAL_MODULES_MAP[id]).toSorted())
    expect(ctx.useImportRegister).toBe(false)
    expect(await load('virtual:pwa-register/vue')).toBe('code for vue')
    expect(calls).toHaveLength(VIRTUAL_MODULES.length)
    expect(ctx.useImportRegister).toBe(true)
  })

  it('should generate the virtual modules once for every environment build', async () => {
    const { calls, buildStart } = createBuildPlugin()
    await buildStart()
    await buildStart()
    expect(calls).toHaveLength(VIRTUAL_MODULES.length)
  })

  it('should leave the virtual modules to the dev server', async () => {
    const { calls, buildStart } = createBuildPlugin({ devEnvironment: true })
    await buildStart()
    expect(calls).toEqual([])
  })

  it('should not generate the virtual modules when the plugin is disabled', async () => {
    const { calls, buildStart } = createBuildPlugin({ disable: true })
    await buildStart()
    expect(calls).toEqual([])
  })

  it('should report a failed virtual module only when it is loaded', async () => {
    const { calls, buildStart, load } = createBuildPlugin({ fail: 'react' })
    await expect(buildStart()).resolves.toBeUndefined()
    expect(await load('virtual:pwa-register/vue')).toBe('code for vue')
    await expect(load('virtual:pwa-register/react')).rejects.toThrow('cannot build react')
    expect(calls.filter(source => source === 'react')).toHaveLength(2)
  })
})
