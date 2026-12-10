import Joi from 'joi'
import { HISTORIC_FEATURES } from '../../../../data-layers/constants/data_layer.js'

export default Joi.object({
  layerName: Joi.string().valid(HISTORIC_FEATURES).required(),
  caveatDescription: Joi.string().required(),
  tolerancePercent: Joi.number().required()
})
