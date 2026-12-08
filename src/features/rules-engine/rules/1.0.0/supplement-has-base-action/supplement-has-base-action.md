# supplement-has-base-action

## What does this rule check?

This ensures a supplement says which of its base actions it is applied to (`baseActionCode` in the
validate request), and that this base action is applied for on the same land parcel, in the same
application. A supplement's base actions are the `SUPBAS` rows of the compatibility matrix naming
it. A base action held only in an existing agreement does not count.

The same supplement applied to two base actions is two actions, each checked against its own base
action.

## Configuration parameters

This rule has no configuration parameters.

## Why and for whom would it fail?

This rule fails if:

- the supplement does not say which base action it is applied to:
  "GRH7_26 must say which base action it is applied to";
- the action it is applied to is not one of its base actions:
  "GRH7_26 cannot be applied to CAGF1, as it is not one of its base actions";
- its base action is not applied for on the land parcel in the application, for example GRH7_26
  applied to CLIG3_26 without CLIG3_26: "GRH7_26 requires the base action CLIG3_26 on the same land
  parcel";
- the compatibility matrix has no base action for it, as when the rule is configured on an action
  that is not a supplement.

## What remediation is possible if it does fail?

Name one of the supplement's base actions as the base action it is applied to, and apply for that
base action on the same land parcel, or remove the supplement.
