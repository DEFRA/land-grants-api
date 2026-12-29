import {
  LESS_FAVOURED_AREAS,
  MOORLAND,
  SEVERELY_DISADVANTAGED_AREA
} from '~/src/features/data-layers/constants/data_layer.js'

const SDA_REF_CODES = ['S', 'MS']
const MOORLAND_REF_CODES = ['M', 'MS', 'MD']

// LFA includes any type of disadvantaged area: disadvantaged, severely disadvantaged, or moorland
const LFA_REF_CODES = ['D', 'S', 'M', 'MS', 'MD']

// Map layer names to the individual LFA codes they represent; when working with data layers we
// we should always use this mapping and not deal with individual codes directly
export const lessFavouredAreaRefCodes = {
  [LESS_FAVOURED_AREAS]: LFA_REF_CODES,
  [MOORLAND]: MOORLAND_REF_CODES,
  [SEVERELY_DISADVANTAGED_AREA]: SDA_REF_CODES
}
