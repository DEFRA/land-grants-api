import { findMaximumAvailableArea } from './availableArea.js'

const PERMANENT_GRASSLAND = '130'
const HECTARE_SQM = 10000

// One ten hectare parcel of permanent grassland, used by every test in this
// suite so that the only thing varying between them is the action's
// designation eligibility.
//
// Hectare by hectare:
//   1     no designation
//   2     no designation
//   3     no designation
//   4     no designation
//   5     no designation
//   6     no designation
//   7     sssi
//   8     sssi and historic_feature
//   9     historic_feature
//   10    historic_feature
//
const TEN_HECTARE_PARCEL = {
  landCoverCodesForAppliedForAction: [
    { landCoverCode: '131', landCoverClassCode: PERMANENT_GRASSLAND }
  ],
  landCoversForParcel: [
    { landCoverClassCode: PERMANENT_GRASSLAND, areaSqm: 10 * HECTARE_SQM }
  ],
  landCoversForExistingActions: {},
  sssiOverlap: [
    { landCoverClassCode: PERMANENT_GRASSLAND, areaSqm: 2 * HECTARE_SQM } // Hectares 7 and 8
  ],
  hfOverlap: [
    { landCoverClassCode: PERMANENT_GRASSLAND, areaSqm: 3 * HECTARE_SQM } // Hectares 8, 9 and 10
  ],
  sssiAndHfOverlap: [
    { landCoverClassCode: PERMANENT_GRASSLAND, areaSqm: 1 * HECTARE_SQM } // Hectare 8 only
  ]
}

const availableAreaOn = (actionCode, eligibility) =>
  findMaximumAvailableArea(actionCode, [], () => true, {
    ...TEN_HECTARE_PARCEL,
    sssiActionEligibility:
      'sssi' in eligibility ? { [actionCode]: eligibility.sssi } : {},
    hfActionEligibility:
      'hf' in eligibility ? { [actionCode]: eligibility.hf } : {}
  })

describe('Available area and designation eligibility', () => {
  test('deducts the sssi land when the action is ineligible on sssi only', () => {
    const result = availableAreaOn('CSAM3_26', { sssi: false, hf: true })

    // Loses hectares 7 and 8, keeps 1-6 and 9-10
    expect(result.availableAreaHectares).toBe(8)
  })

  test('deducts the historic_features land when the action is ineligible on historic_features only', () => {
    const result = availableAreaOn('CNUM2_26', { sssi: true, hf: false })

    // Loses hectares 8, 9 and 10, keeps 1-6 and 7
    expect(result.availableAreaHectares).toBe(7)
  })

  test('deducts land carrying either designation once when the action is ineligible on both', () => {
    const result = availableAreaOn('SCR2_26', { sssi: false, hf: false })

    // Loses hectares 7 to 10, keeps 1-6 (hectare 8 is barred once, not twice)
    expect(result.availableAreaHectares).toBe(6)
  })

  test('deducts nothing when the action is eligible on both', () => {
    const result = availableAreaOn('CLIG3_26', { sssi: true, hf: true })

    expect(result.availableAreaHectares).toBe(10)
  })

  // The defect this ticket fixes: an action absent from the mapping file has no
  // eligibility recorded, and absent reads as eligible everywhere.
  test('deducts nothing when the action has no recorded eligibility', () => {
    const result = availableAreaOn('CSAM3_26', {})

    expect(result.availableAreaHectares).toBe(10)
  })
})

describe('Available area and supplements within their base actions', () => {
  const GRASSLAND = '130'
  const WOODLAND = '332'
  const FARM_BUILDING = '371'
  const landCovers = (...classCodes) =>
    classCodes.map((code) => ({
      landCoverCode: code,
      landCoverClassCode: code
    }))

  // SD5263-8870
  const parcel = [
    { landCoverClassCode: GRASSLAND, areaSqm: 46109 },
    { landCoverClassCode: WOODLAND, areaSqm: 38755 },
    { landCoverClassCode: FARM_BUILDING, areaSqm: 43 }
  ]
  const actionLandCovers = {
    CLIG3_26: landCovers(GRASSLAND),
    AGF1_26: landCovers(GRASSLAND),
    CAGF1: landCovers(GRASSLAND),
    SPM5_26: landCovers(GRASSLAND, WOODLAND, FARM_BUILDING),
    GRH7_26: landCovers(GRASSLAND, WOODLAND, FARM_BUILDING)
  }
  const baseCodesBySupplement = new Map([
    ['SPM5_26', new Set(['AGF1_26'])],
    ['GRH7_26', new Set(['CLIG3_26'])]
  ])
  const compatible = new Set([
    'AGF1_26:CLIG3_26',
    'AGF1_26:SPM5_26',
    'CAGF1:CLIG3_26',
    'CLIG3_26:GRH7_26'
  ])
  const compatibilityCheckFn = (code1, code2) =>
    compatible.has([code1, code2].sort().join(':'))

  const ha = (actionCode, hectares) => ({
    actionCode,
    areaSqm: Math.round(hectares * HECTARE_SQM)
  })

  const availableHa = (target, existing, withBases = true) =>
    findMaximumAvailableArea(target, existing, compatibilityCheckFn, {
      landCoverCodesForAppliedForAction: actionLandCovers[target],
      landCoversForParcel: parcel,
      landCoversForExistingActions: Object.fromEntries(
        existing.map(({ actionCode }) => [
          actionCode,
          actionLandCovers[actionCode]
        ])
      ),
      landCoverToString: (code) => code,
      ...(withBases && { baseCodesBySupplement })
    }).availableAreaHectares

  test('keeps an existing supplement on its base action land, leaving none for an action it cannot share with', () => {
    const existing = [ha('AGF1_26', 4.6109), ha('SPM5_26', 4.6109)]

    // Without the base actions, SPM5_26 is put on the woodland and farm building
    expect(availableHa('CLIG3_26', existing, false)).toBe(3.8798)
    expect(availableHa('CLIG3_26', existing)).toBe(0)
  })

  test('leaves an action the land of the base action the existing supplement does not cover', () => {
    const existing = [ha('AGF1_26', 2), ha('SPM5_26', 2)]

    expect(availableHa('CLIG3_26', existing)).toBe(2.6109) // 4.6109 - 2 ha of SPM5_26
  })

  test('keeps the supplement worked out on its base action land', () => {
    // CAGF1 covers all of CLIG3_26's land, and GRH7_26 cannot share it
    const existing = [ha('CLIG3_26', 4.6109), ha('CAGF1', 4.6109)]

    expect(availableHa('GRH7_26', existing, false)).toBe(3.8798)
    expect(availableHa('GRH7_26', existing)).toBe(0)
  })

  test('lets an existing supplement sit on the land of the base action worked out', () => {
    // SPM5_26 needs AGF1_26's land, so AGF1_26 must have at least 2 ha
    const existing = [ha('SPM5_26', 2)]

    expect(availableHa('AGF1_26', existing)).toBe(4.6109)
  })

  test('leaves the supplement worked out as any other action when its base actions are not on the parcel', () => {
    expect(availableHa('GRH7_26', [ha('CAGF1', 4.6109)])).toBe(3.8798)
  })

  describe('an existing supplement without a base action on the parcel', () => {
    const calculate = (target, existing, actionCodesOnParcel) =>
      findMaximumAvailableArea(target, existing, compatibilityCheckFn, {
        landCoverCodesForAppliedForAction: actionLandCovers[target],
        landCoversForParcel: parcel,
        landCoversForExistingActions: actionLandCovers,
        landCoverToString: (code) => code,
        baseCodesBySupplement,
        actionCodesOnParcel
      })

    test.each([
      { name: 'on its own', existing: [ha('SPM5_26', 1)] },
      {
        name: 'next to an action that is not its base',
        existing: [ha('CAGF1', 1), ha('SPM5_26', 1)]
      },
      {
        name: 'next to another supplement that has its base',
        existing: [ha('CLIG3_26', 1), ha('GRH7_26', 1), ha('SPM5_26', 1)]
      }
    ])('does not fit, $name', ({ existing }) => {
      const codes = new Set(existing.map((a) => a.actionCode))

      expect(calculate('CLIG3_26', existing, codes)).toMatchObject({
        feasible: false,
        availableAreaSqm: 0
      })
    })

    test('fits when the action worked out is its base action', () => {
      const result = calculate(
        'AGF1_26',
        [ha('SPM5_26', 1)],
        new Set(['SPM5_26'])
      )

      expect(result).toMatchObject({
        feasible: true,
        availableAreaHectares: 4.6109
      })
    })

    test('fits when its base action is on the parcel but not measured by area', () => {
      const result = calculate(
        'CLIG3_26',
        [ha('SPM5_26', 1)],
        new Set(['SPM5_26', 'AGF1_26'])
      )

      expect(result.feasible).toBe(true)
    })
  })

  describe('a supplement with several base actions on the parcel', () => {
    // SUPPLEMENT can sit on either base action. TARGET can only use grassland
    // and cannot share it with SUPPLEMENT, so the grassland left for TARGET
    // shows which base action SUPPLEMENT was put on.
    const calculate = (
      target,
      existing,
      supplementLandCovers = landCovers(GRASSLAND, WOODLAND)
    ) =>
      findMaximumAvailableArea(
        target,
        existing,
        (code1, code2) =>
          ![code1, code2].includes('TARGET') ||
          ![code1, code2].includes('SUPPLEMENT'),
        {
          landCoverCodesForAppliedForAction: landCovers(GRASSLAND),
          landCoversForParcel: parcel,
          landCoversForExistingActions: {
            GRASS_BASE: landCovers(GRASSLAND),
            WOOD_BASE: landCovers(WOODLAND),
            SUPPLEMENT: supplementLandCovers
          },
          landCoverToString: (code) => code,
          baseCodesBySupplement: new Map([
            ['SUPPLEMENT', new Set(['GRASS_BASE', 'WOOD_BASE'])]
          ])
        }
      )
    const bases = (grassHa, woodHa) => [
      ha('GRASS_BASE', grassHa),
      ha('WOOD_BASE', woodHa)
    ]
    const supplementOn = (baseActionCode, hectares) => ({
      ...ha('SUPPLEMENT', hectares),
      baseActionCode
    })

    // The supplement fits on the woodland base action in each case, which
    // leaves all the grassland for TARGET
    test.each([
      { name: 'larger', grassHa: 3, woodHa: 2 },
      { name: 'smaller', grassHa: 2, woodHa: 3 },
      { name: 'the same size', grassHa: 2, woodHa: 2 }
    ])(
      'puts the supplement on the base action that leaves the most area for the target, when the other is $name',
      ({ grassHa, woodHa }) => {
        const existing = [...bases(grassHa, woodHa), ha('SUPPLEMENT', 2)]

        expect(calculate('TARGET', existing).availableAreaHectares).toBe(4.6109)
      }
    )

    test('only puts what does not fit on that base action on the other', () => {
      const existing = [...bases(3, 2), ha('SUPPLEMENT', 4)]

      // 2 ha on the woodland and 2 ha on the grassland: 4.6109 - 2
      expect(calculate('TARGET', existing).availableAreaHectares).toBe(2.6109)
    })

    test('puts the supplement on the base action it names, even when another leaves more area', () => {
      const existing = [...bases(3, 2), supplementOn('GRASS_BASE', 2)]

      expect(calculate('TARGET', existing).availableAreaHectares).toBe(2.6109) // 4.6109 - 2
    })

    test('only puts the area that names a base action on it, and the rest where it leaves the most area', () => {
      const existing = [
        ...bases(3, 2),
        supplementOn('GRASS_BASE', 1),
        ha('SUPPLEMENT', 1)
      ]

      // 1 ha on each: 4.6109 - 1
      expect(calculate('TARGET', existing).availableAreaHectares).toBe(3.6109)
    })

    test('uses another base action when the supplement is not eligible for the land of the one it names', () => {
      const existing = [...bases(3, 2), supplementOn('GRASS_BASE', 2)]
      const result = calculate('TARGET', existing, landCovers(WOODLAND))

      expect(result.feasible).toBe(true)
      expect(result.availableAreaHectares).toBe(4.6109)
    })

    test('puts the supplement on the action worked out when it names it', () => {
      const { context } = calculate('GRASS_BASE', [
        ha('WOOD_BASE', 3),
        supplementOn('GRASS_BASE', 2)
      ])

      expect(context.solution.x_SUPPLEMENT_0).toBe(20000)
    })

    test('puts the supplement on the smaller base action on SSSI and HEFER land when the target is not eligible there', () => {
      const incompatible = new Set(['BASE1:BASE2', 'SUPPLEMENT:TARGET'])
      const designated = [
        { landCoverClassCode: GRASSLAND, areaSqm: 3 * HECTARE_SQM }
      ]
      const designationEligibility = {
        BASE1: false,
        BASE2: true,
        SUPPLEMENT: true,
        TARGET: false
      }

      const { feasible, availableAreaHectares, context } =
        findMaximumAvailableArea(
          'TARGET',
          [ha('BASE1', 5), ha('BASE2', 3), ha('SUPPLEMENT', 3)],
          (code1, code2) => !incompatible.has([code1, code2].sort().join(':')),
          {
            landCoverCodesForAppliedForAction: landCovers(GRASSLAND),
            landCoversForParcel: [
              { landCoverClassCode: GRASSLAND, areaSqm: 8 * HECTARE_SQM }
            ],
            landCoversForExistingActions: {
              BASE1: landCovers(GRASSLAND),
              BASE2: landCovers(GRASSLAND),
              SUPPLEMENT: landCovers(GRASSLAND)
            },
            landCoverToString: (code) => code,
            sssiOverlap: designated,
            hfOverlap: designated,
            sssiAndHfOverlap: designated,
            sssiActionEligibility: designationEligibility,
            hfActionEligibility: designationEligibility,
            baseCodesBySupplement: new Map([
              ['SUPPLEMENT', new Set(['BASE1', 'BASE2'])]
            ])
          }
        )

      expect(feasible).toBe(true)
      // On BASE1, the largest, the supplement would leave 2 ha: 5 - 3
      expect(availableAreaHectares).toBe(5)
      const designatedIdx = context.designationZones.indexOf('sssi_and_hf')
      expect(context.solution[`x_SUPPLEMENT_${designatedIdx}`]).toBe(
        3 * HECTARE_SQM
      )
    })
  })
})
