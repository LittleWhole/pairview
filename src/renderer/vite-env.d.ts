/// <reference types="vite/client" />

import type { PairviewApi } from '../shared/types'

declare global {
  interface Window {
    pairview: PairviewApi
  }
}

export {}
