# boundary-intersection-with-data-layer

## What does this rule check?

This rule checks how many metres of the parcel boundary lie inside a data layer and make ineligible if outside `toleranceMeters`.

## Configuration parameters

| Parameter         | Type    | Description                                                                  |
| ----------------- | ------- | ---------------------------------------------------------------------------- |
| `layerName`       | string  | The data layer to check the boundary against: `sssi` or `historic_features`. |
| `toleranceMeters` | integer | Intersecting lengths at or below this raise no caveat.                       |

Example, for SSSI on a linear action:

```json
{
  "name": "moorland-consent-required",
  "type": "boundary-intersection-with-data-layer",
  "description": "Does the parcel boundary intersect moorland?",
  "config": {
    "layerName": "moorland",
    "toleranceMeters": 0
  }
}
```

## Why and for whom would it fail?

fails when:

- no boundary intersection was supplied for the configured layer, which happens if the action is not measured in metres or the intersection query failed
- `layerName` is missing from the rule config
