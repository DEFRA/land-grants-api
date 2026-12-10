import {
  HISTORIC_FEATURES,
  LESS_FAVOURED_AREAS,
  MOORLAND,
  SSSI
} from '~/src/features/data-layers/constants/data_layer.js'
export const landCoverClassCodes = [
  '130',
  '240',
  '250',
  '270',
  '280',
  '300',
  '330',
  '580',
  '590',
  '620',
  '640',
  '650'
]

export const rules = [
  {
    name: 'parcel-has-intersection-with-data-layer',
    description: 'Is this parcel on the moorland?',
    version: '1.0.0',
    config: {
      layerName: MOORLAND,
      minimumIntersectionPercent: 50,
      tolerancePercent: 1
    }
  },
  {
    name: 'parcel-is-on-less-favoured-area',
    type: 'parcel-has-intersection-with-data-layer',
    description: 'Is this parcel fully within a Less Favoured Area (LFA)?',
    version: '1.0.0',
    config: {
      layerName: LESS_FAVOURED_AREAS,
      minimumIntersectionPercent: 100,
      tolerancePercent: 1,
      failureMessage:
        'It is not possible to select this action because the land parcel is not fully within a Less Favoured Area (LFA)'
    }
  },
  {
    name: 'applied-for-total-available-area',
    description: 'Has the total available area been applied for?',
    version: '1.0.0'
  },
  {
    name: 'hefer-consent-required',
    description:
      'Does the site require a Historic Environment Farm Environment Record?',
    version: '1.0.0',
    config: {
      layerName: HISTORIC_FEATURES,
      tolerancePercent: 0,
      caveatDescription: 'A hefer is needed from Historic England'
    }
  },
  {
    name: 'sssi-consent-required',
    description: 'Is the site of special scientific interest?',
    version: '1.0.0',
    config: {
      layerName: SSSI,
      tolerancePercent: 1,
      caveatDescription: 'A consent is required from Natural England'
    }
  }
]

export const actions = [
  {
    enabled: true,
    code: 'CMOR1',
    groupId: 1,
    groupName: 'Assess moorland',
    payment: {
      ratePerUnitGbp: 10.6,
      ratePerAgreementPerYearGbp: 272
    },
    applicationUnitOfMeasurement: 'ha',
    durationYears: 3,
    landCoverClassCodes,
    startDate: '2025-01-01',
    version: 1,
    display: true,
    description: 'Assess moorland and produce a written record',
    semanticVersion: '2.0.0',
    rules: rules.slice(0, 3)
  },
  {
    enabled: true,
    code: 'UPL1',
    groupId: 2,
    groupName: 'Livestock grazing on moorland',
    payment: {
      ratePerUnitGbp: 20
    },
    applicationUnitOfMeasurement: 'ha',
    durationYears: 3,
    landCoverClassCodes,
    startDate: '2025-01-01',
    version: 1,
    display: true,
    description: 'Moderate livestock grazing on moorland',
    semanticVersion: '2.0.0',
    rules
  },
  {
    enabled: true,
    code: 'UPL2',
    groupId: 2,
    groupName: 'Livestock grazing on moorland',
    payment: {
      ratePerUnitGbp: 53
    },
    applicationUnitOfMeasurement: 'ha',
    durationYears: 3,
    landCoverClassCodes,
    startDate: '2025-01-01',
    version: 1,
    display: true,
    description: 'Low livestock grazing on moorland',
    semanticVersion: '2.0.0',
    rules
  },
  {
    enabled: true,
    code: 'UPL3',
    groupId: 2,
    groupName: 'Livestock grazing on moorland',
    payment: {
      ratePerUnitGbp: 66
    },
    applicationUnitOfMeasurement: 'ha',
    durationYears: 3,
    landCoverClassCodes,
    startDate: '2025-01-01',
    version: 1,
    display: true,
    description: 'Limited livestock grazing on moorland',
    semanticVersion: '2.0.0',
    rules
  },
  {
    enabled: true,
    code: 'CSAM1',
    groupId: null,
    groupName: null,
    payment: {
      ratePerUnitGbp: 6,
      ratePerAgreementPerYearGbp: 97
    },
    applicationUnitOfMeasurement: 'ha',
    durationYears: 3,
    landCoverClassCodes,
    startDate: '2025-01-01',
    version: 1,
    display: false,
    description: 'Conservation support for moorland',
    semanticVersion: '2.0.0'
  },
  {
    applicationUnitOfMeasurement: 'count',
    code: 'WBD1',
    description: 'Manage ponds',
    display: false,
    displayUnit: 'pond',
    displayUnitPlural: 'ponds',
    durationYears: 3,
    enabled: true,
    groupId: null,
    groupName: null,
    landCoverClassCodes,
    payment: {
      ratePerUnitGbp: 257
    },
    semanticVersion: '2.0.0',
    startDate: '2025-01-01',
    version: 1
  }
]
