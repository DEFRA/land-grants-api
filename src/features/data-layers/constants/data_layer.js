export const SSSI = 'sssi'
export const HISTORIC_FEATURES = 'historic_features'
export const LESS_FAVOURED_AREAS = 'less_favoured_areas'
export const MOORLAND = 'moorland'
export const SEVERELY_DISADVANTAGED_AREA = 'severely_disadvantaged_area'

export const DATA_LAYER_TYPES = {
  [SSSI]: 1,
  [LESS_FAVOURED_AREAS]: 2,
  [HISTORIC_FEATURES]: 3
}

const LESS_FAVOURED_AREA_LAYER_NAMES = [MOORLAND, SEVERELY_DISADVANTAGED_AREA]

// Every layer, and the layers the rules engine can measure an area intersection
// for. Must match the intersection strategies in rules-engine/services/dataProviders.js
export const DATA_LAYER_NAMES = [
  ...Object.keys(DATA_LAYER_TYPES),
  ...LESS_FAVOURED_AREA_LAYER_NAMES
]

// The layers the rules engine can measure a boundary intersection for. Must match
// the boundary intersection strategies in rules-engine/services/dataProviders.js
export const BOUNDARY_INTERSECTION_LAYER_NAMES = [
  SSSI,
  HISTORIC_FEATURES,
  MOORLAND,
  SEVERELY_DISADVANTAGED_AREA
]
