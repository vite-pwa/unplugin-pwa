import { readFile } from 'node:fs/promises'
import { expect, it } from 'vitest'

it('declares @types/trusted-types, imported by the shared client types', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))

  expect(manifest.dependencies).toHaveProperty('@types/trusted-types')
})
