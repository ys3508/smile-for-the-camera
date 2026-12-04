import { PinkPumpkin, PixelCat, SheetGhost } from './Stickers.tsx'
import type { HorrorEntity, HorrorSide } from './horrorSession.ts'

export type HorrorMoment = 'quiet' | 'first-scare' | 'fake-ending' | 'surprise'

export function HorrorOverlay({ moment, side, entity }: { moment: HorrorMoment; side: HorrorSide; entity: HorrorEntity }) {
  if (moment === 'quiet') return null
  const Entity = entity === 'ghost' ? SheetGhost : entity === 'cat' ? PixelCat : PinkPumpkin
  return (
    <div className={`shared-horror-overlay horror-${moment} horror-${side} horror-entity-${entity}`} data-horror-entity={entity} aria-hidden="true">
      {moment === 'fake-ending' ? <p>all done ♡</p> : (
        <div className="corrupted-kawaii-visitor">
          <Entity className="visitor-body" />
          <span className="visitor-bow">୨୧</span>
          <span className="visitor-eye eye-one">●</span>
          <span className="visitor-eye eye-two">●</span>
          <span className="visitor-eye eye-three">●</span>
          <span className="visitor-mouth">⌣</span>
        </div>
      )}
    </div>
  )
}
