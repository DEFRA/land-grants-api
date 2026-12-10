import { supplementFillsBaseActionArea } from './supplement-fills-base-action-area.js'

const rule = {
  name: 'supplement-fills-base-action-area',
  description:
    'Has the supplement been applied to the exact same area as its base action?'
}

// GRH10 available area in sqm; needs to match CLIG3 applied for area to pass this rule
const aa = 10000

const applicationActions = [
  {
    code: 'CLIG3',
    quantity: aa
  },
  {
    code: 'GRH10',
    quantity: aa
  },
  {
    code: 'FOO1',
    quantity: 9001
  }
]

function execute(
  code,
  supplementBaseActions,
  availableArea = aa,
  allActions = applicationActions
) {
  return supplementFillsBaseActionArea.execute(
    {
      actionCodeAppliedFor: code,
      allActions,
      landParcel: { availableArea },
      supplementBaseActions
    },
    rule
  )
}

describe('supplementFillsBaseActionArea', () => {
  test('succeeds on a supplement with available area the same as applied base action area', () => {
    const expected = {
      name: rule.name,
      description: rule.description,
      passed: true,
      reason:
        'GRH10 was applied to the exact same area as its base action, CLIG3',
      explanations: [
        {
          title: 'Base action area matched',
          lines: ['GRH10 and its base, CLIG3, have the same area']
        }
      ]
    }
    const actual = execute('GRH10', {
      baseCodes: ['CLIG3'],
      baseActionCode: 'CLIG3',
      baseAction: { actionCode: 'CLIG3', areqSqm: aa }
    })

    expect(actual).toEqual(expected)
  })

  test('fails a supplement with available area different to applied base action area', () => {
    const expected = {
      name: rule.name,
      description: rule.description,
      passed: false,
      reason:
        'GRH10 must be applied to the exact same area as its base action, CLIG3',
      explanations: [
        {
          title: 'Base action area mismatch',
          lines: [
            'GRH10 had 0.5 ha available but must fill the entire CLIG3 area (1 ha)'
          ]
        }
      ]
    }
    const actual = execute(
      'GRH10',
      {
        baseCodes: ['CLIG3'],
        baseActionCode: 'CLIG3',
        baseAction: { actionCode: 'CLIG3', areqSqm: aa }
      },
      5000
    )

    expect(actual).toEqual(expected)
  })

  test('fails a supplement with no base action', () => {
    expect(
      execute('SPM3', {
        baseCodes: ['CLIG3', 'AGF1'],
        baseAction: null
      })
    ).toEqual({
      name: rule.name,
      passed: false,
      description: rule.description,
      reason: 'SPM3 must be applied to a base action',
      explanations: [
        {
          title: 'Base action',
          lines: [
            'SPM3 is a supplemental action but has not been applied to a base. ' +
              'Valid base actions for this supplement are CLIG3 or AGF1'
          ]
        }
      ]
    })
  })

  test('fails a supplement applied to an action that is not one of its base actions', () => {
    expect(
      execute('GRH10', {
        baseCodes: ['CLIG3'],
        baseActionCode: 'CAGF1',
        baseAction: null
      })
    ).toEqual(
      expect.objectContaining({
        passed: false,
        reason:
          'GRH10 cannot be applied to CAGF1, as it is not one of its base actions',
        explanations: [
          {
            title: 'Base action',
            lines: ['GRH10 is a supplement of CLIG3, not of CAGF1.']
          }
        ]
      })
    )
  })

  test('fails a supplement whose base action is not applied for on the parcel', () => {
    expect(
      execute('GRH10', {
        baseCodes: ['CLIG3'],
        baseActionCode: 'CLIG3',
        baseAction: null
      })
    ).toEqual(
      expect.objectContaining({
        passed: false,
        reason: 'GRH10 requires the base action CLIG3 on the same land parcel',
        explanations: [
          {
            title: 'Base action',
            lines: [
              'GRH10 is applied to CLIG3, which is not applied for on this land parcel in this application.'
            ]
          }
        ]
      })
    )
  })

  test('fails an action with no base action in the compatibility matrix', () => {
    expect(
      execute('CLIG3', {
        baseCodes: [],
        baseActionCode: 'AGF1',
        baseAction: null
      })
    ).toEqual(
      expect.objectContaining({
        passed: false,
        reason: 'CLIG3 is not a supplement of any action'
      })
    )
  })

  test('errors if base action applied for area is not available in allActions', () => {
    const result = () =>
      execute(
        'GRH10',
        {
          baseCodes: ['CLIG3'],
          baseActionCode: 'CLIG3',
          baseAction: { actionCode: 'CLIG3', areqSqm: aa }
        },
        10000,
        [
          {
            code: 'GRH10',
            quantity: aa
          },
          {
            code: 'FOO1',
            quantity: 9001
          }
        ]
      )

    expect(result).toThrow()
  })
})
