import { supplementBaseActionSection } from './supplement-explanation.js'

const clig3 = (areaHa, areaLeftHa) => ({
  code: 'CLIG3_26',
  areaSqm: areaHa * 10000,
  areaLeftSqm: areaLeftHa * 10000
})

describe('supplementBaseActionSection', () => {
  test('gives the available area, then the base action it is held to', () => {
    expect(supplementBaseActionSection('GRH7_26', clig3(5, 5), 70000)).toEqual({
      title:
        'Available area for supplement GRH7_26 within base action CLIG3_26',
      content: [
        'The available area for GRH7_26 is 5 ha.',
        'GRH7_26 is a supplement of CLIG3_26, which is applied to 5 ha.',
        'The available area for GRH7_26 cannot be more than the applied area of CLIG3_26.'
      ]
    })
  })

  test('gives what the supplements selected on the base action leave it', () => {
    expect(
      supplementBaseActionSection('GRH8_26', clig3(9, 3), 70000).content[0]
    ).toBe('The available area for GRH8_26 is 3 ha.')
  })

  test('gives what the land parcel leaves it when that is less', () => {
    expect(
      supplementBaseActionSection('GRH7_26', clig3(5, 5), 23456.7).content[0]
    ).toBe('The available area for GRH7_26 is 2.3457 ha.')
  })
})
