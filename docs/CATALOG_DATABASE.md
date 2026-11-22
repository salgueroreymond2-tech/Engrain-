# Catalog database design

The vehicle catalog uses the project's existing PostgreSQL database on Supabase and Prisma ORM. It does not add a database engine. Migration: `backend/prisma/migrations/20261122060000_vehicle_catalog`.

| Prisma model | Main relation and invariant |
| --- | --- |
| `VehicleCatalogBrand` | Many models and aliases; optional confirmed origin country; unique slug and normalized name. |
| `VehicleCatalogModel` | Belongs to a brand; separates commercial name and registral style; segment, body, market status, source, and manual-review metadata. |
| `VehicleGeneration` | Belongs to model; optional start/end years and source. |
| `VehicleModelYear` | Belongs to model and optional generation; `yearKind` distinguishes confirmed model year from registral/reported/unknown year. |
| `VehicleTrim` | Model/year/generation plus optional engine, CC, fuel, transmission, drivetrain, body and horsepower; raw source values are kept. |
| `VehicleSpecification` | Text or numeric value with unit/source; a check constraint requires exactly one parent (trim or model year). |
| `VehicleImage` | Optional brand/model/generation/year/trim links, URL, author, source and license. Public reads exclude `UNKNOWN` license. |
| `VehicleCatalogSource` | Publisher, source URL, access date, version, reuse permission and license evidence. Bulk import uses this server record, not client claims. |
| `VehicleBrandAlias`, `VehicleModelAlias` | Normalized search aliases with source; model aliases are scoped to the brand. |
| `VehicleCatalogImport` | Format/version/source IDs, input hash, row counts, validation and administrator; original CSV is not retained. |
| `Vehicle` | Optional confirmed catalog year/trim reference, status, actor and timestamp. Similarity search never writes this relation. |

Unique indexes guard normalized names and aliases. Migration checks guard generation year order, single default image per model and exactly one specification parent. Application services also check active/authorized sources, alias conflicts and that a selected trim belongs to the selected model year. See `CATALOG_COVERAGE.md` for seed scope and source restrictions.
