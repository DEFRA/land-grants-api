import {
  MOORLAND,
  SEVERELY_DISADVANTAGED_AREA
} from '~/src/features/data-layers/constants/data_layer.js'

export const SDA_REF_CODES = ['S', 'MS']

export const MOORLAND_REF_CODES = ['M', 'MS', 'MD']

export const lessFavouredAreaRefCodes = {
  [MOORLAND]: MOORLAND_REF_CODES,
  [SEVERELY_DISADVANTAGED_AREA]: SDA_REF_CODES
}
