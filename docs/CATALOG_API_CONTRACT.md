# API contract: vehicle catalog

All route paths below are relative to `/api/v1`. IDs are CUID. Dates use ISO 8601 UTC. Public catalog routes need no JWT; all `/catalog/admin/*` routes require `SUPER_ADMIN`; vehicle matching requires authenticated access to the requested vehicle; explicit linking also requires `MANAGE` access.

## Public routes

| Method and route | Inputs | Success response |
| --- | --- | --- |
| `GET /catalog/brands` | Query: `q?`, `year?`, `marketStatus?`, `limit?` (1-50, default 20), `offset?` | `data.brands`, `total`, `limit`, `offset` |
| `GET /catalog/brands/:id/models` | Same list query; `id` brand CUID | `data.models`, `total`, `limit`, `offset` |
| `GET /catalog/models/:id` | `id` model CUID | Model, brand, aliases, generations, years, source |
| `GET /catalog/models/:id/years` | `id` model CUID | Year, `yearKind`, generation, active trim count |
| `GET /catalog/models/:id/trims` | `id` model CUID; query `year?` | Trims and known technical data |
| `GET /catalog/search` | Query `q` required (1-120), `year?`, `brandId?`, `marketStatus?`, `limit?`, `offset?` | Ranked `data.results`, `total`, `limit`, `offset`, `hasMore` |
| `GET /catalog/vehicles/:id/specifications` | `id` is model-year or trim CUID | `data.specifications`, value/unit/source |
| `GET /catalog/vehicles/:id/images` | `id` is model-year or trim CUID | `data.images`, author/source/license; empty if no approved image |

`marketStatus` accepts `CURRENT`, `DISCONTINUED`, `UNKNOWN`. Catalog result includes source provenance. Unconfirmed data is omitted or retained as raw source text; it is not inferred.

## Admin routes (JWT + SUPER_ADMIN)

| Method and route | Input | Success / behavior |
| --- | --- | --- |
| `GET /catalog/admin/sources` | None | Active sources and recorded rights |
| `POST /catalog/admin/sources` | `{ code, type, name, publisher, title, url, accessedAt?, version, reusePermission, licenseName?, licenseUrl?, notes? }` | 201; `AUTHORIZED` requires named license and URL |
| `POST /catalog/admin/imports/preview` | Import request below | 201 validation status, issues, row counts, SHA-256 audit hash; no catalog writes |
| `POST /catalog/admin/imports` | Import request below | 201, transactionally upserts accepted data and stores import audit metadata |
| `GET /catalog/admin/imports?limit=20&offset=0` | Pagination | Import audit records; default 20, max 50 |
| `GET /catalog/admin/imports/:id` | Import CUID | Import status and validation result; raw CSV is not retained |
| `POST /catalog/admin/models` | `{ brandId, sourceId, name, registralStyle?, segment?, bodyTypeCode?, marketStatus?, aliases? }` | 202; new model remains `PENDING_REVIEW` |
| `POST /catalog/admin/models/:id/review` | `{ decision: "APPROVED"|"REJECTED", reviewNote }` | 200; author cannot review own submission |

JSON import body:

```json
{
  "format": "JSON",
  "importVersion": "oem-2026-11",
  "sourceIds": ["OEM-CR-2026"],
  "rows": [{
    "brandName": "Toyota",
    "modelName": "Corolla",
    "registralStyle": "Corolla sedan",
    "modelYear": 2026,
    "yearKind": "MODEL_YEAR",
    "trimName": "Hybrid",
    "fuelType": "HYBRID",
    "sourceId": "OEM-CR-2026"
  }]
}
```

CSV uses `{ format: "CSV", importVersion, sourceIds, content }`. `content` is UTF-8, maximum 5 MB / 5,000 rows. Supported registry header aliases include `MARCA`, `ESTILO`, `ANNO`, `C.C.`, `CARROC.`, `COMB.`, `TRACC.`, `TRANSMISION`, and English equivalents. If one source is declared, its ID applies to rows with no source column. `ANNO` is `SOURCE_REPORTED` unless the input explicitly declares `yearKind`. Values that cannot be normalized remain in `fuelTypeRaw`, `transmissionRaw`, `drivetrainRaw` or `displacementCcRaw` and create warnings.

The server loads `sourceIds` from its own active source registry. It blocks commit unless every source is `AUTHORIZED` and has a named license and license URL; client fields cannot upgrade a source's reuse permission. `REFERENCE_ONLY` sources can support provenance but cannot be bulk imported. The preview and commit endpoints have a process-local limit of 10 calls per admin per hour.

## Registered vehicle match and link

`GET /vehicles/:id/catalog-matches` returns candidates with `autoAssigned: false`, `requiresHumanConfirmation: true`, score, model/year and masked VIN. No reliable match is a supported outcome.

`PUT /vehicles/:id/catalog-link` requires `MANAGE` and accepts `{ "modelYearId": "<CUID>", "trimId": "<CUID>" }` (`trimId` optional). The selected year must be `MODEL_YEAR`, exactly equal the registered vehicle year, and the selected trim must belong to that model-year record. The operation stores the linking user/time/status and creates an audit entry.

## Errors

Errors use `{ "success": false, "error": { "code": "...", "message": "...", "details": [] }, "meta": { "requestId": "..." } }`.

| HTTP | Example codes | Meaning |
| --- | --- | --- |
| 401 | `AUTHENTICATION_REQUIRED` | Missing/invalid access token on protected route |
| 403 | `FORBIDDEN`, `CATALOG_REVIEW_SEPARATION_REQUIRED` | Role/permission denied or author attempted self-review |
| 404 | `CATALOG_BRAND_NOT_FOUND`, `CATALOG_MODEL_NOT_FOUND`, `CATALOG_VEHICLE_NOT_FOUND` | Missing or inactive catalog item |
| 409 | `CATALOG_SOURCE_EXISTS`, `CATALOG_ALIAS_COLLISION`, `CATALOG_REVIEW_NOT_PENDING` | Duplicate or invalid state transition |
| 422 | `VALIDATION_ERROR`, `CATALOG_SOURCE_NOT_FOUND`, `CATALOG_SOURCE_NOT_DECLARED`, `CATALOG_IMPORT_INVALID`, `CATALOG_YEAR_SEMANTICS_UNCONFIRMED`, `CATALOG_YEAR_MISMATCH`, `CATALOG_TRIM_MISMATCH` | Invalid payload, source or model-to-vehicle relation |
| 429 | `RATE_LIMITED` | Import preview/commit limit exceeded |

Swagger UI is at `/docs`; its OpenAPI JSON is at `/docs.json` and publishes the same paths and security rules.
