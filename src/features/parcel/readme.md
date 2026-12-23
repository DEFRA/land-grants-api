# Parcel

## Why zero-availability actions are still reported

`getActionsWithAvailability` returns every displayed action, including ones
whose available area or length has fallen to zero. It must not omit them.

The acceptance criterion — _given a land parcel has no available building area, do
not display the building-related action as an option for that parcel_ — is satisfied
by grants-ui, not here. Its `hasAvailableLand` / `isVisibleOnInitialLoad` filtering
applies to any action in any unit, but it only sees the current figure while this
endpoint keeps reporting the action.

`mergeRecomputedAvailability` in grants-ui overwrites an action's availability only
when it finds a matching code in this response. Omitting a now-zero action would
therefore leave its stale, previously-fetched availability in place rather than
updating it to zero — the action would still be shown, with the old figure.

## Supplements

`POST /api/v2/parcels` sets `hasSupplements` on an action when, in the latest
year of the compatibility matrix, it is the base (`SUPBAS`) of at least one
action we offer, that is one that is enabled and displayed, supplemental only
actions included.

It does not list actions configured as supplemental only (`isSupplementalOnly`
in the action config). They are offered under their base action rather than on
their own, so an availability figure for the whole parcel would mislead. They
still compete for land when they are among the `plannedActions`. A supplement
not configured as supplemental only is listed as usual.

An existing or planned supplement needs one of its base actions on the parcel.
Without one, the area actions are unavailable with
`existing-actions-do-not-fit`, except its base actions: adding one of those
gives the supplement its base.

Once the applicant has picked such a base action, grants-ui calls
`POST /api/v2/parcels/supplements` with the `sbi`, the parcel, the code of the
one base action to list the supplements of (`baseActionCode`), and every action
selected on the parcel so far (`plannedActions`, as for `/parcels`): the base
actions, other actions such as CAGF1, and the supplements already selected,
each with the base action it sits on (`baseActionCode`). It needs the
`X-Forwarded-Authorization` header too, to read the business's agreements.

```json
{
  "sbi": "106284736",
  "parcelId": "SD6743-6292",
  "baseActionCode": "CLIG3_26",
  "plannedActions": [
    { "actionCode": "CLIG3_26", "quantity": 4.5713, "unit": "ha" },
    {
      "actionCode": "GRH7_26",
      "quantity": 2.5713,
      "unit": "ha",
      "baseActionCode": "CLIG3_26"
    },
    { "actionCode": "CAGF1", "quantity": 3, "unit": "ha" }
  ]
}
```

The response gives the base action asked about (`baseActionCode`) and each
supplement of it that we offer (enabled and displayed), shaped as `/parcels`
shapes actions, without `hasSupplements`.

A supplement's availability is the smaller of two figures:

- **What the parcel has left for it.** The available area calculation runs as
  it does for `/parcels`, with the supplement as the target and every other
  planned action competing for its land: the base actions, other actions, the
  other supplements and the existing agreements. So a base action that can
  share the base's land but not the supplement's (CAGF1 next to CLIG3, for
  GRH7) takes its area away from the supplement.
- **What its base action has left for it.** A supplement sits within its base
  action, so the calculation runs again over the area of the base action asked
  about, with the other planned supplements on it. Supplements with a
  `SUPCO` row can stack; those without one cannot overlap, but can sit side by
  side. For example, on 10 ha of CLIG3, GRH7 on 6 ha leaves 4 ha for GRH8,
  while GRH11, which stacks with GRH7, still has the whole 10 ha.

The supplement's own entry in `plannedActions` counts in both, as an action's
does on `/parcels`, so its availability is what is left for it on top of what
is already selected: GRH7 selected on the whole base action has nothing left.
The figure from its base action is worked out first and given to the
`/parcels` calculation as a cap on the supplement (`availableAreaCapSqm`), so
the supplement is then reported exactly as `/parcels` reports an action with
that availability: a supplement with nothing left is unavailable
(`no-availability`), and its rules run only when it has some. The API does not
share a base action out between its supplements: with nothing selected, GRH7
and GRH8 are each offered the whole base, and once some is selected, each is
offered what is left.

A base action whose quantity is more than the parcel can take, given the other
planned actions, leaves its supplements nothing, as the planned actions do not
fit.

Like `/parcels`, it reports what is available and does not reject the
quantities selected, so grants-ui calls it again after each change. A selection
that does not fit leaves the supplement nothing. The quantities are
checked by `POST /api/v2/application/validate` (see below). The request is
rejected (400) when the base action is not in `plannedActions`, or is not given
as an area greater than zero, in `ha` or `sqm`: supplements sit on their base
action's area. It is also rejected when a planned action's `baseActionCode` is not
in `plannedActions`, or is not one of its `SUPBAS` bases. A base action we do
not offer is a 404.

A supplement can have several base actions: SPM3 sits on CLIG3 or on AGF1. A
planned supplement sits on the base action its `baseActionCode` names; one without
`baseActionCode` is taken to sit on the base action asked about, when it is one of
its bases. Only the supplements on the base action asked about share its area;
those on another base action leave it alone, but still compete for the
parcel's land. So with CLIG3 on 4 ha and AGF1 on 3 ha, SPM3 is offered 4 ha
when CLIG3 is asked about, and 3 ha when AGF1 is.

### Explaining a supplement's availability

With `"fields": ["actions.results"]`, as on `/parcels`, each supplement has the
`results` of its calculation, with the `explanations` that walk through it.
They are the sections `/parcels` gives for an action, ending with the
`Result` of what the parcel leaves the supplement, followed by a section on
its base action:

```json
{
  "title": "Available area for supplement GRH8_26 within base action CLIG3_26",
  "content": [
    "The available area for GRH8_26 is 3 ha.",
    "GRH8_26 is a supplement of CLIG3_26, which is applied to 5 ha.",
    "The available area for GRH8_26 cannot be more than the applied area of CLIG3_26."
  ]
}
```

The first line gives the available area reported: the smaller of what the
parcel leaves the supplement and what its base action leaves it. The parcel's
sections are worked out before the cap, so their `Result` is what the parcel
leaves the supplement, not the figure reported. Without `fields`,
the supplements have no `results`.

### Validating supplements

`POST /api/v2/application/validate` takes, on each supplement, the code of the
base action it is applied to (`baseActionCode`), applied for on the same
parcel:

```json
{
  "sheetId": "SD6743",
  "parcelId": "6292",
  "actions": [
    { "code": "CLIG3_26", "quantity": 5 },
    { "code": "CAGF1", "quantity": 4 },
    { "code": "SPM3_26", "quantity": 5, "baseActionCode": "CLIG3_26" },
    { "code": "SPM3_26", "quantity": 4, "baseActionCode": "CAGF1" }
  ]
}
```

A supplement applied to two base actions is two actions, each with its own
quantity and base action, validated apart. Each comes back with its
`baseActionCode`, and case management heads each with it, e.g. "SPM3_26 on base
action CLIG3_26". `baseActionCode` is ignored on an action that is not a
supplement.

Each supplement measured by area is checked against the same two figures, using
the compatibility matrix:

- **Its area.** The supplement's configured
  `applied-for-total-or-partial-available-area` rule checks its quantity
  against the smaller of:
  - what the parcel leaves it: the parcel-level calculation, with every other
    action applied for on the parcel, the same supplement on another base action
    among them, and the existing agreements competing for its land;
  - what the base action it is applied to leaves it once the other supplements
    applied to that base action have their share. This is the calculation
    `/parcels/supplements` uses (`findAvailableAreaWithinBaseActions`): GRH7_26
    on 6 ha of 9 ha of CLIG3_26 leaves GRH8_26 3 ha, while SPM3_26, which
    stacks with GRH7_26, still has the whole 9 ha. Supplements applied to
    another base action leave it alone. A supplement that does not say which
    base action it is applied to, is applied to an action that is not one of
    its base actions, or whose base action is not applied for on the parcel,
    has no area.

  The figure is capped at what its base action leaves it by the
  `AVAILABLE_AREA` data provider, for every supplement in the matrix, whatever
  its configured rules. Its explanations end with the same section on its base
  action as on `/parcels/supplements` (see above), or, without one, say why.
  The rule's reason is the usual one, "The amount of land must be the same as
  or less than the available area". `/parcels` is not capped: it lists actions
  before anything is applied for.

- **Its base action.** The
  [`supplement-has-base-action`](../rules-engine/rules/1.0.0/supplement-has-base-action/supplement-has-base-action.md)
  rule, configured on each supplement in grants-config-land-grants, checks that
  the supplement says which base action it is applied to, that it is one of its
  `SUPBAS` bases, and that it is applied for on the same parcel, in the same
  application. A base action held only in an existing agreement does not
  count. It needs what is applied for, so `/parcels` doesn't run it.

A supplement fails when any of its rules fails.

### Compatibility types

The available area calculation reads `BASECO`, `SUPBAS` and `SUPCO` rows: two
actions can overlap when any of them relates the pair, and must be kept apart
when none does. `SUPCO` rows only relate supplements, so loading them changes
nothing for base actions.
