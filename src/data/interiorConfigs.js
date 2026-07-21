const simplified = 'Layer boundaries, proportions, and materials are simplified for visualization. Interior models are inferred from observational data and may contain significant uncertainty.'

const materialDefaults = {
  rock: { roughness: 0.88, metalness: 0.02, opacity: 1 },
  'molten-rock': { roughness: 0.58, metalness: 0.04, opacity: 1 },
  'liquid-metal': { roughness: 0.31, metalness: 0.48, opacity: 1 },
  'solid-metal': { roughness: 0.43, metalness: 0.64, opacity: 1 },
  'molecular-gas': { roughness: 0.72, metalness: 0, opacity: 0.96 },
  'metallic-hydrogen': { roughness: 0.37, metalness: 0.3, opacity: 0.98 },
  'ice-mixture': { roughness: 0.84, metalness: 0.02, opacity: 1 },
  atmosphere: { roughness: 0.76, metalness: 0, opacity: 0.86 },
  plasma: { roughness: 0.48, metalness: 0, opacity: 1 },
}

const layer = (id, name, innerRadius, outerRadius, color, materialType, summary, details = {}) => ({
  id,
  name,
  innerRadius,
  outerRadius,
  color,
  cutColor: details.cutColor ?? color,
  materialType,
  summary,
  roughness: details.roughness ?? materialDefaults[materialType]?.roughness ?? 0.7,
  metalness: details.metalness ?? materialDefaults[materialType]?.metalness ?? 0,
  opacity: details.opacity ?? materialDefaults[materialType]?.opacity ?? 1,
  emissive: details.emissive ?? '#000000',
  emissiveIntensity: details.emissiveIntensity ?? 0,
  description: details.description ?? summary,
  approximateThickness: details.approximateThickness ?? `${Math.round(innerRadius * 100)}-${Math.round(outerRadius * 100)}% of radius`,
  approximateTemperature: details.approximateTemperature ?? 'Model dependent',
  pressure: details.pressure ?? 'Model dependent',
  composition: details.composition ?? 'Inferred planetary material',
  state: details.state ?? 'Inferred',
  energyTransfer: details.energyTransfer ?? 'Heat transfer',
  confidence: details.confidence ?? 'inferred',
  uncertaintyNote: details.uncertaintyNote,
  boundaryStyle: details.boundaryStyle ?? 'defined',
  visualNote: details.visualNote,
})

const config = (bodyType, layers, details = {}) => ({
  bodyType,
  layers,
  visibleAngleDeg: details.visibleAngleDeg ?? 258,
  atmosphereColor: details.atmosphereColor,
  supportsCorona: details.supportsCorona ?? false,
  scientificDisclaimer: simplified,
  ...details,
})

export const interiorConfigs = {
  Sun: config('star', [
    layer('core', 'Core', 0, 0.25, '#fff0a8', 'plasma', 'Fusion converts hydrogen into helium in the Suns dense center.', { cutColor: '#fff8d8', emissive: '#ffcf55', emissiveIntensity: 0.34, approximateTemperature: '~15 million C', pressure: '~250 billion atmospheres', composition: 'Hydrogen and helium plasma', state: 'Plasma', energyTransfer: 'Nuclear fusion and radiation', confidence: 'high' }),
    layer('radiative-zone', 'Radiative Zone', 0.25, 0.7, '#e29a28', 'plasma', 'Photons diffuse outward through dense plasma over immense timescales.', { cutColor: '#f5bd45', emissive: '#c96b18', emissiveIntensity: 0.16, approximateTemperature: '~7 to 2 million C', composition: 'Ionized hydrogen and helium', state: 'Dense plasma', energyTransfer: 'Radiative diffusion', confidence: 'high' }),
    layer('convective-zone', 'Convective Zone', 0.7, 0.97, '#b9471f', 'plasma', 'Hot plasma rises while cooler plasma descends in convective cells.', { cutColor: '#db6b2b', emissive: '#a72d12', emissiveIntensity: 0.14, approximateTemperature: '~2 million to 5,500 C', composition: 'Ionized hydrogen and helium', state: 'Plasma', energyTransfer: 'Convection', confidence: 'high' }),
    layer('photosphere', 'Photosphere', 0.97, 1, '#d99b37', 'plasma', 'The Suns visible surface, patterned by granulation.', { cutColor: '#efbd5b', emissive: '#d88925', emissiveIntensity: 0.22, approximateThickness: '~500 km', approximateTemperature: '~5,500 C', composition: 'Hydrogen plasma', state: 'Plasma', energyTransfer: 'Radiates into space', confidence: 'high' }),
  ], { supportsCorona: true, visibleAngleDeg: 262 }),

  Mercury: config('rocky', [
    layer('core', 'Iron-Rich Core', 0, 0.82, '#8d8176', 'solid-metal', 'A proportionally enormous metallic core dominates Mercury.', { cutColor: '#b5a99a', composition: 'Iron, nickel, and sulfur', state: 'Solid and partly liquid metal', approximateThickness: '~2,000 km radius', approximateTemperature: '~1,500-2,000 C', confidence: 'model-dependent', uncertaintyNote: 'The size is well constrained, but the solid-to-liquid proportions remain model dependent.' }),
    layer('mantle', 'Silicate Mantle', 0.82, 0.965, '#6c5142', 'rock', 'A comparatively thin silicate mantle surrounds the oversized core.', { cutColor: '#866451', composition: 'Magnesium- and iron-bearing silicate rock', state: 'Solid, slowly deforming rock', approximateThickness: '~350 km', confidence: 'model-dependent' }),
    layer('crust', 'Crust', 0.965, 1, '#4b4643', 'rock', 'A thin, dark and heavily cratered rocky exterior.', { cutColor: '#68615d', composition: 'Silicate and basaltic rock', state: 'Solid', approximateThickness: '~35 km average', confidence: 'high', visualNote: 'Crust thickness is visually exaggerated.' }),
  ]),

  Venus: config('rocky', [
    layer('core', 'Iron-Rich Core', 0, 0.49, '#665a55', 'solid-metal', 'A dense metallic core inferred from Venus mass and gravity.', { cutColor: '#8f7b70', composition: 'Iron and nickel', state: 'Exact liquid fraction unknown', approximateTemperature: '~4,000-5,000 C', confidence: 'inferred', uncertaintyNote: 'The state and detailed structure of Venus core remain uncertain.' }),
    layer('lower-mantle', 'Lower Mantle', 0.49, 0.79, '#8a3f2e', 'rock', 'Dense silicate rock under extreme pressure.', { cutColor: '#a95b3c', composition: 'High-pressure silicate rock', state: 'Solid but ductile', approximateTemperature: '~2,000-4,000 C', confidence: 'inferred' }),
    layer('upper-mantle', 'Upper Mantle', 0.79, 0.97, '#a85831', 'molten-rock', 'Hot silicate material capable of very slow convection.', { cutColor: '#c87845', emissive: '#4f1308', emissiveIntensity: 0.035, composition: 'Silicate rock', state: 'Mostly solid, locally molten', approximateTemperature: '~700-2,000 C', confidence: 'inferred' }),
    layer('crust', 'Crust', 0.97, 1, '#76513a', 'rock', 'A warm rocky surface hidden beneath dense clouds.', { cutColor: '#987052', composition: 'Basaltic rock', state: 'Solid', approximateThickness: '~20-50 km', confidence: 'model-dependent', visualNote: 'Crust thickness is visually exaggerated.' }),
  ], { atmosphereColor: '#c99554' }),

  Earth: config('rocky', [
    layer('inner-core', 'Solid Inner Core', 0, 0.19, '#b9afa0', 'solid-metal', 'A dense solid iron-nickel sphere under immense pressure.', { cutColor: '#ded4c2', composition: 'Iron and nickel', state: 'Solid metal', approximateThickness: '~1,220 km radius', approximateTemperature: '~5,200 C', pressure: '~3.5 million atmospheres', confidence: 'high' }),
    layer('outer-core', 'Liquid Outer Core', 0.19, 0.55, '#9a4d29', 'liquid-metal', 'Convecting liquid metal powers Earths global magnetic field.', { cutColor: '#c66c35', emissive: '#5c170a', emissiveIntensity: 0.055, composition: 'Iron, nickel, and light elements', state: 'Liquid metal', approximateThickness: '~2,260 km', approximateTemperature: '~4,000-5,700 C', energyTransfer: 'Convection and magnetic dynamo', confidence: 'high' }),
    layer('lower-mantle', 'Lower Mantle', 0.55, 0.89, '#713b2a', 'rock', 'Dense hot rock that convects over geological timescales.', { cutColor: '#935038', composition: 'High-pressure magnesium silicates', state: 'Solid but ductile', approximateThickness: '~2,230 km', approximateTemperature: '~1,500-3,700 C', confidence: 'high' }),
    layer('upper-mantle', 'Upper Mantle', 0.89, 0.985, '#8f4c31', 'molten-rock', 'Rocky mantle with a weaker zone that permits plate motion.', { cutColor: '#b36a43', emissive: '#461208', emissiveIntensity: 0.025, composition: 'Olivine-rich silicate rock', state: 'Mostly solid with partial melt', approximateThickness: '~660 km', approximateTemperature: '~500-1,600 C', confidence: 'high' }),
    layer('crust', 'Crust', 0.985, 1, '#3f4b42', 'rock', 'A very thin fractured shell carrying continents and ocean basins.', { cutColor: '#66705e', composition: 'Continental and oceanic silicate rock', state: 'Solid', approximateThickness: '~5-70 km', confidence: 'high', visualNote: 'Crust thickness is exaggerated for readability.' }),
  ], { atmosphereColor: '#527f9a' }),

  Mars: config('rocky', [
    layer('core', 'Iron-Sulfur Core', 0, 0.51, '#77635b', 'liquid-metal', 'A low-density metallic core enriched in sulfur.', { cutColor: '#a28470', emissive: '#4b180d', emissiveIntensity: 0.035, composition: 'Iron, nickel, sulfur, and light elements', state: 'Likely liquid', approximateTemperature: '~1,500-2,000 C', confidence: 'model-dependent', uncertaintyNote: 'Seismic measurements constrain the core, but its exact composition remains under study.' }),
    layer('mantle', 'Mantle', 0.51, 0.91, '#763827', 'rock', 'A thick iron-rich silicate mantle that has cooled substantially.', { cutColor: '#984c31', composition: 'Iron-rich silicate rock', state: 'Solid, slowly deforming', approximateTemperature: '~700-1,800 C', confidence: 'model-dependent' }),
    layer('crust', 'Thick Crust', 0.91, 1, '#6a3026', 'rock', 'A relatively thick oxidized crust compared with Earth.', { cutColor: '#8f4938', composition: 'Basaltic rock and iron oxides', state: 'Solid', approximateThickness: '~24-72 km', confidence: 'model-dependent', visualNote: 'Crust thickness is slightly exaggerated.' }),
  ]),

  Jupiter: config('gas-giant', [
    layer('dilute-core', 'Diluted Heavy-Element Core', 0, 0.3, '#665248', 'molecular-gas', 'A diffuse heavy-element-rich region without a sharp solid boundary.', { cutColor: '#897165', composition: 'Rock- and ice-forming elements mixed with hydrogen', state: 'Diffuse supercritical fluid', approximateTemperature: '~20,000 C', confidence: 'inferred', boundaryStyle: 'diffuse', uncertaintyNote: 'Jupiters deepest boundaries are gradual and strongly model dependent.' }),
    layer('metallic-hydrogen', 'Metallic Hydrogen', 0.3, 0.68, '#8f7147', 'metallic-hydrogen', 'Immense pressure turns hydrogen into an electrically conducting fluid.', { cutColor: '#b5945d', composition: 'Metallic hydrogen and helium', state: 'Dense conducting fluid', approximateTemperature: '~5,000-20,000 C', energyTransfer: 'Convection and electrical currents', confidence: 'model-dependent', boundaryStyle: 'diffuse' }),
    layer('molecular-envelope', 'Molecular H-He Envelope', 0.68, 0.95, '#a77e61', 'molecular-gas', 'Hydrogen and helium become steadily denser toward the interior.', { cutColor: '#c29b7b', composition: 'Molecular hydrogen and helium', state: 'Compressed fluid and gas', approximateTemperature: '~1,000-5,000 C', confidence: 'model-dependent', boundaryStyle: 'diffuse' }),
    layer('cloud-layer', 'Cloud and Atmosphere', 0.95, 1, '#c5a07c', 'atmosphere', 'Banded ammonia, ammonium hydrosulfide, and water cloud decks.', { cutColor: '#ddc09c', composition: 'Hydrogen, helium, ammonia, and water clouds', state: 'Gas and cloud aerosols', approximateThickness: 'Outer few percent of radius', approximateTemperature: '~-110 C cloud tops', confidence: 'high' }),
  ], { visibleAngleDeg: 252 }),

  Saturn: config('gas-giant', [
    layer('core', 'Rock-Ice Rich Core', 0, 0.23, '#665a50', 'rock', 'A dense central region rich in heavy elements and ices.', { cutColor: '#87786a', composition: 'Rock, ice-forming compounds, and metals', state: 'Dense high-pressure material', approximateTemperature: '~10,000 C', confidence: 'inferred', boundaryStyle: 'diffuse', uncertaintyNote: 'Saturns central region may blend gradually into metallic hydrogen.' }),
    layer('metallic-hydrogen', 'Metallic Hydrogen', 0.23, 0.55, '#94784d', 'metallic-hydrogen', 'A conducting fluid hydrogen layer surrounding the core region.', { cutColor: '#b39862', composition: 'Metallic hydrogen and helium', state: 'Dense conducting fluid', approximateTemperature: '~5,000-10,000 C', confidence: 'model-dependent', boundaryStyle: 'diffuse' }),
    layer('helium-rain', 'Helium-Rain Transition', 0.55, 0.7, '#a47a47', 'liquid-metal', 'Helium droplets may separate and fall, releasing internal heat.', { cutColor: '#c59a5c', composition: 'Hydrogen with descending helium droplets', state: 'Dense fluid transition', approximateTemperature: '~3,000-6,000 C', energyTransfer: 'Convection and helium separation', confidence: 'inferred', boundaryStyle: 'diffuse' }),
    layer('molecular-envelope', 'Molecular H-He Envelope', 0.7, 0.95, '#b29b78', 'molecular-gas', 'Hydrogen and helium increase smoothly in density with depth.', { cutColor: '#cdbb97', composition: 'Molecular hydrogen and helium', state: 'Compressed fluid and gas', approximateTemperature: '~1,000-4,000 C', confidence: 'model-dependent' }),
    layer('cloud-layer', 'Cloud Layer', 0.95, 1, '#d1c19e', 'atmosphere', 'Pale ammonia-rich cloud bands form Saturns visible surface.', { cutColor: '#e3d7b7', composition: 'Hydrogen, helium, and ammonia clouds', state: 'Gas and cloud aerosols', approximateTemperature: '~-140 C cloud tops', confidence: 'high' }),
  ], { visibleAngleDeg: 252 }),

  Uranus: config('ice-giant', [
    layer('rocky-core', 'Rocky Core', 0, 0.21, '#6d6862', 'rock', 'A compact rocky and metallic center under extreme pressure.', { cutColor: '#97918a', composition: 'Silicate rock and metal', state: 'High-pressure solid or fluid', approximateTemperature: '~5,000 C', confidence: 'inferred' }),
    layer('ice-mantle', 'Ice-Rich Fluid Mantle', 0.21, 0.76, '#5b9daa', 'ice-mixture', 'A dense hot fluid rich in water, ammonia, and methane, not ordinary ice.', { cutColor: '#8bc5ce', composition: 'Water, ammonia, and methane-rich fluid', state: 'Hot dense ionic or superionic fluid', approximateTemperature: '~2,000-5,000 C', confidence: 'model-dependent', uncertaintyNote: 'The mantle state and mixing are inferred from high-pressure models.' }),
    layer('molecular-envelope', 'Outer Molecular Envelope', 0.76, 0.95, '#5998a1', 'molecular-gas', 'A hydrogen-helium envelope enriched with methane.', { cutColor: '#83bdc3', composition: 'Hydrogen, helium, and methane', state: 'Compressed fluid and gas', approximateTemperature: '~500-2,000 C', confidence: 'model-dependent' }),
    layer('atmosphere', 'Methane Atmosphere', 0.95, 1, '#86c2c7', 'atmosphere', 'A pale cyan atmosphere whose methane absorbs red light.', { cutColor: '#b1dde0', composition: 'Hydrogen, helium, and methane', state: 'Gas', approximateTemperature: '~-195 C', confidence: 'high' }),
  ]),

  Neptune: config('ice-giant', [
    layer('rocky-core', 'Silicate-Metal Core', 0, 0.23, '#687079', 'solid-metal', 'A dense silicate and iron-nickel central region.', { cutColor: '#a5afb8', composition: 'Silicate rock, iron, and nickel', state: 'High-pressure solid or fluid', approximateTemperature: '~5,000 C', confidence: 'inferred' }),
    layer('ice-mantle', 'Ice-Rich Fluid Mantle', 0.23, 0.77, '#6ba9bd', 'ice-mixture', 'A vast hot fluid mantle rich in water, ammonia, and methane.', { cutColor: '#9ed1df', composition: 'Water, ammonia, and methane-rich fluid', state: 'Hot dense ionic or superionic fluid', approximateTemperature: '~2,000-5,000 C', confidence: 'model-dependent', uncertaintyNote: 'The mantle is called icy for composition, not because it resembles frozen surface ice.' }),
    layer('outer-envelope', 'Outer Gaseous Envelope', 0.77, 0.95, '#315f9b', 'molecular-gas', 'A deep blue hydrogen-helium envelope enriched with methane.', { cutColor: '#4f82bd', composition: 'Hydrogen, helium, and methane', state: 'Compressed fluid and gas', approximateTemperature: '~500-2,000 C', confidence: 'model-dependent' }),
    layer('atmosphere', 'Methane Atmosphere', 0.95, 1, '#2356a7', 'atmosphere', 'A wind-swept upper atmosphere with methane and high cloud features.', { cutColor: '#3f78ce', composition: 'Hydrogen, helium, methane, and cloud ices', state: 'Gas', approximateTemperature: '~-200 C', confidence: 'high' }),
  ], { visibleAngleDeg: 256 }),
}

const compositionPalettes = {
  Mercury: {
    core: ['#b5a28d', '#d2b58f'], mantle: ['#8e7968', '#b19a84'], crust: ['#5d5b58', '#86817b'],
  },
  Venus: {
    core: ['#796b63', '#a88e7d'], 'lower-mantle': ['#a34e30', '#d17045'], 'upper-mantle': ['#c36734', '#e5965a'], crust: ['#9b6941', '#c99361'],
  },
  Earth: {
    'inner-core': ['#d6b676', '#f0d193'], 'outer-core': ['#b75e30', '#e18548'], 'lower-mantle': ['#8f4930', '#bd6b47'], 'upper-mantle': ['#b75f39', '#df8a56'], crust: ['#56695b', '#81947e'],
  },
  Mars: {
    core: ['#9f6e4d', '#c99162'], mantle: ['#9f462f', '#d06843'], crust: ['#8b3d2e', '#b95d45'],
  },
  Jupiter: {
    'dilute-core': ['#7d6657', '#a9886e', 'rock'], 'metallic-hydrogen': ['#b0833f', '#d5aa5a'], 'molecular-envelope': ['#c59a70', '#e0bd8c'], 'cloud-layer': ['#d7bd9b', '#efdbc1'],
  },
  Saturn: {
    core: ['#7a6a5c', '#a69481'], 'metallic-hydrogen': ['#aa8247', '#d0a45c'], 'helium-rain': ['#c08c45', '#e0ad63'], 'molecular-envelope': ['#d4bd96', '#ead8b4'], 'cloud-layer': ['#e5d5b3', '#f4e8cf'],
  },
  Uranus: {
    'rocky-core': ['#70828b', '#a3b5bc'], 'ice-mantle': ['#78c2cf', '#b6e5ea'], 'molecular-envelope': ['#69b7c5', '#9ed5dd'], atmosphere: ['#a5dce1', '#d2f0f2'],
  },
  Neptune: {
    'rocky-core': ['#788894', '#b7c3cc'], 'ice-mantle': ['#77c4dd', '#b9e8f2'], 'outer-envelope': ['#3c78c6', '#68a4e6'], atmosphere: ['#2865c4', '#5694eb'],
  },
}

for (const [planetName, palette] of Object.entries(compositionPalettes)) {
  for (const layerConfig of interiorConfigs[planetName].layers) {
    const visual = palette[layerConfig.id]
    if (!visual) continue
    layerConfig.color = visual[0]
    layerConfig.cutColor = visual[1]
    if (visual[2]) layerConfig.materialType = visual[2]
  }
}

export function getInteriorConfig(name) {
  return interiorConfigs[name] ?? null
}
