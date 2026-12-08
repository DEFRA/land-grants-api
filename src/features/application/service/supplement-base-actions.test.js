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

const applied = (code, quantity) => ({ code, quantity })

const onParcel = (appliedOnParcel) => ({
  sheetId: 'SD6154',
  parcelId: '8973',
  actions: appliedOnParcel
})

const baseActionsOf = (code, appliedOnParcel, enabledActions = actions) => {
  const landAction = onParcel(appliedOnParcel)

  return getSupplementBaseActions(
    landAction.actions.find((a) => a.code === code),
    landAction,
    enabledActions,
    baseCodesBySupplement
  )
}

describe('getSupplementBaseActions', () => {
  test('gives the base action applied for on the parcel, in square metres', () => {
    expect(
      baseActionsOf('GRH7_26', [
        applied('CLIG3_26', 5),
        applied('CAGF1', 3),
        applied('GRH7_26', 4)
      ])
    ).toEqual({
      baseCodes: ['CLIG3_26'],
      onParcel: [{ actionCode: 'CLIG3_26', areaSqm: 50000 }]
    })
  })

  test('gives none on the parcel for a supplement applied for without its base action', () => {
    expect(
      baseActionsOf('GRH7_26', [applied('CAGF1', 10), applied('GRH7_26', 4)])
    ).toEqual({ baseCodes: ['CLIG3_26'], onParcel: [] })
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

  test('gives every one of its base actions on the parcel', () => {
    expect(
      baseActionsOf('SPM3_26', [
        applied('CLIG3_26', 5),
        applied('AGF1_26', 3),
        applied('SPM3_26', 8)
      ]).onParcel
    ).toEqual([
      { actionCode: 'CLIG3_26', areaSqm: 50000 },
      { actionCode: 'AGF1_26', areaSqm: 30000 }
    ])
  })

  test("leaves out another supplement's base action", () => {
    expect(
      baseActionsOf('GRH7_26', [
        applied('AGF1_26', 3),
        applied('SPM3_26', 1),
        applied('GRH7_26', 1)
      ]).onParcel
    ).toEqual([])
  })

  test('keeps a base action measured in square metres as it is', () => {
    expect(
      baseActionsOf(
        'GRH7_26',
        [applied('CLIG3_26', 5000), applied('GRH7_26', 1)],
        [enabled('CLIG3_26', 'sqm'), enabled('GRH7_26')]
      ).onParcel
    ).toEqual([{ actionCode: 'CLIG3_26', areaSqm: 5000 }])
  })

  test('gives no base actions for an action that is not a supplement', () => {
    expect(
      baseActionsOf('CLIG3_26', [applied('CLIG3_26', 5), applied('GRH7_26', 4)])
    ).toEqual({ baseCodes: [], onParcel: [] })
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
    onParcel: [{ actionCode: 'CLIG3_26', areaSqm }]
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

  test('lets a supplement with several base actions use them all', () => {
    expect(
      capSupplementAtBaseActions(
        parcelLeaves(100000),
        'SPM3_26',
        {
          baseCodes: ['CLIG3_26', 'AGF1_26'],
          onParcel: [
            { actionCode: 'CLIG3_26', areaSqm: 50000 },
            { actionCode: 'AGF1_26', areaSqm: 30000 }
          ]
        },
        80000
      )
    ).toMatchObject({
      availableAreaSqm: 80000,
      explanations: [
        { title: 'Result' },
        {
          title:
            'Available area for supplement SPM3_26 within base action CLIG3_26 and AGF1_26',
          content: [
            'The available area for SPM3_26 is 8 ha.',
            'SPM3_26 is a supplement of CLIG3_26 and AGF1_26, which is applied to 8 ha.',
            'The available area for SPM3_26 cannot be more than the applied area of CLIG3_26 and AGF1_26.'
          ]
        }
      ]
    })
  })

  test.each([
    [
      ['CLIG3_26'],
      'GRH7_26 is a supplement of CLIG3_26, which is not applied for on this land parcel in this application.'
    ],
    [
      ['CLIG3_26', 'AGF1_26'],
      'GRH7_26 is a supplement of CLIG3_26 or AGF1_26, none of which is applied for on this land parcel in this application.'
    ]
  ])(
    'leaves a supplement without its base action on the parcel no area',
    (baseCodes, line) => {
      const held = capSupplementAtBaseActions(
        parcelLeaves(100000),
        'GRH7_26',
        {
          baseCodes,
          onParcel: []
        },
        0
      )

      expect(held.availableAreaSqm).toBe(0)
      expect(held.explanations.at(-1).content.slice(0, 2)).toEqual([
        'The available area for GRH7_26 is 0 ha.',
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

  const leftFor = (code, appliedOnParcel) => {
    const landAction = onParcel(appliedOnParcel)

    return getAreaLeftWithinBaseActions(
      landAction.actions.find((a) => a.code === code),
      landAction,
      actions,
      supplementsOfClig3,
      compatibilityCheckFn
    )
  }

  test('gives a supplement all of its base action when no other supplement is on it', () => {
    expect(
      leftFor('GRH7_26', [applied('CLIG3_26', 5), applied('GRH7_26', 5)])
    ).toBeCloseTo(50000)
  })

  test('leaves a supplement what the supplements it cannot stack with do not use', () => {
    expect(
      leftFor('GRH8_26', [
        applied('CLIG3_26', 9),
        applied('GRH7_26', 6),
        applied('GRH8_26', 4)
      ])
    ).toBeCloseTo(30000)
  })

  test('lets supplements with a SUPCO row stack on the same land', () => {
    expect(
      leftFor('GRH11_26', [
        applied('CLIG3_26', 9),
        applied('GRH7_26', 9),
        applied('GRH11_26', 9)
      ])
    ).toBeCloseTo(90000)
  })

  test('lets a supplement use every one of its base actions on the parcel', () => {
    expect(
      leftFor('SPM3_26', [
        applied('CLIG3_26', 4),
        applied('AGF1_26', 3),
        applied('SPM3_26', 7)
      ])
    ).toBeCloseTo(70000)
  })

  test('leaves a supplement nothing without its base action on the parcel', () => {
    expect(
      leftFor('GRH7_26', [applied('CAGF1', 4), applied('GRH7_26', 4)])
    ).toBe(0)
  })
})
