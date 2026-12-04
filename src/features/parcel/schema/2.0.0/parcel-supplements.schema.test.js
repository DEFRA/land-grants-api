import {
  parcelSupplementsSchema,
  parcelSupplementsSuccessResponseSchema
} from './parcel-supplements.schema.js'

const sbi = '106284736'
const parcelId = 'SX0679-9238'
const baseActionCode = 'CLIG3'
const plannedActions = [{ actionCode: 'CLIG3', quantity: 2.5, unit: 'ha' }]

describe('parcelSupplementsSchema', () => {
  test('accepts the base action and every action selected on the parcel, in any unit, each supplement with or without its base action', () => {
    const { error } = parcelSupplementsSchema.validate({
      sbi,
      parcelId,
      baseActionCode,
      plannedActions: [
        ...plannedActions,
        { actionCode: 'AGF1', quantity: 1, unit: 'ha' },
        {
          actionCode: 'GRH7',
          quantity: 1,
          unit: 'ha',
          baseActionCode: 'CLIG3'
        },
        { actionCode: 'GRH8', quantity: 1, unit: 'ha' },
        { actionCode: 'GRH11', quantity: 5000, unit: 'sqm' },
        { actionCode: 'CHRW1', quantity: 120, unit: 'm' }
      ]
    })

    expect(error).toBeUndefined()
  })

  test.each([
    ['without an sbi', { sbi: undefined }],
    ['without a base action', { baseActionCode: undefined }],
    ['with several base actions', { baseActionCode: ['CLIG3', 'AGF1'] }],
    [
      'with the base action given with its area',
      { baseActionCode: plannedActions[0] }
    ],
    ['with the base actions of the old request', { baseActions: ['CLIG3'] }],
    ['with the base action named baseAction', { baseAction: 'CLIG3' }],
    ['without planned actions', { plannedActions: undefined }],
    [
      'with a planned action without a quantity',
      { plannedActions: [{ actionCode: 'CLIG3', unit: 'ha' }] }
    ],
    ['with selected supplements', { selectedSupplements: [] }],
    ['with an invalid parcel id', { parcelId: 'SX0679' }]
  ])('rejects a request %s', (_name, change) => {
    expect(
      parcelSupplementsSchema.validate({
        sbi,
        parcelId,
        baseActionCode,
        plannedActions,
        ...change
      }).error
    ).toBeDefined()
  })

  test.each([
    [
      'the base action is not in the planned actions',
      { baseActionCode: 'AGF1' },
      'Base action missing from plannedActions: AGF1'
    ],
    [
      'the base action is given in metres',
      { plannedActions: [{ actionCode: 'CLIG3', quantity: 100, unit: 'm' }] },
      'Base action must be given as an area greater than zero, in ha or sqm: CLIG3'
    ],
    [
      'the base action has no area',
      { plannedActions: [{ actionCode: 'CLIG3', quantity: 0, unit: 'ha' }] },
      'Base action must be given as an area greater than zero, in ha or sqm: CLIG3'
    ],
    [
      "a supplement's base action is not in the planned actions",
      {
        plannedActions: [
          ...plannedActions,
          {
            actionCode: 'SPM3',
            quantity: 1,
            unit: 'ha',
            baseActionCode: 'AGF1'
          }
        ]
      },
      "SPM3's baseActionCode AGF1 is not in plannedActions"
    ]
  ])('rejects a request when %s', (_name, change, message) => {
    const { error } = parcelSupplementsSchema.validate({
      sbi,
      parcelId,
      baseActionCode,
      plannedActions,
      ...change
    })

    expect(error?.message).toBe(message)
  })
})

describe('parcelSupplementsSchema fields', () => {
  const withFields = (fields) =>
    parcelSupplementsSchema.validate({
      sbi,
      parcelId,
      baseActionCode,
      plannedActions,
      fields
    }).error

  test('accepts actions.results, to explain each supplement', () => {
    expect(withFields(['actions.results'])).toBeUndefined()
  })

  test('accepts no fields', () => {
    expect(withFields([])).toBeUndefined()
  })

  test('rejects a field /parcels/supplements does not offer', () => {
    expect(withFields(['size'])).toBeDefined()
  })
})

describe('parcelSupplementsSuccessResponseSchema', () => {
  const supplement = {
    code: 'GRH7',
    description: 'Haymaking supplement',
    version: '1.0.0',
    availability: { unit: 'ha', value: 2.5 },
    isAvailable: true,
    quantityRequired: true,
    ratePerUnitGbp: 10
  }

  const response = (supplements) => ({
    message: 'success',
    parcelId: '9238',
    sheetId: 'SX0679',
    baseActionCode: 'CLIG3',
    supplements
  })

  test('accepts available and unavailable supplements', () => {
    const { error } = parcelSupplementsSuccessResponseSchema.validate(
      response([
        supplement,
        {
          ...supplement,
          code: 'GRH8',
          isAvailable: false,
          unavailableReason: {
            code: 'no-availability',
            reason: 'There is no remaining availability for this action',
            metadata: {}
          }
        }
      ])
    )

    expect(error).toBeUndefined()
  })

  test('accepts a supplement with its results', () => {
    const { error } = parcelSupplementsSuccessResponseSchema.validate(
      response([
        {
          ...supplement,
          results: {
            totalValidLandCoverSqm: 50000,
            stacks: [],
            explanations: [{ title: 'Base action', content: ['GRH7'] }]
          }
        }
      ])
    )

    expect(error).toBeUndefined()
  })

  test('accepts an empty list of supplements', () => {
    expect(
      parcelSupplementsSuccessResponseSchema.validate(response([])).error
    ).toBeUndefined()
  })

  test('rejects a supplement reporting its own hasSupplements flag', () => {
    expect(
      parcelSupplementsSuccessResponseSchema.validate(
        response([{ ...supplement, hasSupplements: false }])
      ).error
    ).toBeDefined()
  })

  test('rejects a supplement listing base actions', () => {
    expect(
      parcelSupplementsSuccessResponseSchema.validate(
        response([{ ...supplement, baseActionCodes: ['CLIG3'] }])
      ).error
    ).toBeDefined()
  })

  test('rejects base actions given as a list', () => {
    expect(
      parcelSupplementsSuccessResponseSchema.validate({
        ...response([]),
        baseActionCode: ['CLIG3']
      }).error
    ).toBeDefined()
  })
})
