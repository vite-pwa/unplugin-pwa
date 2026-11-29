import { readFile } from 'node:fs/promises'
import { expect, it } from 'vitest'

it('declares sirv, imported by the standalone inspector middleware', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))

  expect(manifest.dependencies).toHaveProperty('sirv')
})
