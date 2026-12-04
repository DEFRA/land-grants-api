import { getBoundaryIntersectionForLessFavouredArea } from '~/src/features/data-layers/queries/getBoundaryIntersectionForLessFavouredArea.query.js'
import {
  DATA_LAYER_TYPES,
  LESS_FAVOURED_AREAS,
  MOORLAND,
  SEVERELY_DISADVANTAGED_AREA
} from '~/src/features/data-layers/constants/data_layer.js'
import {
  MOORLAND_REF_CODES,
  SDA_REF_CODES
} from '~/src/features/parcel/constants/less_favoured_areas.js'

describe('getBoundaryIntersectionForLessFavouredArea', () => {
  const mockLogger = {
    info: vi.fn(),
    error: vi.fn()
  }

  const mockClient = {
    query: vi.fn(),
    release: vi.fn()
  }

  const mockDb = {
    connect: vi.fn()
  }

  const sheetId = 'SD6855'
  const parcelId = '7704'
  const lfaDataLayerTypeId = DATA_LAYER_TYPES[LESS_FAVOURED_AREAS]

  beforeEach(() => {
    vi.clearAllMocks()
    mockDb.connect.mockResolvedValue(mockClient)
  })

  it.each([
    [MOORLAND, MOORLAND_REF_CODES],
    [SEVERELY_DISADVANTAGED_AREA, SDA_REF_CODES]
  ])(
    'queries the less favoured areas layer with the %s ref codes',
    async (lessFavouredArea, expectedRefCodes) => {
      mockClient.query.mockResolvedValue({
        rows: [
          { intersecting_length_meters: 897, boundary_length_meters: 3518 }
        ]
      })

      await getBoundaryIntersectionForLessFavouredArea(
        sheetId,
        parcelId,
        lessFavouredArea,
        mockDb,
        mockLogger
      )

      expect(mockClient.query).toHaveBeenCalledWith(expect.any(String), [
        sheetId,
        parcelId,
        lfaDataLayerTypeId,
        expectedRefCodes
      ])
    }
  )

  it('filters on ref_code with an array parameter', async () => {
    mockClient.query.mockResolvedValue({
      rows: [{ intersecting_length_meters: 897, boundary_length_meters: 3518 }]
    })

    await getBoundaryIntersectionForLessFavouredArea(
      sheetId,
      parcelId,
      MOORLAND,
      mockDb,
      mockLogger
    )

    const [query] = mockClient.query.mock.calls[0]
    expect(query).toContain("m.metadata->>'ref_code' = ANY($4)")
    expect(query).toContain('m.data_layer_type_id = $3')
  })

  it('returns integer metres for the boundary and the part of it inside the area', async () => {
    mockClient.query.mockResolvedValue({
      rows: [{ intersecting_length_meters: 897, boundary_length_meters: 3518 }]
    })

    const result = await getBoundaryIntersectionForLessFavouredArea(
      sheetId,
      parcelId,
      MOORLAND,
      mockDb,
      mockLogger
    )

    expect(result).toEqual({
      intersectingLengthMeters: 897,
      boundaryLengthMeters: 3518
    })
  })

  it('returns zero intersecting length when the boundary touches no feature', async () => {
    mockClient.query.mockResolvedValue({
      rows: [{ intersecting_length_meters: 0, boundary_length_meters: 927 }]
    })

    const result = await getBoundaryIntersectionForLessFavouredArea(
      sheetId,
      parcelId,
      SEVERELY_DISADVANTAGED_AREA,
      mockDb,
      mockLogger
    )

    expect(result).toEqual({
      intersectingLengthMeters: 0,
      boundaryLengthMeters: 927
    })
  })

  it('logs the result with the less favoured area', async () => {
    mockClient.query.mockResolvedValue({
      rows: [{ intersecting_length_meters: 897, boundary_length_meters: 3518 }]
    })

    await getBoundaryIntersectionForLessFavouredArea(
      sheetId,
      parcelId,
      MOORLAND,
      mockDb,
      mockLogger
    )

    expect(mockLogger.info).toHaveBeenCalled()
    expect(JSON.stringify(mockLogger.info.mock.calls[0])).toContain(MOORLAND)
  })

  it('returns null and logs when the parcel is not found', async () => {
    mockClient.query.mockResolvedValue({ rows: [] })

    const result = await getBoundaryIntersectionForLessFavouredArea(
      sheetId,
      parcelId,
      MOORLAND,
      mockDb,
      mockLogger
    )

    expect(mockLogger.error).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ message: 'Land parcel not found' })
      }),
      expect.stringContaining(
        'Database operation failed: Get boundary intersection'
      )
    )
    expect(result).toBeNull()
  })

  it('returns null and logs when the query fails', async () => {
    mockClient.query.mockRejectedValue(new Error('Query execution failed'))

    const result = await getBoundaryIntersectionForLessFavouredArea(
      sheetId,
      parcelId,
      MOORLAND,
      mockDb,
      mockLogger
    )

    expect(mockLogger.error).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ message: 'Query execution failed' })
      }),
      expect.stringContaining(
        'Database operation failed: Get boundary intersection'
      )
    )
    expect(result).toBeNull()
  })

  it('returns null and logs when the connection fails', async () => {
    mockDb.connect.mockRejectedValue(new Error('Database connection failed'))

    const result = await getBoundaryIntersectionForLessFavouredArea(
      sheetId,
      parcelId,
      MOORLAND,
      mockDb,
      mockLogger
    )

    expect(mockLogger.error).toHaveBeenCalled()
    expect(mockClient.release).not.toHaveBeenCalled()
    expect(result).toBeNull()
  })

  it('releases the client after a successful query', async () => {
    mockClient.query.mockResolvedValue({
      rows: [{ intersecting_length_meters: 897, boundary_length_meters: 3518 }]
    })

    await getBoundaryIntersectionForLessFavouredArea(
      sheetId,
      parcelId,
      MOORLAND,
      mockDb,
      mockLogger
    )

    expect(mockClient.release).toHaveBeenCalledTimes(1)
  })

  it('releases the client after a failed query', async () => {
    mockClient.query.mockRejectedValue(new Error('Query execution failed'))

    await getBoundaryIntersectionForLessFavouredArea(
      sheetId,
      parcelId,
      MOORLAND,
      mockDb,
      mockLogger
    )

    expect(mockClient.release).toHaveBeenCalledTimes(1)
  })
})
