import {
  areaActionsTransformer,
  lengthActionsTransformer,
  sizeTransformer,
  sssiConsentRequiredActionTransformer,
  heferRequiredActionTransformer
} from './parcelActions.transformer.js'

describe('sizeTransformer', () => {
  test('should transform area to correct format', () => {
    const area = 1000
    const result = sizeTransformer(area, 'ha')

    expect(result).toEqual({ unit: 'ha', value: 1000 })
  })
})

describe('areaActionsTransformer', () => {
  test('should transform current actions to actions with sqm', () => {
    const plannedActions = [{ actionCode: 'UPL1', quantity: 190, unit: 'sqm' }]

    const result = areaActionsTransformer(plannedActions)

    expect(result).toEqual([{ actionCode: 'UPL1', areaSqm: 190 }])
  })

  test('should transform current actions to actions with ha', () => {
    const plannedActions = [
      { actionCode: 'UPL1', quantity: 5.1267, unit: 'ha' }
    ]

    const result = areaActionsTransformer(plannedActions)

    expect(result).toEqual([{ actionCode: 'UPL1', areaSqm: 51267 }])
  })

  test('should keep the base action a supplement names', () => {
    const plannedActions = [
      {
        actionCode: 'SPM3',
        quantity: 1000,
        unit: 'sqm',
        baseActionCode: 'CLIG3'
      }
    ]

    const result = areaActionsTransformer(plannedActions)

    expect(result).toEqual([
      { actionCode: 'SPM3', areaSqm: 1000, baseActionCode: 'CLIG3' }
    ])
  })

  test('should return empty array when plannedActions is null', () => {
    const plannedActions = null

    const result = areaActionsTransformer(plannedActions)

    expect(result).toEqual([])
  })

  test('should transform current actions to actions when area is already sqm', () => {
    const plannedActions = [{ actionCode: 'UPL1', quantity: 1000, unit: 'sqm' }]

    const result = areaActionsTransformer(plannedActions)

    expect(result).toEqual([{ actionCode: 'UPL1', areaSqm: 1000 }])
  })
})

describe('lengthActionsTransformer', () => {
  test('should transform current actions to actions with boundary length', () => {
    const actions = [{ actionCode: 'BND1', quantity: 300, unit: 'm' }]

    const result = lengthActionsTransformer(actions)

    expect(result).toEqual([{ actionCode: 'BND1', billedLengthMeters: 300 }])
  })

  test('should transform every action it is given', () => {
    const actions = [
      { actionCode: 'BND1', quantity: 300, unit: 'm' },
      { actionCode: 'BND2', quantity: 120, unit: 'm' }
    ]

    const result = lengthActionsTransformer(actions)

    expect(result).toEqual([
      { actionCode: 'BND1', billedLengthMeters: 300 },
      { actionCode: 'BND2', billedLengthMeters: 120 }
    ])
  })

  test('should return empty array when actions is null', () => {
    const actions = null

    const result = lengthActionsTransformer(actions)

    expect(result).toEqual([])
  })
})

describe('sssiConsentRequiredActionTransformer', () => {
  test('should add sssiConsentRequired property to actions based on action code', () => {
    const responseParcels = [
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          { code: 'ACTION1', description: 'Action 1' },
          { code: 'ACTION2', description: 'Action 2' }
        ]
      }
    ]
    const sssiConsentRequiredAction = {
      ACTION1: { caveat: { metadata: { percentageOverlap: 10 } } },
      ACTION2: {}
    }

    const result = sssiConsentRequiredActionTransformer(
      responseParcels,
      sssiConsentRequiredAction
    )

    expect(result).toEqual([
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          {
            code: 'ACTION1',
            description: 'Action 1',
            sssiConsentRequired: true
          },
          {
            code: 'ACTION2',
            description: 'Action 2',
            sssiConsentRequired: false
          }
        ]
      }
    ])
  })

  test('should handle multiple parcels with multiple actions', () => {
    const responseParcels = [
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          { code: 'ACTION1', description: 'Action 1' },
          { code: 'ACTION2', description: 'Action 2' }
        ]
      },
      {
        parcelId: 'P789',
        sheetId: 'S012',
        actions: [
          { code: 'ACTION3', description: 'Action 3' },
          { code: 'ACTION1', description: 'Action 1' }
        ]
      }
    ]
    const sssiConsentRequiredAction = {
      ACTION1: { caveat: { metadata: { percentageOverlap: 10 } } },
      ACTION2: {},
      ACTION3: { caveat: { metadata: { percentageOverlap: 15 } } }
    }

    const result = sssiConsentRequiredActionTransformer(
      responseParcels,
      sssiConsentRequiredAction
    )

    expect(result).toEqual([
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          {
            code: 'ACTION1',
            description: 'Action 1',
            sssiConsentRequired: true
          },
          {
            code: 'ACTION2',
            description: 'Action 2',
            sssiConsentRequired: false
          }
        ]
      },
      {
        parcelId: 'P789',
        sheetId: 'S012',
        actions: [
          {
            code: 'ACTION3',
            description: 'Action 3',
            sssiConsentRequired: true
          },
          {
            code: 'ACTION1',
            description: 'Action 1',
            sssiConsentRequired: true
          }
        ]
      }
    ])
  })

  test('should set sssiConsentRequired to false when action code is not in map', () => {
    const responseParcels = [
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          { code: 'ACTION1', description: 'Action 1' },
          { code: 'ACTION2', description: 'Action 2' }
        ]
      }
    ]
    const sssiConsentRequiredAction = {
      ACTION1: { caveat: { metadata: { percentageOverlap: 10 } } }
    }

    const result = sssiConsentRequiredActionTransformer(
      responseParcels,
      sssiConsentRequiredAction
    )

    expect(result).toEqual([
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          {
            code: 'ACTION1',
            description: 'Action 1',
            sssiConsentRequired: true
          },
          {
            code: 'ACTION2',
            description: 'Action 2',
            sssiConsentRequired: false
          }
        ]
      }
    ])
  })

  test('should handle empty actions array', () => {
    const responseParcels = [
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: []
      }
    ]
    const sssiConsentRequiredAction = {
      ACTION1: { caveat: { metadata: { percentageOverlap: 10 } } }
    }

    const result = sssiConsentRequiredActionTransformer(
      responseParcels,
      sssiConsentRequiredAction
    )

    expect(result).toEqual([
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: []
      }
    ])
  })

  test('should handle empty parcels array', () => {
    const responseParcels = []
    const sssiConsentRequiredAction = {
      ACTION1: { caveat: { metadata: { percentageOverlap: 10 } } }
    }

    const result = sssiConsentRequiredActionTransformer(
      responseParcels,
      sssiConsentRequiredAction
    )

    expect(result).toEqual([])
  })

  test('should handle empty sssiConsentRequiredAction map', () => {
    const responseParcels = [
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          { code: 'ACTION1', description: 'Action 1' },
          { code: 'ACTION2', description: 'Action 2' }
        ]
      }
    ]
    const sssiConsentRequiredAction = {}

    const result = sssiConsentRequiredActionTransformer(
      responseParcels,
      sssiConsentRequiredAction
    )

    expect(result).toEqual([
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          {
            code: 'ACTION1',
            description: 'Action 1',
            sssiConsentRequired: false
          },
          {
            code: 'ACTION2',
            description: 'Action 2',
            sssiConsentRequired: false
          }
        ]
      }
    ])
  })
})

describe('heferRequiredActionTransformer', () => {
  test('should add heferRequired property to actions based on action code', () => {
    const responseParcels = [
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          { code: 'ACTION1', description: 'Action 1' },
          { code: 'ACTION2', description: 'Action 2' }
        ]
      }
    ]
    const heferRequiredAction = {
      ACTION1: { caveat: { metadata: { percentageOverlap: 10 } } },
      ACTION2: {}
    }

    const result = heferRequiredActionTransformer(
      responseParcels,
      heferRequiredAction
    )

    expect(result).toEqual([
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          {
            code: 'ACTION1',
            description: 'Action 1',
            heferRequired: true
          },
          {
            code: 'ACTION2',
            description: 'Action 2',
            heferRequired: false
          }
        ]
      }
    ])
  })

  test('should handle multiple parcels with multiple actions', () => {
    const responseParcels = [
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          { code: 'ACTION1', description: 'Action 1' },
          { code: 'ACTION2', description: 'Action 2' }
        ]
      },
      {
        parcelId: 'P789',
        sheetId: 'S012',
        actions: [
          { code: 'ACTION3', description: 'Action 3' },
          { code: 'ACTION1', description: 'Action 1' }
        ]
      }
    ]
    const heferRequiredAction = {
      ACTION1: { caveat: { metadata: { percentageOverlap: 10 } } },
      ACTION2: {},
      ACTION3: { caveat: { metadata: { percentageOverlap: 15 } } }
    }

    const result = heferRequiredActionTransformer(
      responseParcels,
      heferRequiredAction
    )

    expect(result).toEqual([
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          {
            code: 'ACTION1',
            description: 'Action 1',
            heferRequired: true
          },
          {
            code: 'ACTION2',
            description: 'Action 2',
            heferRequired: false
          }
        ]
      },
      {
        parcelId: 'P789',
        sheetId: 'S012',
        actions: [
          {
            code: 'ACTION3',
            description: 'Action 3',
            heferRequired: true
          },
          {
            code: 'ACTION1',
            description: 'Action 1',
            heferRequired: true
          }
        ]
      }
    ])
  })

  test('should set heferRequired to false when action code is not in map', () => {
    const responseParcels = [
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          { code: 'ACTION1', description: 'Action 1' },
          { code: 'ACTION2', description: 'Action 2' }
        ]
      }
    ]
    const heferRequiredAction = {
      ACTION1: { caveat: { metadata: { percentageOverlap: 10 } } }
    }

    const result = heferRequiredActionTransformer(
      responseParcels,
      heferRequiredAction
    )

    expect(result).toEqual([
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          {
            code: 'ACTION1',
            description: 'Action 1',
            heferRequired: true
          },
          {
            code: 'ACTION2',
            description: 'Action 2',
            heferRequired: false
          }
        ]
      }
    ])
  })

  test('should handle empty actions array', () => {
    const responseParcels = [
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: []
      }
    ]
    const heferRequiredAction = {
      ACTION1: { caveat: { metadata: { percentageOverlap: 10 } } }
    }

    const result = heferRequiredActionTransformer(
      responseParcels,
      heferRequiredAction
    )

    expect(result).toEqual([
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: []
      }
    ])
  })

  test('should handle empty parcels array', () => {
    const responseParcels = []
    const heferRequiredAction = {
      ACTION1: { caveat: { metadata: { percentageOverlap: 10 } } }
    }

    const result = heferRequiredActionTransformer(
      responseParcels,
      heferRequiredAction
    )

    expect(result).toEqual([])
  })

  test('should handle empty heferRequiredAction map', () => {
    const responseParcels = [
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          { code: 'ACTION1', description: 'Action 1' },
          { code: 'ACTION2', description: 'Action 2' }
        ]
      }
    ]
    const heferRequiredAction = {}

    const result = heferRequiredActionTransformer(
      responseParcels,
      heferRequiredAction
    )

    expect(result).toEqual([
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [
          {
            code: 'ACTION1',
            description: 'Action 1',
            heferRequired: false
          },
          {
            code: 'ACTION2',
            description: 'Action 2',
            heferRequired: false
          }
        ]
      }
    ])
  })

  test('should return responseParcels when responseParcels is null', () => {
    const heferRequiredAction = {
      ACTION1: { caveat: { metadata: { percentageOverlap: 10 } } }
    }

    const result = heferRequiredActionTransformer(null, heferRequiredAction)

    expect(result).toBeNull()
  })

  test('should return responseParcels when heferRequiredAction is null', () => {
    const responseParcels = [
      {
        parcelId: 'P123',
        sheetId: 'S456',
        actions: [{ code: 'ACTION1', description: 'Action 1' }]
      }
    ]

    const result = heferRequiredActionTransformer(responseParcels, null)

    expect(result).toEqual(responseParcels)
  })
})
