# supplement-has-base-action

## What does this rule check?

This ensures that the supplement's available area includes the entire area of its base action,
for cases where the supplement must be applied to that entire area.

## Configuration parameters

This rule has no configuration parameters.

## Why and for whom would it fail?

This rule fails if:

- the supplement does not have a base application specified
- the supplement is applied to an invalid base action
- the specified base action is not on the parcel the supplement was applied to
- the supplement's available area is not identical to the area the base action was applied to

## What remediation is possible if it does fail?

Ensure that any other supplements on the base action are compatible with the supplement being
applied for, such that the supplement is able to be applied to the entire base action area.
