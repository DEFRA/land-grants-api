import { buildActionWithAvailability } from './action-availability.js'
import { findMaximumAvailableArea } from '~/src/features/available-area/availableArea.js'
import { getAvailableAreaDataRequirements } from '~/src/features/available-area/availableAreaDataRequirements.js'

vi.mock('~/src/features/available-area/availableArea.js')
vi.mock('~/src/features/available-area/availableAreaDataRequirements.js')
vi.mock('~/src/features/available-area/explanations.js', () => ({
  formatExplanationSections: () => []
}))

describe('buildActionWithAvailability', () => {
  test('passes the base actions of each supplement to the available area calculation', async () => {
    const dataRequirements = { landCoversForParcel: [] }
    const baseCodesBySupplement = new Map([['GRH7_26', new Set(['CLIG3_26'])]])
    const compatibilityCheckFn = () => true
    const areaActions = [{ actionCode: 'CLIG3_26', areaSqm: 10000 }]
    vi.mocked(getAvailableAreaDataRequirements).mockResolvedValue(
      dataRequirements
    )
    vi.mocked(findMaximumAvailableArea).mockReturnValue({
      feasible: true,
      availableAreaSqm: 0,
      availableAreaHectares: 0,
      totalValidLandCoverSqm: 0,
      context: null
    })

    await buildActionWithAvailability(
      { code: 'GRH7_26', applicationUnitOfMeasurement: 'ha' },
      { area: areaActions, length: [] },
      {
        showActionResults: false,
        compatibilityCheckFn,
        boundaryLengthMeters: null,
        sidednessByActionCode: {},
        parcel: { sheet_id: 'SD6154', parcel_id: '8973' },
        postgresDb: {},
        logger: {},
        baseCodesBySupplement
      }
    )

    expect(findMaximumAvailableArea).toHaveBeenCalledWith(
      'GRH7_26',
      areaActions,
      compatibilityCheckFn,
      { ...dataRequirements, baseCodesBySupplement }
    )
  })
})
