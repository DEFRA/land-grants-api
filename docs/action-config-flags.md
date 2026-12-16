## Action config flags and versions

- [Back home](../README.md)

Each action config carries an `enabled` flag and a `display` flag, whose meanings are defined in the [`grants-config-land-grants` configuration reference](https://github.com/DEFRA/grants-config-land-grants/blob/main/docs/actions/configuration-reference.md#the-enabled-and-display-flags); this page describes how the `land-grants-api` honours them, and which version of an action config each endpoint uses.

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

### Which version of an action is used

| Endpoint                                                                 | Version used                                                                                                                    |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Parcels, supplements and WMP endpoints                                   | The latest version. If it is not enabled, the action is not used; there is no fallback to an earlier version.                   |
| `POST /api/v2/application/validate`<br>`POST /api/v2/payments/calculate` | The first available of: the version in the application's latest validation run, the version in the request, the latest version. |
| `POST /case-management-adapter/application/validation-run/rerun`         | The version in the application's latest validation run, which may be newer than the run whose `id` is in the request.           |

Versions from a validation run or a request are matched on major and minor only, and the latest patch is used. For example, `1.3.0` resolves to `1.3.1` once that is published.

### Validation and payment calculation

Application validation (including the case management re-run) and payment calculation work on the actions an application contains (regardless of these flags), so an application whose actions are later switched off can still be validated and its payments calculated.

### Clients

Clients may filter the offered actions further for their own purposes, so an action being enabled and displayed by this API does not mean every client shows it.
