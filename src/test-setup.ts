import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom has no canvas. Components guard for a null context, so make that explicit and quiet.
HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext

afterEach(() => cleanup())
