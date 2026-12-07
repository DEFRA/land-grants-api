import { boundaryIntersectionWithDataLayer } from './boundary-intersection-with-data-layer.js'

describe('boundaryIntersectionWithDataLayer', () => {
  const createApplication = (
    boundaryIntersections,
    appliedForQuantity = 150
  ) => ({
    parcelId: '7704',
    sheetId: 'SD6855',
    actionCode: 'BND1',
    appliedForQuantity,
    landParcel: { boundaryIntersections }
  })

  const createRule = (overrides = {}) => ({
    name: 'boundary-intersection-moorland',
    type: 'boundary-intersection-with-data-layer',
    description: 'Does the parcel boundary intersect moorland?',
    config: {
      layerName: 'moorland',
      toleranceMeters: 0,
      ...overrides
    }
  })

  test('should fail when no layerName configured', () => {
    const application = createApplication({
      moorland: { intersectingLengthMeters: 180, boundaryLengthMeters: 3518 }
    })

    const result = boundaryIntersectionWithDataLayer.execute(
      application,
      createRule({ layerName: undefined })
    )

    expect(result).toEqual({
      name: 'boundary-intersection-moorland',
      passed: false,
      reason: 'Missing config for boundary intersection with data layer',
      description: 'Does the parcel boundary intersect moorland?',
      explanations: [
        {
          title: 'Boundary intersection',
          lines: ['No layerName is configured for this rule']
        }
      ]
    })
  })

  test('should fail when no boundary intersection provided', () => {
    const application = createApplication({})

    const result = boundaryIntersectionWithDataLayer.execute(
      application,
      createRule()
    )

    expect(result).toEqual({
      name: 'boundary-intersection-moorland',
      passed: false,
      reason: `A boundary intersection with the moorland layer was not provided in the application data`,
      description: 'Does the parcel boundary intersect moorland?',
      explanations: [
        {
          title: 'moorland boundary check',
          lines: []
        }
      ]
    })
  })

  test('should pass when boundary intersection is zero', () => {
    const application = createApplication({
      moorland: { intersectingLengthMeters: 0, boundaryLengthMeters: 3518 }
    })

    const result = boundaryIntersectionWithDataLayer.execute(
      application,
      createRule()
    )

    expect(result).toEqual({
      name: 'boundary-intersection-moorland',
      passed: true,
      reason: `Parcel has no boundary intersection with moorland layer`,
      description: 'Does the parcel boundary intersect moorland?',
      explanations: [
        {
          title: 'moorland boundary check',
          lines: [
            `The parcel boundary is (3518 m) and (0 m) of it is inside the moorland layer. The tolerance is (0 m).`
          ]
        }
      ]
    })
  })

  test('should pass when boundary intersection within tolerance', () => {
    const application = createApplication({
      moorland: { intersectingLengthMeters: 5, boundaryLengthMeters: 3518 }
    })

    const result = boundaryIntersectionWithDataLayer.execute(
      application,
      createRule({ toleranceMeters: 10 })
    )

    expect(result).toEqual({
      name: 'boundary-intersection-moorland',
      passed: true,
      reason: `Parcel has no boundary intersection with moorland layer`,
      description: 'Does the parcel boundary intersect moorland?',
      explanations: [
        {
          title: 'moorland boundary check',
          lines: [
            `The parcel boundary is (3518 m) and (5 m) of it is inside the moorland layer. The tolerance is (10 m).`
          ]
        }
      ]
    })
  })

  test('should fail when boundary intersection greater than tolerance', () => {
    const application = createApplication({
      moorland: { intersectingLengthMeters: 15, boundaryLengthMeters: 3518 }
    })

    const result = boundaryIntersectionWithDataLayer.execute(
      application,
      createRule({ toleranceMeters: 10 })
    )

    expect(result).toEqual({
      name: 'boundary-intersection-moorland',
      passed: false,
      reason: `Parcel has boundary intersection with moorland layer`,
      description: 'Does the parcel boundary intersect moorland?',
      explanations: [
        {
          title: 'moorland boundary check',
          lines: [
            `The parcel boundary is (3518 m) and (15 m) of it is inside the moorland layer. The tolerance is (10 m).`
          ]
        }
      ]
    })
  })
})
