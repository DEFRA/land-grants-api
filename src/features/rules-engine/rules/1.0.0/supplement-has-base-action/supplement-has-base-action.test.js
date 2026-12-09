import { supplementHasBaseAction } from './supplement-has-base-action.js'

const rule = {
  name: 'supplement-has-base-action',
  description: 'Has the supplement been applied for alongside its base action?'
}

const execute = (code, supplementBaseActions) =>
  supplementHasBaseAction.execute(
    { actionCodeAppliedFor: code, supplementBaseActions },
    rule
  )

describe('supplementHasBaseAction', () => {
  test('passes a supplement applied for alongside the base action it is applied to', () => {
    expect(
      execute('GRH7_26', {
        baseCodes: ['CLIG3_26'],
        baseActionCode: 'CLIG3_26',
        baseAction: { actionCode: 'CLIG3_26', areaSqm: 50000 }
      })
    ).toEqual({
      name: 'supplement-has-base-action',
      passed: true,
      description:
        'Has the supplement been applied for alongside its base action?',
      reason: 'GRH7_26 is applied for alongside its base action, CLIG3_26',
      explanations: [
        {
          title: 'Base action',
          lines: [
            'GRH7_26 is a supplement of CLIG3_26, applied for on this land parcel.'
          ]
        }
      ]
    })
  })

  test('names only the base action it is applied to, of the several it could have', () => {
    expect(
      execute('SPM3_26', {
        baseCodes: ['CLIG3_26', 'AGF1_26'],
        baseActionCode: 'AGF1_26',
        baseAction: { actionCode: 'AGF1_26', areaSqm: 30000 }
      }).reason
    ).toBe('SPM3_26 is applied for alongside its base action, AGF1_26')
  })

  test('fails a supplement that does not say which base action it is applied to', () => {
    expect(
      execute('SPM3_26', {
        baseCodes: ['CLIG3_26', 'AGF1_26'],
        baseAction: null
      })
    ).toEqual({
      name: 'supplement-has-base-action',
      passed: false,
      description:
        'Has the supplement been applied for alongside its base action?',
      reason: 'SPM3_26 must be applied to a base action',
      explanations: [
        {
          title: 'Base action',
          lines: [
            'SPM3_26 is a supplemental action but has not been applied to a base. ' +
              'Valid base actions for this supplement are CLIG3_26 or AGF1_26'
          ]
        }
      ]
    })
  })

  test('fails a supplement applied to an action that is not one of its base actions', () => {
    expect(
      execute('GRH7_26', {
        baseCodes: ['CLIG3_26'],
        baseActionCode: 'CAGF1',
        baseAction: null
      })
    ).toEqual(
      expect.objectContaining({
        passed: false,
        reason:
          'GRH7_26 cannot be applied to CAGF1, as it is not one of its base actions',
        explanations: [
          {
            title: 'Base action',
            lines: ['GRH7_26 is a supplement of CLIG3_26, not of CAGF1.']
          }
        ]
      })
    )
  })

  test('fails a supplement whose base action is not applied for on the parcel', () => {
    expect(
      execute('GRH7_26', {
        baseCodes: ['CLIG3_26'],
        baseActionCode: 'CLIG3_26',
        baseAction: null
      })
    ).toEqual(
      expect.objectContaining({
        passed: false,
        reason:
          'GRH7_26 requires the base action CLIG3_26 on the same land parcel',
        explanations: [
          {
            title: 'Base action',
            lines: [
              'GRH7_26 is applied to CLIG3_26, which is not applied for on this land parcel in this application.'
            ]
          }
        ]
      })
    )
  })

  test('fails an action with no base action in the compatibility matrix', () => {
    expect(
      execute('CLIG3_26', {
        baseCodes: [],
        baseActionCode: 'AGF1_26',
        baseAction: null
      })
    ).toEqual(
      expect.objectContaining({
        passed: false,
        reason: 'CLIG3_26 is not a supplement of any action'
      })
    )
  })
})
