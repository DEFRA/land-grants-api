# @defra/land-grants-rules-schemas

Joi schema for Land Grants API action configs and the rules inside them.

## Why use it

- **Validate configs before you publish.** Catch bad rules or missing fields in CI, not in production.
- **Read configs safely.** Confirm a config matches what the API expects before relying on it.
- **Same check as the API.** Built from the API source, so it applies the same validation.

## Install

```sh
npm install @defra/land-grants-rules-schemas joi
```

## Use

```js
import { validateActionConfig } from '@defra/land-grants-rules-schemas'

const { error } = validateActionConfig(actionConfig)
if (error) {
  console.error(error.details.map((d) => d.message))
}
```

All errors are reported at once, not just the first.
