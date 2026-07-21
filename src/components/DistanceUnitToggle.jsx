import { DISTANCE_UNITS } from '../systems/units/distanceUnits.js'
import { useSolarStore } from '../store/useSolarStore.js'

export function DistanceUnitToggle({ className = '' }) {
  const distanceUnit = useSolarStore((state) => state.distanceUnit)
  const setDistanceUnit = useSolarStore((state) => state.setDistanceUnit)
  return <div className={`inline-flex border border-cyan-300/20 bg-[#020811]/76 p-0.5 ${className}`} role="group" aria-label="Distance units">
    {DISTANCE_UNITS.map((unit) => <button key={unit.id} type="button" title={unit.label} aria-pressed={distanceUnit === unit.id} onClick={() => setDistanceUnit(unit.id)} className={`min-w-9 px-2 py-1 text-[8px] uppercase tracking-[.12em] transition ${distanceUnit === unit.id ? 'bg-cyan-300/18 text-cyan-50' : 'text-cyan-100/42 hover:text-white'}`}>{unit.shortLabel}</button>)}
  </div>
}
