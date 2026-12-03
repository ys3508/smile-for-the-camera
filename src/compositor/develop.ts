import type { FrameSpec } from './types.ts'

/**
 * Stub develop: the Booth's print images were already set by the setPrint effects, so the existing strip
 * composition is the result. The frame specs are accepted for a later compositor and ignored here.
 */
export async function develop(buildStrip: () => Promise<Blob>, _frames: readonly FrameSpec[]): Promise<Blob> {
  return buildStrip()
}
