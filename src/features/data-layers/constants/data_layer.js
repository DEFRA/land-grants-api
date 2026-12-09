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

export const DATA_LAYER_NAMES = [
  ...Object.keys(DATA_LAYER_TYPES),
  ...LESS_FAVOURED_AREA_LAYER_NAMES
]
