# Database contracts

Pages that use a database inherit from `gramlot.db.DbPage`. Its `dbSelect`
endpoint reads `self.db` through `pkey`, `caption_field` and `query`. The host
owns the connection, model, field access policy and query implementation.

Database widgets specify `table` and can choose a dedicated endpoint with
`select_method`. See [GC-105](../../../docs/public/105-components.md) for
the request and result and [amendment 11.157](../../../docs/00-constitution.md#gc-000-amendment-11-157)
for capability declarations.
