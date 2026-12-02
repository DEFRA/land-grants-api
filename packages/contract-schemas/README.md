# @defra/land-grants-contract-schemas

Joi schemas for every request and response of the Land Grants API.

## Why use it

- **Validate your side of the contract.** Check payloads before you send them and responses when they arrive.
- **Catch breaking changes in your tests.** The schemas are published from the API source, so they can't drift from it.
- **No guessing.** One source of truth instead of hand-copied types.

## Install

```sh
npm install @defra/land-grants-contract-schemas joi
```

## Use

`paths` maps each route and method to its `payload`, `params`, `query` and `responses` (by status code).

```js
import { paths } from '@defra/land-grants-contract-schemas'

const route = paths['/api/v2/parcels'].post

const { error } = route.payload.validate(myRequestBody)
const { error: resError } = route.responses['200'].validate(apiResponse)
```
