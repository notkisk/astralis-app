import type { AiExplorationContext } from '../../types/ai'

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const includesAny = (value: string, terms: string[]) => terms.some((term) => value.includes(term))
const textValue = (value: unknown, fallback: string) => typeof value === 'string' || typeof value === 'number' ? String(value) : fallback

function objectSummary(context: AiExplorationContext) {
  const object = context.object
  if (!object) return 'Astra is currently showing the wider exploration scene. Select a planet, moon, star, or spacecraft and I can connect its data to what you see on screen.'
  return object.summary ?? `${object.name} is cataloged as ${object.type}. Its visual scale is adjusted so its important features remain readable in the explorer.`
}

export function getPrebuiltResponse(context: AiExplorationContext, question: string): string | null {
  const prompt = normalize(question)
  const object = context.object

  if (!object) {
    if (includesAny(prompt, ['what can you do', 'help', 'explain this', 'what am i looking'])) {
      return 'I can identify selected objects, explain their science, compare them, and run safe visual demonstrations through Astra’s scene tools. Select a target or right-click one to begin a contextual analysis.'
    }
    return null
  }

  const data = object.data
  const name = object.name
  const firstFact = object.facts[0] ?? objectSummary(context)
  const radius = textValue(data.radiusKm ?? data.radiusSolar, 'not listed in this curated view')
  const mass = textValue(data.mass ?? data.massSolar, 'not precisely listed')
  const temperature = textValue(data.avgTemp ?? data.temperatureKelvin, 'dependent on the modeled region')
  const distance = textValue(data.distanceLightYears ?? data.distanceFromSun, 'shown on a compressed educational scale')
  const gravity = textValue(data.gravity, 'determined by its mass and radius')
  const orbitalPeriod = textValue(data.orbitalPeriod, 'dependent on its current system')

  if (context.internalStructure.open && context.internalStructure.selectedLayer && includesAny(prompt, ['layer', 'made of', 'internal', 'structure', 'inside'])) {
    const layer = context.internalStructure.selectedLayer
    const layerName = textValue(layer.name, 'This selected layer')
    const description = textValue(layer.description ?? layer.summary, 'It is an inferred internal region reconstructed from indirect evidence.')
    const composition = textValue(layer.composition, 'high-pressure material')
    return `${layerName} is modeled primarily as ${composition.toLowerCase()}. ${description} The cutaway is educational: boundaries inside distant worlds are inferred from gravity, magnetism, seismic behavior, and laboratory physics.`
  }

  if (name === 'Mars' && includesAny(prompt, ['red', 'color', 'look like'])) {
    return 'Mars looks red because iron-bearing minerals in its surface dust oxidized, much like rust. Winds spread that fine copper-colored dust over darker volcanic rock and into the thin atmosphere, making the color visible across the whole planet.'
  }
  if (name === 'Saturn' && includesAny(prompt, ['ring', 'unique', 'look like'])) {
    return 'Saturn’s rings are countless ice-rich particles sharing a thin orbital plane, not one solid sheet. Collisions flatten the system while moons sculpt gaps, waves, and sharp edges through gravity.'
  }
  if (name === 'Earth' && includesAny(prompt, ['life', 'survive', 'habitable', 'unique'])) {
    return 'Earth combines stable surface liquid water, a protective atmosphere, active geology, and a global magnetic field. Those systems regulate climate and shield a biosphere, making Earth the only world presently known to support life.'
  }
  if (name === 'Moon' && includesAny(prompt, ['fall', 'orbit', 'move', 'earth'])) {
    return 'The Moon is always falling toward Earth, but its sideways velocity carries it forward fast enough to keep missing the surface. Gravity continuously bends that motion into an orbit, while tides slowly transfer energy and move the Moon farther away.'
  }

  if (object.objectType === 'star') {
    const spectralClass = textValue(data.spectralClass, object.type)
    const starTemperature = textValue(data.temperatureKelvin, temperature)
    if (includesAny(prompt, ['color', 'look like', 'temperature'])) return `${name}’s ${spectralClass} spectrum corresponds to a surface temperature near ${starTemperature} K in the catalog. That temperature shapes its color, while the observatory shader adds restrained granulation and corona detail without changing its spectral identity.`
    if (includesAny(prompt, ['old', 'age'])) return `${name} is estimated to be about ${textValue(data.ageBillionsYears, 'an uncertain number of')} billion years old. Stellar ages are inferred from mass, chemistry, luminosity, and evolutionary stage, so the estimate is less direct than measuring distance or temperature.`
    if (includesAny(prompt, ['die', 'fate', 'lifecycle'])) return `${name} is currently in the ${textValue(data.lifecycleStage, object.type)} stage. Its expected fate is ${textValue(data.expectedFate, 'controlled mainly by how much mass remains after nuclear fuel is exhausted')}, with timing that can remain uncertain for rare or variable stars.`
    if (includesAny(prompt, ['sun', 'compare'])) return `${name} has a catalog radius of about ${textValue(data.radiusSolar, 'an uncertain number of')} Suns and a mass of about ${textValue(data.massSolar, 'an uncertain number of')} Suns. The shared-scale comparison mode is the clearest way to see how dramatically stellar radius and brightness can differ.`
  }

  if (object.objectType === 'spacecraft') {
    if (includesAny(prompt, ['unique', 'interesting', 'mission'])) return `${name} is notable because ${firstFact} Its reconstructed trajectory is tied to Astra’s universal timeline, so mission events and position changes can be explored together.`
    if (includesAny(prompt, ['move', 'orbit', 'trajectory', 'where'])) return `${name} follows a curated reconstructed trajectory rather than a cosmetic planetary orbit. The timeline moves it through major mission milestones, while scene distances and model size are enlarged for navigation and selection.`
    if (includesAny(prompt, ['human', 'survive', 'live'])) return `${name} is an uncrewed spacecraft, so it does not provide a human habitat. Its thermal control, power, communications, and attitude systems are designed for instruments and long-duration robotic operation instead.`
  }

  if (object.objectType === 'moon' && includesAny(prompt, ['parent', 'planet', 'compare'])) {
    return `${name} orbits ${object.parentName ?? 'its parent planet'} and is much smaller, with a radius of ${radius} km in the catalog. Its surface environment, tides, and orbital evolution are dominated by that parent relationship rather than by an independent path around the Sun.`
  }

  if (includesAny(prompt, ['unique', 'special', 'interesting fact', 'most interesting'])) return `${name} stands out because ${firstFact} Its ${object.type.toLowerCase()} identity is best understood by combining the visible surface, the information panel, and its motion in the current scene.`
  if (includesAny(prompt, ['survive', 'humans', 'live here', 'habitable'])) return `${name} is not naturally safe for people without substantial protection and life support. Temperature (${temperature}), gravity (${gravity}), atmosphere, pressure, and radiation would determine the dominant hazards.`
  if (includesAny(prompt, ['compare', 'earth'])) return `${name} has a radius of ${radius} km, mass ${mass}, and temperature ${temperature} in this catalog. Earth’s liquid-water surface and dense protective atmosphere make it a useful reference, but the most important differences depend on ${name}’s object type and environment.`
  if (includesAny(prompt, ['explain simply', 'explain this simply', 'like i am 10', 'like im 10'])) return `${name} is a ${object.type.toLowerCase()} shaped by what it is made of, how hot it is, and the gravity around it. Think of it as one member of a huge space neighborhood, following rules that Astra can make visible with orbits, vectors, and scale comparisons.`
  if (includesAny(prompt, ['notice visually', 'what should i notice', 'look like', 'why does it look'])) return `${name} is rendered to emphasize ${firstFact} Watch its color, limb or corona, rotation, and nearby paths together; those are the quickest visual clues to composition and environment.`
  if (includesAny(prompt, ['how far', 'distance'])) return `${name}’s catalog distance is ${distance}. Astra compresses visual distance for navigation, so the panel value is the scientific reference rather than the apparent spacing on screen.`
  if (includesAny(prompt, ['internal', 'structure', 'inside'])) return `${name}’s interior is modeled as layered material shaped by composition, pressure, and heat. Where a cutaway is available, it is a scientific reconstruction rather than a direct view inside the object.`
  if (includesAny(prompt, ['move', 'orbit', 'why does it move'])) return `${name}’s displayed motion is governed by gravity and a curated orbital period of ${orbitalPeriod}. The timeline accelerates or compresses that motion so changes remain visible during exploration.`
  if (includesAny(prompt, ['change', 'orbit'])) return `Changing ${name}’s orbit would alter its energy, sunlight, temperature, and gravitational relationships. A large change could destabilize moons or neighboring bodies, so Astra treats this as an educational scenario rather than a prediction.`

  return null
}
