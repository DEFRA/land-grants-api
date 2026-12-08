import { applicationValidationRunToCaseManagement } from './application-validation.transformer.js'

const sbi = 800000001
const crn = '9000000001'

describe('applicationValidationRunToCaseManagement', () => {
  test('should return null when input is null', () => {
    expect(applicationValidationRunToCaseManagement(null)).toBeNull()
  })

  test('should return null when input is undefined', () => {
    expect(applicationValidationRunToCaseManagement(undefined)).toBeNull()
  })

  test('should handle empty parcelLevelResults', () => {
    const input = {
      sbi,
      date: '2025-09-30T08:29:21.263Z',
      hasPassed: true,
      parcelLevelResults: [],
      applicationLevelResults: {}
    }

    const result = applicationValidationRunToCaseManagement(input)

    expect(result).toEqual([
      {
        component: 'heading',
        text: 'Land parcel rules checks',
        level: 2,
        id: 'title'
      }
    ])
  })

  test('should handle multiple parcels', () => {
    const input = {
      sbi,
      date: '2025-09-30T08:29:21.263Z',
      hasPassed: true,
      parcelLevelResults: [
        {
          sheetId: 'SD6743',
          parcelId: '8083',
          actions: [
            {
              code: 'ACTION1',
              hasPassed: true,
              rules: []
            }
          ]
        },
        {
          sheetId: 'SD6744',
          parcelId: '8084',
          actions: [
            {
              code: 'ACTION2',
              hasPassed: true,
              rules: []
            }
          ]
        }
      ],
      applicationLevelResults: {}
    }

    const result = applicationValidationRunToCaseManagement(input)

    expect(result).toHaveLength(5)
    expect(result[0]).toEqual({
      component: 'heading',
      text: 'Land parcel rules checks',
      level: 2,
      id: 'title'
    })
    expect(result[1]).toEqual({
      component: 'heading',
      text: 'Parcel ID: SD6743 8083 checks',
      level: 3,
      id: undefined
    })
    expect(result[2].summaryItems[0].text).toBe('ACTION1')
    expect(result[3]).toEqual({
      component: 'heading',
      text: 'Parcel ID: SD6744 8084 checks',
      level: 3,
      id: undefined
    })
    expect(result[4].summaryItems[0].text).toBe('ACTION2')
  })

  test('should tell the same supplement on two base actions apart', () => {
    const result = applicationValidationRunToCaseManagement({
      sbi,
      date: '2025-09-30T08:29:21.263Z',
      hasPassed: true,
      parcelLevelResults: [
        {
          sheetId: 'SD6743',
          parcelId: '8083',
          actions: [
            {
              code: 'SPM3_26',
              baseActionCode: 'CLIG3_26',
              hasPassed: true,
              rules: []
            },
            {
              code: 'SPM3_26',
              baseActionCode: 'AGF1_26',
              hasPassed: true,
              rules: []
            }
          ]
        }
      ],
      applicationLevelResults: {}
    })

    expect(result[2].summaryItems[0].text).toBe(
      'SPM3_26 on base action CLIG3_26'
    )
    expect(result[3].summaryItems[0].text).toBe(
      'SPM3_26 on base action AGF1_26'
    )
  })

  test('should handle parcel with no actions', () => {
    const input = {
      sbi,
      date: '2025-09-30T08:29:21.263Z',
      hasPassed: true,
      parcelLevelResults: [
        {
          sheetId: 'SD6743',
          parcelId: '8083',
          actions: []
        }
      ],
      applicationLevelResults: {}
    }

    const result = applicationValidationRunToCaseManagement(input)

    expect(result).toHaveLength(2)
    expect(result[0]).toEqual({
      component: 'heading',
      text: 'Land parcel rules checks',
      level: 2,
      id: 'title'
    })
    expect(result[1]).toEqual({
      component: 'heading',
      text: 'Parcel ID: SD6743 8083 checks',
      level: 3,
      id: undefined
    })
  })

  test('should handle failed validation scenario', () => {
    const input = {
      sbi,
      date: '2025-09-30T08:29:21.263Z',
      hasPassed: false,
      parcelLevelResults: [
        {
          sheetId: 'SD6743',
          parcelId: '8083',
          actions: [
            {
              code: 'FAILED_ACTION',
              hasPassed: false,
              rules: [
                {
                  name: 'failed-rule',
                  description: 'This rule failed',
                  passed: false,
                  explanations: [
                    {
                      title: 'Failure',
                      lines: ['Rule failed']
                    }
                  ]
                }
              ]
            }
          ]
        }
      ],
      applicationLevelResults: {}
    }

    const result = applicationValidationRunToCaseManagement(input)

    expect(result).toHaveLength(3)
    const failedAction = result[2]
    expect(failedAction.summaryItems[1]).toEqual({
      classes: 'govuk-!-margin-left-8',
      component: 'status',
      text: 'Failed',
      colour: 'red'
    })
  })

  test('should create heading components with correct structure', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'SD6743',
          parcelId: '8083',
          actions: []
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)

    expect(result[0]).toEqual({
      component: 'heading',
      text: 'Land parcel rules checks',
      level: 2,
      id: 'title'
    })
    expect(result[1]).toEqual({
      component: 'heading',
      text: 'Parcel ID: SD6743 8083 checks',
      level: 3,
      id: undefined
    })
  })

  test('should create status components for passed and failed actions', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'PASS1',
              hasPassed: true,
              rules: []
            },
            {
              code: 'FAIL1',
              hasPassed: false,
              rules: []
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)

    expect(result[2].summaryItems[1]).toEqual({
      classes: 'govuk-!-margin-left-8',
      component: 'status',
      text: 'Passed',
      colour: 'green'
    })
    expect(result[3].summaryItems[1]).toEqual({
      classes: 'govuk-!-margin-left-8',
      component: 'status',
      text: 'Failed',
      colour: 'red'
    })
  })

  test('should create available area details with explanation sections', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'SAM1',
              hasPassed: true,
              availableArea: {
                areaInHa: 10.5,
                explanations: [
                  {
                    title: 'Section 1',
                    content: ['Line 1', 'Line 2']
                  },
                  {
                    title: 'Section 2',
                    content: ['Line 3']
                  }
                ]
              },
              rules: []
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const actionDetails = result[2]
    const availableAreaDetails = actionDetails.items[0]

    expect(availableAreaDetails.component).toBe('details')
    expect(availableAreaDetails.summaryItems[0].text).toBe(
      'Available area calculation explanation'
    )
    expect(availableAreaDetails.items).toEqual([
      { component: 'paragraph', text: 'Section 1' },
      { component: 'paragraph', text: 'Line 1' },
      { component: 'paragraph', text: 'Line 2' },
      { component: 'paragraph', text: 'Section 2' },
      { component: 'paragraph', text: 'Line 3' }
    ])
  })

  test('should create available length details with explanation sections for a linear action', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'BND1',
              hasPassed: true,
              availableArea: null,
              availableLength: {
                lengthMeters: 700,
                explanations: [
                  {
                    title: 'Section 1',
                    content: ['Line 1', 'Line 2']
                  },
                  {
                    title: 'Section 2',
                    content: ['Line 3']
                  }
                ]
              },
              rules: []
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const actionDetails = result[2]
    const availableLengthDetails = actionDetails.items[0]

    expect(availableLengthDetails).toEqual({
      component: 'details',
      summaryItems: [
        {
          text: 'Available length calculation explanation',
          classes: 'govuk-details__summary-text'
        }
      ],
      items: [
        { component: 'paragraph', text: 'Section 1' },
        { component: 'paragraph', text: 'Line 1' },
        { component: 'paragraph', text: 'Line 2' },
        { component: 'paragraph', text: 'Section 2' },
        { component: 'paragraph', text: 'Line 3' }
      ]
    })
  })

  test('should filter out null paragraph items from empty content strings', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'SAM1',
              hasPassed: true,
              availableArea: {
                areaInHa: 10.0,
                explanations: [
                  {
                    title: 'Section',
                    content: ['', 'Valid content', '']
                  }
                ]
              },
              rules: []
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const availableAreaDetails = result[2].items[0]

    expect(availableAreaDetails.items).toEqual([
      { component: 'paragraph', text: 'Section' },
      { component: 'paragraph', text: 'Valid content' }
    ])
  })

  test('should handle available area with empty explanations array', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'SAM1',
              hasPassed: true,
              availableArea: {
                areaInHa: 10.0,
                explanations: []
              },
              rules: []
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const actionDetails = result[2]
    const availableAreaDetails = actionDetails.items[0]

    expect(availableAreaDetails.component).toBe('details')
    expect(availableAreaDetails.items).toEqual([])
  })

  test('should handle available area with empty content arrays', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'SAM1',
              hasPassed: true,
              availableArea: {
                areaInHa: 10.0,
                explanations: [
                  {
                    title: 'Empty Section',
                    content: []
                  }
                ]
              },
              rules: []
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const availableAreaDetails = result[2].items[0]

    expect(availableAreaDetails.items).toEqual([
      { component: 'paragraph', text: 'Empty Section' }
    ])
  })

  test('should create rule details with status and explanations', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'SAM1',
              hasPassed: true,
              rules: [
                {
                  name: 'parcel-has-intersection-with-data-layer-moorland',
                  description: 'Is this parcel on the moorland?',
                  passed: true,
                  explanations: [
                    {
                      title: 'moorland check',
                      lines: [
                        'This parcel has a 99.99% intersection with the moorland layer.'
                      ]
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const ruleDetails = result[2].items[0]

    expect(ruleDetails.component).toBe('details')
    expect(ruleDetails.summaryItems[0].text).toBe(
      'Is this parcel on the moorland?'
    )
    expect(ruleDetails.summaryItems[1]).toEqual({
      classes: 'govuk-!-margin-left-8',
      component: 'status',
      text: 'Passed',
      colour: 'green'
    })
    expect(ruleDetails.items).toEqual([
      {
        component: 'paragraph',
        text: 'This parcel has a 99.99% intersection with the moorland layer.'
      }
    ])
  })

  test('should create rule details with failed status', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'TEST1',
              hasPassed: false,
              rules: [
                {
                  name: 'failed-rule',
                  description: 'This rule failed',
                  passed: false,
                  explanations: [
                    {
                      title: 'Failure reason',
                      lines: ['Insufficient area']
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const ruleDetails = result[2].items[0]

    expect(ruleDetails.summaryItems[1]).toEqual({
      classes: 'govuk-!-margin-left-8',
      component: 'status',
      text: 'Failed',
      colour: 'red'
    })
  })

  test('should handle rule with empty explanations array', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'TEST1',
              hasPassed: true,
              rules: [
                {
                  name: 'test-rule',
                  description: 'Test rule',
                  passed: true,
                  explanations: []
                }
              ]
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const ruleDetails = result[2].items[0]

    expect(ruleDetails.items).toHaveLength(0)
  })

  test('should handle rule with empty lines array', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'TEST1',
              hasPassed: false,
              rules: [
                {
                  name: 'test-rule',
                  description: 'Test rule',
                  passed: false,
                  explanations: [
                    {
                      title: 'Empty explanation',
                      lines: []
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const ruleDetails = result[2].items[0]

    expect(ruleDetails.items).toHaveLength(0)
  })

  test('should handle rule with multiple explanations and multiple lines', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'TEST1',
              hasPassed: true,
              rules: [
                {
                  name: 'test-rule',
                  description: 'Test rule description',
                  passed: true,
                  explanations: [
                    {
                      title: 'First explanation',
                      lines: ['Line 1', 'Line 2']
                    },
                    {
                      title: 'Second explanation',
                      lines: ['Line 3', 'Line 4', 'Line 5']
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const ruleDetails = result[2].items[0]

    expect(ruleDetails.items).toEqual([
      { component: 'paragraph', text: 'Line 1' },
      { component: 'paragraph', text: 'Line 2' },
      { component: 'paragraph', text: 'Line 3' },
      { component: 'paragraph', text: 'Line 4' },
      { component: 'paragraph', text: 'Line 5' }
    ])
  })

  test('should filter out empty lines in rule explanations', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'TEST1',
              hasPassed: false,
              rules: [
                {
                  name: 'test-rule',
                  description: 'Test rule',
                  passed: false,
                  explanations: [
                    {
                      title: 'Explanation',
                      lines: ['Valid line', '', 'Another valid line']
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const ruleDetails = result[2].items[0]

    expect(ruleDetails.items).toEqual([
      { component: 'paragraph', text: 'Valid line' },
      { component: 'paragraph', text: 'Another valid line' }
    ])
  })

  test('should create action details with available area and rules', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'SAM1',
              hasPassed: true,
              availableArea: {
                areaInHa: 10.5,
                explanations: [
                  {
                    title: 'Total valid land cover',
                    content: ['Applied for: 10.50 ha', 'Available: 10.50 ha']
                  }
                ]
              },
              rules: [
                {
                  name: 'parcel-has-intersection-with-data-layer-moorland',
                  description: 'Is this parcel on the moorland?',
                  passed: true,
                  explanations: [
                    {
                      title: 'moorland check',
                      lines: [
                        'This parcel has a 99.99% intersection with the moorland layer.'
                      ]
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const actionDetails = result[2]

    expect(actionDetails.component).toBe('details')
    expect(actionDetails.summaryItems[0].text).toBe('SAM1')
    expect(actionDetails.summaryItems[1]).toEqual({
      classes: 'govuk-!-margin-left-8',
      component: 'status',
      text: 'Passed',
      colour: 'green'
    })
    expect(actionDetails.items).toHaveLength(2)
  })

  test('should handle action with empty rules array', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'SAM4',
              hasPassed: true,
              rules: []
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const actionDetails = result[2]

    expect(actionDetails.items).toEqual([])
  })

  test('should handle action without availableArea', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'TEST1',
              hasPassed: true,
              rules: [
                {
                  name: 'test-rule',
                  description: 'Test rule',
                  passed: true,
                  explanations: [
                    {
                      title: 'Test',
                      lines: ['Test line']
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const actionDetails = result[2]

    expect(actionDetails.items).toHaveLength(1)
    expect(actionDetails.items[0].summaryItems[0].text).toBe('Test rule')
  })

  test('should handle action with multiple rules', () => {
    const input = {
      parcelLevelResults: [
        {
          sheetId: 'S1',
          parcelId: 'P1',
          actions: [
            {
              code: 'MULTI1',
              hasPassed: true,
              rules: [
                {
                  name: 'rule-1',
                  description: 'First rule',
                  passed: true,
                  explanations: [
                    {
                      title: 'Rule 1',
                      lines: ['Rule 1 passed']
                    }
                  ]
                },
                {
                  name: 'rule-2',
                  description: 'Second rule',
                  passed: true,
                  explanations: [
                    {
                      title: 'Rule 2',
                      lines: ['Rule 2 passed']
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }

    const result = applicationValidationRunToCaseManagement(input)
    const actionDetails = result[2]

    expect(actionDetails.items).toHaveLength(2)
    expect(actionDetails.items[0].summaryItems[0].text).toBe('First rule')
    expect(actionDetails.items[1].summaryItems[0].text).toBe('Second rule')
  })

  test('should return response when input is valid', () => {
    const input = {
      sbi,
      date: '2025-09-30T08:29:21.263Z',
      hasPassed: false,
      requester: 'grants-ui',
      application: {
        parcels: [
          {
            actions: [
              {
                code: 'CMOR1',
                quantity: 4.53411071
              },
              {
                code: 'UPL1',
                quantity: 4.53411078
              }
            ],
            sheetId: 'SD6743',
            parcelId: '8083'
          }
        ],
        agreementLevelActions: []
      },
      applicantCrn: crn,
      applicationId: 'app-validation-test1',
      parcelLevelResults: [
        {
          actions: [
            {
              code: 'CMOR1',
              rules: [
                {
                  name: 'parcel-has-intersection-with-data-layer-moorland',
                  description: 'Is this parcel on the moorland?',
                  passed: true,
                  reason: 'This parcel is majority on the moorland',
                  explanations: [
                    {
                      lines: [
                        'This parcel has a 99.99999599399895% intersection with the moorland layer. The target is 51%.'
                      ],
                      title: 'moorland check'
                    }
                  ]
                },
                {
                  name: 'applied-for-total-available-area',
                  description: 'Has the total available area been applied for?',
                  passed: true,
                  reason:
                    'There is not sufficient available area (4.53411078 ha) for the applied figure (4.53411071 ha)',
                  explanations: [
                    {
                      lines: [
                        'There is sufficient available area (4.5341 ha) for the applied figure (4.5341 ha)'
                      ],
                      title: 'Total valid land cover'
                    }
                  ]
                }
              ],
              hasPassed: true,
              availableArea: {
                areaInHa: 4.53411078,
                explanations: [
                  {
                    title: 'Application Information',
                    content: ['Action code - CMOR1', 'Parcel Id - SD6743 8083']
                  },
                  {
                    title: 'Land Covers For Parcel',
                    content: ['Permanent grassland (130) - 4.53411078 ha']
                  },
                  {
                    title: 'Existing actions',
                    content: []
                  },
                  {
                    title: 'Valid land covers for action: CMOR1',
                    content: [
                      'Permanent grassland (130) - Permanent grassland (131)',
                      'Water/irrigation features (240) - Drain/ditch/dyke (241)',
                      'Water/irrigation features (240) - Pond (243)',
                      'Rock (250) - Scree (251)',
                      'Rock (250) - Boulders (252)',
                      'Rock (250) - Rocky outcrop (253)',
                      'Heaps (270) - Heaps (271)',
                      'Notional features (280) - Notional - rock (281)',
                      'Notional features (280) - Notional - bracken (282)',
                      'Notional features (280) - Notional - scrub (283)',
                      'Notional features (280) - Notional - water (285)',
                      'Notional features (280) - Notional - natural (286)',
                      'Notional features (280) - Notional - manmade (287)',
                      'Notional features (280) - Notional - mixed (288)',
                      'Non-agricultural area (300) - Non-agricultural area (300)',
                      'Woodland (330) - Scrub - ungrazeable (347)',
                      'Inland water (580) - Rivers and Streams Type 2 (582)',
                      'Inland water (580) - Rivers and Streams Type 3 (583)',
                      'Inland wetland (590) - Shingle (591)',
                      'Inland wetland (590) - Fen marsh & swamp (592)',
                      'Inland wetland (590) - Bog (593)',
                      'Coastal features (620) - Cliffs (621)',
                      'Natural transport - tracks and gallops (640) - Gallop (641)',
                      'Natural transport - tracks and gallops (640) - Track - natural surface (643)',
                      'Heath land and bracken (650) - Heath land and bracken - ungrazeable (651)'
                    ]
                  },
                  {
                    title: 'Total valid land covers',
                    content: [
                      'Permanent grassland (130) - 4.53411078 ha',
                      '= 4.53411078 ha'
                    ]
                  },
                  {
                    title: 'Common land covers',
                    content: ['', 'Actions included for stacking:', '', 'None']
                  },
                  {
                    title:
                      'Find area of existing action that must be on the same land cover as CMOR1',
                    content: []
                  },
                  {
                    title: 'Stacks',
                    content: ['No existing actions so no stacks are needed']
                  },
                  {
                    title: 'Result',
                    content: [
                      'Total valid land cover: 4.53411078 ha',
                      '= 4.53411078 ha available for CMOR1'
                    ]
                  }
                ]
              },
              actionConfigVersion: ''
            },
            {
              code: 'UPL1',
              rules: [
                {
                  name: 'parcel-has-intersection-with-data-layer-moorland',
                  description: 'Is this parcel on the moorland?',
                  passed: true,
                  reason: 'This parcel is majority on the moorland',
                  explanations: [
                    {
                      lines: [
                        'This parcel has a 99.99999599399895% intersection with the moorland layer. The target is 51%.'
                      ],
                      title: 'moorland check'
                    }
                  ]
                },
                {
                  name: 'applied-for-total-available-area',
                  description: 'Has the total available area been applied for?',
                  passed: true,
                  reason:
                    'There is sufficient available area (4.53411078 ha) for the applied figure (4.53411078 ha)',
                  explanations: [
                    {
                      lines: [
                        'There is sufficient available area (4.5341 ha) for the applied figure (4.5341 ha)'
                      ],
                      title: 'Total valid land cover'
                    }
                  ]
                }
              ],
              hasPassed: true,
              availableArea: {
                areaInHa: 4.53411078,
                explanations: [
                  {
                    title: 'Application Information',
                    content: ['Action code - UPL1', 'Parcel Id - SD6743 8083']
                  },
                  {
                    title: 'Land Covers For Parcel',
                    content: ['Permanent grassland (130) - 4.53411078 ha']
                  },
                  {
                    title: 'Existing actions',
                    content: []
                  },
                  {
                    title: 'Valid land covers for action: UPL1',
                    content: [
                      'Permanent grassland (130) - Permanent grassland (131)',
                      'Water/irrigation features (240) - Drain/ditch/dyke (241)',
                      'Water/irrigation features (240) - Pond (243)',
                      'Rock (250) - Scree (251)',
                      'Rock (250) - Boulders (252)',
                      'Rock (250) - Rocky outcrop (253)',
                      'Heaps (270) - Heaps (271)',
                      'Notional features (280) - Notional - rock (281)',
                      'Notional features (280) - Notional - bracken (282)',
                      'Notional features (280) - Notional - scrub (283)',
                      'Notional features (280) - Notional - water (285)',
                      'Notional features (280) - Notional - natural (286)',
                      'Notional features (280) - Notional - manmade (287)',
                      'Notional features (280) - Notional - mixed (288)',
                      'Non-agricultural area (300) - Non-agricultural area (300)',
                      'Woodland (330) - Scrub - ungrazeable (347)',
                      'Inland water (580) - Rivers and Streams Type 2 (582)',
                      'Inland water (580) - Rivers and Streams Type 3 (583)',
                      'Inland wetland (590) - Shingle (591)',
                      'Inland wetland (590) - Fen marsh & swamp (592)',
                      'Inland wetland (590) - Bog (593)',
                      'Coastal features (620) - Cliffs (621)',
                      'Natural transport - tracks and gallops (640) - Gallop (641)',
                      'Natural transport - tracks and gallops (640) - Track - natural surface (643)',
                      'Heath land and bracken (650) - Heath land and bracken - ungrazeable (651)'
                    ]
                  },
                  {
                    title: 'Total valid land covers',
                    content: [
                      'Permanent grassland (130) - 4.53411078 ha',
                      '= 4.53411078 ha'
                    ]
                  },
                  {
                    title: 'Common land covers',
                    content: ['', 'Actions included for stacking:', '', 'None']
                  },
                  {
                    title:
                      'Find area of existing action that must be on the same land cover as UPL1',
                    content: []
                  },
                  {
                    title: 'Stacks',
                    content: ['No existing actions so no stacks are needed']
                  },
                  {
                    title: 'Result',
                    content: [
                      'Total valid land cover: 4.53411078 ha',
                      '= 4.53411078 ha available for UPL1'
                    ]
                  }
                ]
              },
              actionConfigVersion: ''
            }
          ],
          sheetId: 'SD6743',
          parcelId: '8083'
        }
      ],
      landGrantsApiVersion: 'unknown',
      applicationLevelResults: {}
    }

    const result = applicationValidationRunToCaseManagement(input)

    expect(result).toEqual([
      {
        component: 'heading',
        text: 'Land parcel rules checks',
        level: 2,
        id: 'title'
      },
      {
        component: 'heading',
        text: 'Parcel ID: SD6743 8083 checks',
        level: 3
      },
      {
        component: 'details',
        summaryItems: [
          {
            text: 'CMOR1',
            classes: 'govuk-details__summary-text'
          },
          {
            classes: 'govuk-!-margin-left-8',
            component: 'status',
            text: 'Passed',
            colour: 'green'
          }
        ],
        items: [
          {
            component: 'details',
            summaryItems: [
              {
                text: 'Available area calculation explanation',
                classes: 'govuk-details__summary-text'
              }
            ],
            items: [
              {
                component: 'paragraph',
                text: 'Application Information'
              },
              {
                component: 'paragraph',
                text: 'Action code - CMOR1'
              },
              {
                component: 'paragraph',
                text: 'Parcel Id - SD6743 8083'
              },
              {
                component: 'paragraph',
                text: 'Land Covers For Parcel'
              },
              {
                component: 'paragraph',
                text: 'Permanent grassland (130) - 4.53411078 ha'
              },
              {
                component: 'paragraph',
                text: 'Existing actions'
              },
              {
                component: 'paragraph',
                text: 'Valid land covers for action: CMOR1'
              },
              {
                component: 'paragraph',
                text: 'Permanent grassland (130) - Permanent grassland (131)'
              },
              {
                component: 'paragraph',
                text: 'Water/irrigation features (240) - Drain/ditch/dyke (241)'
              },
              {
                component: 'paragraph',
                text: 'Water/irrigation features (240) - Pond (243)'
              },
              {
                component: 'paragraph',
                text: 'Rock (250) - Scree (251)'
              },
              {
                component: 'paragraph',
                text: 'Rock (250) - Boulders (252)'
              },
              {
                component: 'paragraph',
                text: 'Rock (250) - Rocky outcrop (253)'
              },
              {
                component: 'paragraph',
                text: 'Heaps (270) - Heaps (271)'
              },
              {
                component: 'paragraph',
                text: 'Notional features (280) - Notional - rock (281)'
              },
              {
                component: 'paragraph',
                text: 'Notional features (280) - Notional - bracken (282)'
              },
              {
                component: 'paragraph',
                text: 'Notional features (280) - Notional - scrub (283)'
              },
              {
                component: 'paragraph',
                text: 'Notional features (280) - Notional - water (285)'
              },
              {
                component: 'paragraph',
                text: 'Notional features (280) - Notional - natural (286)'
              },
              {
                component: 'paragraph',
                text: 'Notional features (280) - Notional - manmade (287)'
              },
              {
                component: 'paragraph',
                text: 'Notional features (280) - Notional - mixed (288)'
              },
              {
                component: 'paragraph',
                text: 'Non-agricultural area (300) - Non-agricultural area (300)'
              },
              {
                component: 'paragraph',
                text: 'Woodland (330) - Scrub - ungrazeable (347)'
              },
              {
                component: 'paragraph',
                text: 'Inland water (580) - Rivers and Streams Type 2 (582)'
              },
              {
                component: 'paragraph',
                text: 'Inland water (580) - Rivers and Streams Type 3 (583)'
              },
              {
                component: 'paragraph',
                text: 'Inland wetland (590) - Shingle (591)'
              },
              {
                component: 'paragraph',
                text: 'Inland wetland (590) - Fen marsh & swamp (592)'
              },
              {
                component: 'paragraph',
                text: 'Inland wetland (590) - Bog (593)'
              },
              {
                component: 'paragraph',
                text: 'Coastal features (620) - Cliffs (621)'
              },
              {
                component: 'paragraph',
                text: 'Natural transport - tracks and gallops (640) - Gallop (641)'
              },
              {
                component: 'paragraph',
                text: 'Natural transport - tracks and gallops (640) - Track - natural surface (643)'
              },
              {
                component: 'paragraph',
                text: 'Heath land and bracken (650) - Heath land and bracken - ungrazeable (651)'
              },
              {
                component: 'paragraph',
                text: 'Total valid land covers'
              },
              {
                component: 'paragraph',
                text: 'Permanent grassland (130) - 4.53411078 ha'
              },
              {
                component: 'paragraph',
                text: '= 4.53411078 ha'
              },
              {
                component: 'paragraph',
                text: 'Common land covers'
              },
              {
                component: 'paragraph',
                text: 'Actions included for stacking:'
              },
              {
                component: 'paragraph',
                text: 'None'
              },
              {
                component: 'paragraph',
                text: 'Find area of existing action that must be on the same land cover as CMOR1'
              },
              {
                component: 'paragraph',
                text: 'Stacks'
              },
              {
                component: 'paragraph',
                text: 'No existing actions so no stacks are needed'
              },
              {
                component: 'paragraph',
                text: 'Result'
              },
              {
                component: 'paragraph',
                text: 'Total valid land cover: 4.53411078 ha'
              },
              {
                component: 'paragraph',
                text: '= 4.53411078 ha available for CMOR1'
              }
            ]
          },
          {
            component: 'details',
            summaryItems: [
              {
                text: 'Is this parcel on the moorland?',
                classes: 'govuk-details__summary-text'
              },
              {
                classes: 'govuk-!-margin-left-8',
                component: 'status',
                text: 'Passed',
                colour: 'green'
              }
            ],
            items: [
              {
                component: 'paragraph',
                text: 'This parcel has a 99.99999599399895% intersection with the moorland layer. The target is 51%.'
              }
            ]
          },
          {
            component: 'details',
            summaryItems: [
              {
                text: 'Has the total available area been applied for?',
                classes: 'govuk-details__summary-text'
              },
              {
                classes: 'govuk-!-margin-left-8',
                component: 'status',
                text: 'Passed',
                colour: 'green'
              }
            ],
            items: [
              {
                component: 'paragraph',
                text: 'There is sufficient available area (4.5341 ha) for the applied figure (4.5341 ha)'
              }
            ]
          }
        ]
      },
      {
        component: 'details',
        summaryItems: [
          {
            text: 'UPL1',
            classes: 'govuk-details__summary-text'
          },
          {
            classes: 'govuk-!-margin-left-8',
            component: 'status',
            text: 'Passed',
            colour: 'green'
          }
        ],
        items: [
          {
            component: 'details',
            summaryItems: [
              {
                text: 'Available area calculation explanation',
                classes: 'govuk-details__summary-text'
              }
            ],
            items: [
              {
                component: 'paragraph',
                text: 'Application Information'
              },
              {
                component: 'paragraph',
                text: 'Action code - UPL1'
              },
              {
                component: 'paragraph',
                text: 'Parcel Id - SD6743 8083'
              },
              {
                component: 'paragraph',
                text: 'Land Covers For Parcel'
              },
              {
                component: 'paragraph',
                text: 'Permanent grassland (130) - 4.53411078 ha'
              },
              {
                component: 'paragraph',
                text: 'Existing actions'
              },
              {
                component: 'paragraph',
                text: 'Valid land covers for action: UPL1'
              },
              {
                component: 'paragraph',
                text: 'Permanent grassland (130) - Permanent grassland (131)'
              },
              {
                component: 'paragraph',
                text: 'Water/irrigation features (240) - Drain/ditch/dyke (241)'
              },
              {
                component: 'paragraph',
                text: 'Water/irrigation features (240) - Pond (243)'
              },
              {
                component: 'paragraph',
                text: 'Rock (250) - Scree (251)'
              },
              {
                component: 'paragraph',
                text: 'Rock (250) - Boulders (252)'
              },
              {
                component: 'paragraph',
                text: 'Rock (250) - Rocky outcrop (253)'
              },
              {
                component: 'paragraph',
                text: 'Heaps (270) - Heaps (271)'
              },
              {
                component: 'paragraph',
                text: 'Notional features (280) - Notional - rock (281)'
              },
              {
                component: 'paragraph',
                text: 'Notional features (280) - Notional - bracken (282)'
              },
              {
                component: 'paragraph',
                text: 'Notional features (280) - Notional - scrub (283)'
              },
              {
                component: 'paragraph',
                text: 'Notional features (280) - Notional - water (285)'
              },
              {
                component: 'paragraph',
                text: 'Notional features (280) - Notional - natural (286)'
              },
              {
                component: 'paragraph',
                text: 'Notional features (280) - Notional - manmade (287)'
              },
              {
                component: 'paragraph',
                text: 'Notional features (280) - Notional - mixed (288)'
              },
              {
                component: 'paragraph',
                text: 'Non-agricultural area (300) - Non-agricultural area (300)'
              },
              {
                component: 'paragraph',
                text: 'Woodland (330) - Scrub - ungrazeable (347)'
              },
              {
                component: 'paragraph',
                text: 'Inland water (580) - Rivers and Streams Type 2 (582)'
              },
              {
                component: 'paragraph',
                text: 'Inland water (580) - Rivers and Streams Type 3 (583)'
              },
              {
                component: 'paragraph',
                text: 'Inland wetland (590) - Shingle (591)'
              },
              {
                component: 'paragraph',
                text: 'Inland wetland (590) - Fen marsh & swamp (592)'
              },
              {
                component: 'paragraph',
                text: 'Inland wetland (590) - Bog (593)'
              },
              {
                component: 'paragraph',
                text: 'Coastal features (620) - Cliffs (621)'
              },
              {
                component: 'paragraph',
                text: 'Natural transport - tracks and gallops (640) - Gallop (641)'
              },
              {
                component: 'paragraph',
                text: 'Natural transport - tracks and gallops (640) - Track - natural surface (643)'
              },
              {
                component: 'paragraph',
                text: 'Heath land and bracken (650) - Heath land and bracken - ungrazeable (651)'
              },
              {
                component: 'paragraph',
                text: 'Total valid land covers'
              },
              {
                component: 'paragraph',
                text: 'Permanent grassland (130) - 4.53411078 ha'
              },
              {
                component: 'paragraph',
                text: '= 4.53411078 ha'
              },
              {
                component: 'paragraph',
                text: 'Common land covers'
              },
              {
                component: 'paragraph',
                text: 'Actions included for stacking:'
              },
              {
                component: 'paragraph',
                text: 'None'
              },
              {
                component: 'paragraph',
                text: 'Find area of existing action that must be on the same land cover as UPL1'
              },
              {
                component: 'paragraph',
                text: 'Stacks'
              },
              {
                component: 'paragraph',
                text: 'No existing actions so no stacks are needed'
              },
              {
                component: 'paragraph',
                text: 'Result'
              },
              {
                component: 'paragraph',
                text: 'Total valid land cover: 4.53411078 ha'
              },
              {
                component: 'paragraph',
                text: '= 4.53411078 ha available for UPL1'
              }
            ]
          },
          {
            component: 'details',
            summaryItems: [
              {
                text: 'Is this parcel on the moorland?',
                classes: 'govuk-details__summary-text'
              },
              {
                classes: 'govuk-!-margin-left-8',
                component: 'status',
                text: 'Passed',
                colour: 'green'
              }
            ],
            items: [
              {
                component: 'paragraph',
                text: 'This parcel has a 99.99999599399895% intersection with the moorland layer. The target is 51%.'
              }
            ]
          },
          {
            component: 'details',
            summaryItems: [
              {
                text: 'Has the total available area been applied for?',
                classes: 'govuk-details__summary-text'
              },
              {
                classes: 'govuk-!-margin-left-8',
                component: 'status',
                text: 'Passed',
                colour: 'green'
              }
            ],
            items: [
              {
                component: 'paragraph',
                text: 'There is sufficient available area (4.5341 ha) for the applied figure (4.5341 ha)'
              }
            ]
          }
        ]
      }
    ])
  })
})
