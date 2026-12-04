import { HORROR_ASSETS, HORROR_SUPPORT } from './horrorSession.ts'
import type { HorrorEntity, HorrorIntensity, HorrorSide } from './horrorSession.ts'

export type HorrorMoment = 'quiet' | 'first-scare' | 'fake-ending' | 'surprise'

export function HorrorOverlay({
  moment,
  side,
  entity,
  intensity,
}: {
  moment: HorrorMoment
  side: HorrorSide
  entity: HorrorEntity
  intensity: HorrorIntensity
}) {
  if (moment === 'quiet') return null
  const asset = HORROR_ASSETS[entity]
  const support = HORROR_SUPPORT[asset.tone]
  return (
    <div
      className={`shared-horror-overlay horror-${moment} horror-${side} horror-${intensity} horror-tone-${asset.tone}`}
      data-horror-entity={entity}
      data-horror-intensity={intensity}
      aria-hidden="true"
    >
      {moment === 'fake-ending' ? <p>All done! ♡</p> : <>
        <img className="horror-primary-entity" src={asset.src} alt="" draggable={false} />
        <img
          className={`horror-support-asset ${moment === 'surprise' ? 'horror-interface-invader' : 'horror-watching-motif'}`}
          src={moment === 'surprise' ? support.interface : support.watcher}
          alt=""
          draggable={false}
        />
      </>}
    </div>
  )
}
