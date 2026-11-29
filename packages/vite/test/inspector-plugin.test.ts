import {
  INSPECTOR_BASE_PATH,
  INSPECTOR_BASE_PATH_API,
  INSPECTOR_BASE_PATH_URL,
} from '@unplugin-pwa/core/constants'
import * as resolveInspectorDistModule from '@unplugin-pwa/core/resolve-inspector-dist'
import { describe, expect, it, vi } from 'vitest'
import { DevtoolsPlugin } from '../src/node/plugins/devtools'
import { InspectorPlugin } from '../src/node/plugins/inspector'
import { createVitePWAContext } from '../src/node/vite-context'

vi.mock('@unplugin-pwa/core/resolve-inspector-dist', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@unplugin-pwa/core/resolve-inspector-dist')>()
  return {
    ...actual,
    resolveInspectorDist: vi.fn(actual.resolveInspectorDist),
  }
})

describe('inspector plugins', () => {
  it('resolves inspector dist from InspectorPlugin and mounts sirv middleware', async () => {
    const plugin: any = InspectorPlugin({
      envApi: true,
      bundler: 'vite',
      viteConfig: { build: {} },
      resolvedOptions: { devOptions: { inspector: 'standalone' } },
    } as any)

    const middlewares = { use: vi.fn() }
    await plugin.configureServer({ middlewares })

    expect(resolveInspectorDistModule.resolveInspectorDist).toHaveBeenCalledWith(
      new URL('../src/node/plugins/inspector.ts', import.meta.url).href,
    )
    expect(middlewares.use).toHaveBeenCalledWith(INSPECTOR_BASE_PATH_URL, expect.any(Function))
    expect(middlewares.use).toHaveBeenCalledWith(INSPECTOR_BASE_PATH_API, expect.any(Function))
  })

  it('resolves inspector dist from DevtoolsPlugin and hosts static assets', async () => {
    const ctx = createVitePWAContext(true)
    ctx.devEnvironment = true
    ctx.resolvedOptions = { devOptions: { inspector: 'vite-devtools' } } as any

    const plugin: any = DevtoolsPlugin(ctx)
    const hostStatic = vi.fn()
    const registerDock = vi.fn()
    const registerRpc = vi.fn()

    await ctx.hooks.callHook('context:ready')
    await plugin.devtools.setup({
      views: { hostStatic },
      docks: { register: registerDock },
      rpc: { register: registerRpc },
    })

    const expectedDist = vi.mocked(resolveInspectorDistModule.resolveInspectorDist).mock.results[0]?.value
    expect(resolveInspectorDistModule.resolveInspectorDist).toHaveBeenCalledWith(
      new URL('../src/node/plugins/devtools.ts', import.meta.url).href,
    )
    expect(expectedDist).toBeTruthy()
    expect(hostStatic).toHaveBeenCalledWith(INSPECTOR_BASE_PATH, expectedDist)
    expect(registerDock).toHaveBeenCalledWith(expect.objectContaining({
      id: 'unplugin-pwa:inspector',
      url: INSPECTOR_BASE_PATH_URL,
    }))
  })
})
