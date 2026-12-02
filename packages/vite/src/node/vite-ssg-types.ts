export interface ViteSSGPWAAPI {
  generatePWAAssets: () => Promise<void>
  generateSW: () => Promise<void>
}
