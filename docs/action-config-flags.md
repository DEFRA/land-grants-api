## The `enabled` and `display` action config flags

- [Back home](../README.md)

Each action config carries an `enabled` flag and a `display` flag, whose meanings are defined in the [`grants-config-land-grants` configuration reference](https://github.com/DEFRA/grants-config-land-grants/blob/main/docs/actions/configuration-reference.md#the-enabled-and-display-flags); this page describes how the `land-grants-api` honours them.

### Which endpoints use each flag

| Endpoint                                                         | `enabled`                        | `display`                              |
| ---------------------------------------------------------------- | -------------------------------- | -------------------------------------- |
| `POST /api/v2/parcels`                                           | Only enabled actions are offered | Only displayed actions are offered     |
| `POST /api/v2/parcels/supplements`                               | Only enabled actions are offered | Only displayed supplements are offered |
| `POST /api/v1/wmp/validate`                                      | Only enabled actions are used    | Not used                               |
| `POST /api/v1/wmp/payments/calculate`                            | Only enabled actions are used    | Not used                               |
| `POST /api/v1/wmp/payments/calculate-by-total-area`              | Only enabled actions are used    | Not used                               |
| `POST /api/v2/application/validate`                              | Not used                         | Not used                               |
| `POST /api/v2/payments/calculate`                                | Not used                         | Not used                               |
| `POST /case-management-adapter/application/validation-run/rerun` | Not used                         | Not used                               |

### Validation and payment calculation

Application validation (including the case management re-run) and payment calculation work on the actions an application contains (regardless of these flags), so an application whose actions are later switched off can still be validated and its payments calculated.

### Clients

Clients may filter the offered actions further for their own purposes, so an action being enabled and displayed by this API does not mean every client shows it.
