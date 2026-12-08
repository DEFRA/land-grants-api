import {
  getSupplementBaseActions,
  getAreaLeftWithinBaseActions,
  capSupplementAtBaseActions
} from './supplement-base-actions.js'

// Real 2026 rows: CLIG3_26 is the base of GRH7_26, and CLIG3_26, AGF1_26 and
// OFM1_26 are bases of SPM3_26
const baseCodesBySupplement = new Map([
  ['GRH7_26', new Set(['CLIG3_26'])],
  ['SPM3_26', new Set(['CLIG3_26', 'AGF1_26', 'OFM1_26'])]
])

const enabled = (code, unit = 'ha') => ({
  code,
  applicationUnitOfMeasurement: unit
})
const actions = [
  'CLIG3_26',
  'AGF1_26',
  'CAGF1',
  'GRH7_26',
  'GRH8_26',
  'GRH11_26',
  'SPM3_26'
].map((code) => enabled(code))

const applied = (code, quantity, baseActionCode) => ({
  code,
  quantity,
  ...(baseActionCode && { baseActionCode })
})

const onParcel = (appliedOnParcel) => ({
  sheetId: 'SD6154',
  parcelId: '8973',
  actions: appliedOnParcel
})

const baseActionsOf = (
  code,
  appliedOnParcel,
  enabledActions = actions,
  which = 0
) => {
  const landAction = onParcel(appliedOnParcel)

  return getSupplementBaseActions(
    landAction.actions.filter((a) => a.code === code)[which],
    landAction,
    enabledActions,
    baseCodesBySupplement
  )
}

describe('getSupplementBaseActions', () => {
  test('gives the base action it is applied to, applied for on the parcel, in square metres', () => {
    expect(
      baseActionsOf('GRH7_26', [
        applied('CLIG3_26', 5),
        applied('CAGF1', 3),
        applied('GRH7_26', 4, 'CLIG3_26')
      ])
    ).toEqual({
      baseCodes: ['CLIG3_26'],
      baseActionCode: 'CLIG3_26',
      baseAction: { actionCode: 'CLIG3_26', areaSqm: 50000 }
    })
  })

  test('gives no base action when it is not applied for on the parcel', () => {
    expect(
      baseActionsOf('GRH7_26', [
        applied('CAGF1', 10),
        applied('GRH7_26', 4, 'CLIG3_26')
      ])
    ).toEqual({
      baseCodes: ['CLIG3_26'],
      baseActionCode: 'CLIG3_26',
      baseAction: null
    })
  })

  test('gives no base action when the supplement does not say which it is applied to', () => {
    expect(
      baseActionsOf('GRH7_26', [applied('CLIG3_26', 5), applied('GRH7_26', 4)])
    ).toEqual({
      baseCodes: ['CLIG3_26'],
      baseActionCode: undefined,
      baseAction: null
    })
  })

  test('gives no base action when the one it is applied to is not one of its bases', () => {
    expect(
      baseActionsOf('GRH7_26', [
        applied('CLIG3_26', 5),
        applied('CAGF1', 3),
        applied('GRH7_26', 3, 'CAGF1')
      ])
    ).toEqual({
      baseCodes: ['CLIG3_26'],
      baseActionCode: 'CAGF1',
      baseAction: null
    })
  })

  test('names only the base actions we offer', () => {
    expect(baseActionsOf('SPM3_26', [applied('SPM3_26', 1)]).baseCodes).toEqual(
      ['CLIG3_26', 'AGF1_26']
    )
  })

  test('names every base action when we offer none of them', () => {
    expect(
      baseActionsOf('SPM3_26', [applied('SPM3_26', 1)], [enabled('SPM3_26')])
        .baseCodes
    ).toEqual(['CLIG3_26', 'AGF1_26', 'OFM1_26'])
  })

  test('gives each of the same supplement on two base actions its own base action', () => {
    const appliedOnParcel = [
      applied('CLIG3_26', 5),
      applied('AGF1_26', 3),
      applied('SPM3_26', 5, 'CLIG3_26'),
      applied('SPM3_26', 3, 'AGF1_26')
    ]

    expect(
      baseActionsOf('SPM3_26', appliedOnParcel, actions, 0).baseAction
    ).toEqual({ actionCode: 'CLIG3_26', areaSqm: 50000 })
    expect(
      baseActionsOf('SPM3_26', appliedOnParcel, actions, 1).baseAction
    ).toEqual({ actionCode: 'AGF1_26', areaSqm: 30000 })
  })

  test('keeps a base action measured in square metres as it is', () => {
    expect(
      baseActionsOf(
        'GRH7_26',
        [applied('CLIG3_26', 5000), applied('GRH7_26', 1, 'CLIG3_26')],
        [enabled('CLIG3_26', 'sqm'), enabled('GRH7_26')]
      ).baseAction
    ).toEqual({ actionCode: 'CLIG3_26', areaSqm: 5000 })
  })

  test('gives no base actions for an action that is not a supplement', () => {
    expect(
      baseActionsOf('CLIG3_26', [applied('CLIG3_26', 5), applied('GRH7_26', 4)])
    ).toEqual({ baseCodes: [], baseActionCode: undefined, baseAction: null })
  })
})

describe('capSupplementAtBaseActions', () => {
  const parcelLeaves = (availableAreaSqm) => ({
    availableAreaSqm,
    availableAreaHectares: availableAreaSqm / 10000,
    explanations: [{ title: 'Result', content: ['From the parcel'] }]
  })
  const clig3 = (areaSqm) => ({
    baseCodes: ['CLIG3_26'],
    baseActionCode: 'CLIG3_26',
    baseAction: { actionCode: 'CLIG3_26', areaSqm }
  })

  test('holds a supplement to the area of its base action, saying why', () => {
    expect(
      capSupplementAtBaseActions(
        parcelLeaves(100000),
        'GRH7_26',
        clig3(50000),
        50000
      )
    ).toEqual({
      availableAreaSqm: 50000,
      availableAreaHectares: 5,
      explanations: [
        { title: 'Result', content: ['From the parcel'] },
        {
          title:
            'Available area for supplement GRH7_26 within base action CLIG3_26',
          content: [
            'The available area for GRH7_26 is 5 ha.',
            'GRH7_26 is a supplement of CLIG3_26, which is applied to 5 ha.',
            'The available area for GRH7_26 cannot be more than the applied area of CLIG3_26.'
          ]
        }
      ]
    })
  })

  test('leaves what the parcel leaves when that is less', () => {
    const held = capSupplementAtBaseActions(
      parcelLeaves(30000),
      'GRH7_26',
      clig3(50000),
      50000
    )

    expect(held.availableAreaSqm).toBe(30000)
    expect(held.explanations.at(-1).content[0]).toBe(
      'The available area for GRH7_26 is 3 ha.'
    )
  })

  test('names only the base action a supplement with several is applied to', () => {
    expect(
      capSupplementAtBaseActions(
        parcelLeaves(100000),
        'SPM3_26',
        {
          baseCodes: ['CLIG3_26', 'AGF1_26'],
          baseActionCode: 'AGF1_26',
          baseAction: { actionCode: 'AGF1_26', areaSqm: 30000 }
        },
        30000
      )
    ).toMatchObject({
      availableAreaSqm: 30000,
      explanations: [
        { title: 'Result' },
        {
          title:
            'Available area for supplement SPM3_26 within base action AGF1_26',
          content: [
            'The available area for SPM3_26 is 3 ha.',
            'SPM3_26 is a supplement of AGF1_26, which is applied to 3 ha.',
            'The available area for SPM3_26 cannot be more than the applied area of AGF1_26.'
          ]
        }
      ]
    })
  })

  test.each([
    [
      'it does not say which base action it is applied to',
      { baseCodes: ['CLIG3_26', 'AGF1_26'], baseAction: null },
      'Available area for supplement SPM3_26 within base action CLIG3_26 or AGF1_26',
      'SPM3_26 is a supplemental action but has not been applied to a base. Valid base actions for this supplement are CLIG3_26 or AGF1_26'
    ],
    [
      'the action it is applied to is not one of its base actions',
      { baseCodes: ['CLIG3_26'], baseActionCode: 'CAGF1', baseAction: null },
      'Available area for supplement SPM3_26 within base action CAGF1',
      'SPM3_26 is a supplement of CLIG3_26, not of CAGF1.'
    ],
    [
      'its base action is not applied for on the parcel',
      {
        baseCodes: ['CLIG3_26'],
        baseActionCode: 'CLIG3_26',
        baseAction: null
      },
      'Available area for supplement SPM3_26 within base action CLIG3_26',
      'SPM3_26 is applied to CLIG3_26, which is not applied for on this land parcel in this application.'
    ]
  ])(
    'leaves a supplement no area when %s',
    (_case, supplementBaseActions, title, line) => {
      const held = capSupplementAtBaseActions(
        parcelLeaves(100000),
        'SPM3_26',
        supplementBaseActions,
        0
      )

      expect(held.availableAreaSqm).toBe(0)
      expect(held.explanations.at(-1).title).toBe(title)
      expect(held.explanations.at(-1).content.slice(0, 2)).toEqual([
        'The available area for SPM3_26 is 0 ha.',
        line
      ])
    }
  )

  test('caps a supplement at what the other supplements on its base action leave it', () => {
    expect(
      capSupplementAtBaseActions(
        parcelLeaves(100000),
        'GRH8_26',
        clig3(90000),
        30000
      )
    ).toEqual({
      availableAreaSqm: 30000,
      availableAreaHectares: 3,
      explanations: [
        { title: 'Result', content: ['From the parcel'] },
        {
          title:
            'Available area for supplement GRH8_26 within base action CLIG3_26',
          content: [
            'The available area for GRH8_26 is 3 ha.',
            'GRH8_26 is a supplement of CLIG3_26, which is applied to 9 ha.',
            'The available area for GRH8_26 cannot be more than the applied area of CLIG3_26.'
          ]
        }
      ]
    })
  })
})

describe('getAreaLeftWithinBaseActions', () => {
  // Real 2026 rows: CLIG3_26 is the base of GRH7_26, GRH8_26 and GRH11_26;
  // GRH7_26 and GRH11_26 can stack (SUPCO); GRH7_26 and GRH8_26 cannot
  const supplementsOfClig3 = new Map([
    ['GRH7_26', new Set(['CLIG3_26'])],
    ['GRH8_26', new Set(['CLIG3_26'])],
    ['GRH11_26', new Set(['CLIG3_26'])],
    ['SPM3_26', new Set(['CLIG3_26', 'AGF1_26'])]
  ])
  const sharing = [
    ['CLIG3_26', 'GRH7_26'],
    ['CLIG3_26', 'GRH8_26'],
    ['CLIG3_26', 'GRH11_26'],
    ['CLIG3_26', 'SPM3_26'],
    ['AGF1_26', 'SPM3_26'],
    ['GRH7_26', 'GRH11_26']
  ]
  const compatibilityCheckFn = (a, b) =>
    sharing.some(([x, y]) => (x === a && y === b) || (x === b && y === a))

  const leftFor = (code, appliedOnParcel, which = 0) => {
    const landAction = onParcel(appliedOnParcel)

    return getAreaLeftWithinBaseActions(
      landAction.actions.filter((a) => a.code === code)[which],
      landAction,
      actions,
      supplementsOfClig3,
      compatibilityCheckFn
    )
  }

  test('gives a supplement all of its base action when no other supplement is on it', () => {
    expect(
      leftFor('GRH7_26', [
        applied('CLIG3_26', 5),
        applied('GRH7_26', 5, 'CLIG3_26')
      ])
    ).toBeCloseTo(50000)
  })

  test('leaves a supplement what the supplements it cannot stack with do not use', () => {
    expect(
      leftFor('GRH8_26', [
        applied('CLIG3_26', 9),
        applied('GRH7_26', 6, 'CLIG3_26'),
        applied('GRH8_26', 4, 'CLIG3_26')
      ])
    ).toBeCloseTo(30000)
  })

  test('lets supplements with a SUPCO row stack on the same land', () => {
    expect(
      leftFor('GRH11_26', [
        applied('CLIG3_26', 9),
        applied('GRH7_26', 9, 'CLIG3_26'),
        applied('GRH11_26', 9, 'CLIG3_26')
      ])
    ).toBeCloseTo(90000)
  })

  test('gives a supplement only the base action it is applied to', () => {
    expect(
      leftFor('SPM3_26', [
        applied('CLIG3_26', 4),
        applied('AGF1_26', 3),
        applied('SPM3_26', 3, 'AGF1_26')
      ])
    ).toBeCloseTo(30000)
  })

  test('treats the same supplement on two base actions as two actions', () => {
    const appliedOnParcel = [
      applied('CLIG3_26', 4),
      applied('AGF1_26', 3),
      applied('SPM3_26', 4, 'CLIG3_26'),
      applied('SPM3_26', 3, 'AGF1_26')
    ]

    expect(leftFor('SPM3_26', appliedOnParcel, 0)).toBeCloseTo(40000)
    expect(leftFor('SPM3_26', appliedOnParcel, 1)).toBeCloseTo(30000)
  })

  test('leaves alone the supplements on another base action', () => {
    expect(
      leftFor('GRH8_26', [
        applied('CLIG3_26', 9),
        applied('AGF1_26', 3),
        applied('SPM3_26', 3, 'AGF1_26'),
        applied('GRH8_26', 4, 'CLIG3_26')
      ])
    ).toBeCloseTo(90000)
  })

  test('leaves a supplement nothing without its base action on the parcel', () => {
    expect(
      leftFor('GRH7_26', [
        applied('CAGF1', 4),
        applied('GRH7_26', 4, 'CLIG3_26')
      ])
    ).toBe(0)
  })

  test('leaves a supplement nothing when it does not say which base action it is applied to', () => {
    expect(
      leftFor('GRH7_26', [applied('CLIG3_26', 5), applied('GRH7_26', 4)])
    ).toBe(0)
  })

  test('leaves a supplement nothing when the action it is applied to is not one of its base actions', () => {
    expect(
      leftFor('GRH7_26', [
        applied('CLIG3_26', 5),
        applied('AGF1_26', 5),
        applied('GRH7_26', 4, 'AGF1_26')
      ])
    ).toBe(0)
  })
})
