import { supplementBaseActionSection } from './supplement-explanation.js'

const clig3 = (areaHa, areaLeftHa) => ({
  code: 'CLIG3_26',
  areaSqm: areaHa * 10000,
  areaLeftSqm: areaLeftHa * 10000
})

describe('supplementBaseActionSection', () => {
  test('names the base action and its area, and caps the supplement at it', () => {
    expect(supplementBaseActionSection('GRH7_26', clig3(5, 5), 70000)).toEqual({
      title: 'Base action',
      content: [
        'GRH7_26 is a supplement of CLIG3_26, which is selected on 5 ha of this land parcel.',
        'The available area for GRH7_26 cannot be more than the area of CLIG3_26 left to it.',
        'No supplement selected on CLIG3_26 uses any of it, leaving 5 ha.',
        'Available area for GRH7_26: 5 ha, the smaller of the 7 ha the land parcel leaves it and the 5 ha left of CLIG3_26.'
      ]
    })
  })

  test('says what the supplements already selected on the base action use', () => {
    expect(
      supplementBaseActionSection('GRH8_26', clig3(9, 3), 70000).content[2]
    ).toBe(
      'The supplements already selected on CLIG3_26, other than any GRH8_26 can stack with, use 6 ha of it, leaving 3 ha.'
    )
  })

  test('gives what the land parcel leaves when that is less', () => {
    expect(
      supplementBaseActionSection('GRH7_26', clig3(5, 5), 23456.7).content[3]
    ).toBe(
      'Available area for GRH7_26: 2.3457 ha, the smaller of the 2.3457 ha the land parcel leaves it and the 5 ha left of CLIG3_26.'
    )
  })
})
