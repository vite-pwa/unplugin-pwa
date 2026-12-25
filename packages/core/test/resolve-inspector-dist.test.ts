import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import * as nodeModule from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveInspectorDist } from '../src/resolve-inspector-dist'

// 1. Mock the native Node.js module before the code is evaluated
vi.mock('node:module', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:module')>()
  return {
    ...actual,
    findPackageJSON: vi.fn(),
    createRequire: vi.fn(),
  }
})

describe('resolveInspectorDist', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('resolves correctly using findPackageJSON', () => {
    const mockPackagePath = '/mocked/path/@unplugin-pwa/inspector/package.json'

    // Force the first attempt to succeed
    vi.mocked(nodeModule.findPackageJSON).mockReturnValue(mockPackagePath)

    const result = resolveInspectorDist()

    expect(result).toBe(resolve(dirname(mockPackagePath), 'dist'))
    expect(nodeModule.findPackageJSON).toHaveBeenCalledWith(
      '@unplugin-pwa/inspector',
      expect.anything(),
    )
    expect(nodeModule.createRequire).not.toHaveBeenCalled()
  })

  it.each<[string, typeof nodeModule.findPackageJSON | undefined]>([
    ['throws', () => { throw new Error('Not found') }],
    ['returns undefined', () => undefined],
    ['is unavailable', undefined],
  ])('falls back to createRequire if findPackageJSON %s', (_scenario, findPackageJSON) => {
    const mockPackagePath = '/mocked/fallback/@unplugin-pwa/inspector/package.json'
    const mockResolve = vi.fn().mockReturnValue(mockPackagePath)

    const runtime: { findPackageJSON: unknown } = nodeModule
    vi.spyOn(runtime, 'findPackageJSON', 'get').mockReturnValue(findPackageJSON)

    // Setup the fallback
    vi.mocked(nodeModule.createRequire).mockReturnValue({
      resolve: mockResolve,
    } as any)

    const result = resolveInspectorDist()

    expect(result).toBe(resolve(dirname(mockPackagePath), 'dist'))
    expect(nodeModule.createRequire).toHaveBeenCalled()
    expect(mockResolve).toHaveBeenCalledWith('@unplugin-pwa/inspector/package.json')
  })

  it('returns undefined if both methods fail', () => {
    // Both attempts throw an error
    vi.mocked(nodeModule.findPackageJSON).mockImplementation(() => {
      throw new Error('Not found in findPackageJSON')
    })
    vi.mocked(nodeModule.createRequire).mockReturnValue({
      resolve: () => {
        throw new Error('Not found in createRequire')
      },
    } as any)

    const result = resolveInspectorDist()

    expect(result).toBeUndefined()
  })

  it.each([false, true])('resolves @unplugin-pwa/inspector from a caller directory (fallback=%s)', async (fallback) => {
    const actual = await vi.importActual<typeof import('node:module')>('node:module')
    const root = await mkdtemp(resolve(tmpdir(), 'unplugin-pwa-resolve-'))
    try {
      const caller = resolve(root, 'caller/plugin.mjs')
      const unrelated = resolve(root, 'core/index.mjs')
      const inspector = resolve(root, 'caller/node_modules/@unplugin-pwa/inspector')
      await mkdir(resolve(inspector, 'dist'), { recursive: true })
      await mkdir(dirname(unrelated), { recursive: true })
      await writeFile(caller, '')
      await writeFile(unrelated, '')
      await writeFile(resolve(inspector, 'package.json'), JSON.stringify({
        name: '@unplugin-pwa/inspector',
        exports: { './package.json': './package.json' },
      }))

      vi.mocked(nodeModule.findPackageJSON).mockImplementation(
        fallback
          ? () => { throw new Error('Not found') }
          : actual.findPackageJSON,
      )
      vi.mocked(nodeModule.createRequire).mockImplementation(actual.createRequire)

      expect(resolveInspectorDist(pathToFileURL(unrelated))).toBeUndefined()

      vi.mocked(nodeModule.createRequire).mockClear()

      expect(resolveInspectorDist(pathToFileURL(caller))).toBe(resolve(inspector, 'dist'))
      expect(resolveInspectorDist(pathToFileURL(caller).href)).toBe(resolve(inspector, 'dist'))

      if (fallback) {
        expect(nodeModule.createRequire).toHaveBeenCalledWith(pathToFileURL(caller))
        expect(nodeModule.createRequire).toHaveBeenCalledWith(pathToFileURL(caller).href)
      }
      else {
        expect(nodeModule.createRequire).not.toHaveBeenCalled()
      }
    }
    finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})
