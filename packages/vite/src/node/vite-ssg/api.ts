export interface ViteSSGPWAAPI {
  /**
   * Generates the PWA Assets and builds the service worker.
   */
  generate: () => Promise<void>
}

export { getViteSSGPWAApi } from './context'
