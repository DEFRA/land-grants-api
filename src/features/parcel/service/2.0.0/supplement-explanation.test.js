import { supplementBaseActionSection } from './supplement-explanation.js'

const clig3 = { code: 'CLIG3_26', areaSqm: 50000 }

describe('supplementBaseActionSection', () => {
  test('says the supplement is held to what is left of its base action, and gives its available area', () => {
    expect(
      supplementBaseActionSection('GRH7_26', clig3, [], [], 50000)
    ).toEqual({
      title:
        'Available area for supplement GRH7_26 within base action CLIG3_26',
      content: [
        'The available area for GRH7_26 is 5 ha.',
        'GRH7_26 is a supplement of CLIG3_26, which is selected on 5 ha.',
        'The available area for GRH7_26 cannot be more than the applied area of CLIG3_26.'
      ]
    })
  })

  test('names the supplements selected on the base action it can stack with', () => {
    expect(
      supplementBaseActionSection(
        'SPM3_26',
        clig3,
        ['GRH7_26', 'GRH8_26'],
        [],
        50000
      ).content[3]
    ).toBe(
      'SPM3_26 can overlap with GRH7_26, GRH8_26, also applied on CLIG3_26.'
    )
  })

  test('names the supplements selected on the base action it cannot stack with', () => {
    expect(
      supplementBaseActionSection('GRH8_26', clig3, [], ['GRH7_26'], 30000)
        .content[3]
    ).toBe(
      'GRH8_26 cannot overlap with GRH7_26, also applied on CLIG3_26, so the area it uses is not available to GRH8_26.'
    )
  })

  test('says "they use" when it cannot stack with several', () => {
    expect(
      supplementBaseActionSection(
        'GRH8_26',
        clig3,
        [],
        ['GRH7_26', 'GRH10_26'],
        30000
      ).content[3]
    ).toBe(
      'GRH8_26 cannot overlap with GRH7_26, GRH10_26, also applied on CLIG3_26, so the area they use is not available to GRH8_26.'
    )
  })

  test('starts with its available area, then names the supplements it cannot stack with, then those it can', () => {
    expect(
      supplementBaseActionSection(
        'GRH8_26',
        clig3,
        ['SPM3_26'],
        ['GRH7_26'],
        23456.7
      ).content
    ).toEqual([
      'The available area for GRH8_26 is 2.3457 ha.',
      'GRH8_26 is a supplement of CLIG3_26, which is selected on 5 ha.',
      'The available area for GRH8_26 cannot be more than the applied area of CLIG3_26.',
      'GRH8_26 cannot overlap with GRH7_26, also applied on CLIG3_26, so the area it uses is not available to GRH8_26.',
      'GRH8_26 can overlap with SPM3_26, also applied on CLIG3_26.'
    ])
  })
})
