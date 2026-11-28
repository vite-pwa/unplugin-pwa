import { defineConfig } from 'taze'

export default defineConfig({
  recursive: true,
  write: true,
  includeLocked: true,
  maturityPeriod: 7,
  peer: false,
  mode: 'minor',
  exclude: [
    'taze',
    'node',
    'why-is-node-running',
    'vite@5',
    'vite-plugin-inspect@0',
    'vite@6',
    'vite@7',
    'vite-plugin-inspect@11',
    // pin legacy solid-js: 1.9.20 => possible takeover: will require provenance
    // check:
    // - https://discord.com/channels/722131463138705510/1576215029496291430
    // - https://github.com/vite-pwa/unplugin-pwa/actions/runs/45186997678/job/137735105526
    'solid-js',
    // unpin rolldown once Vite 8.4 released
    // we need both, Vite and Rolldown:
    // using Vite 8.3 with Rolldown 1.3 can cause Vite apps to generated wrong builds
    // 'rolldown',
  ],
  githubActions: {
    style: 'sha',
  },
  depFields: {
    packageManager: false,
  },
})
