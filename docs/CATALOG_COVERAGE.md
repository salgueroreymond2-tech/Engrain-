# Costa Rica vehicle catalog coverage

Source review date: November 21, 2026. This document describes the demonstration seed; it is not an exhaustive market survey.

## Seed sample

The seed defines 8 brands (Toyota, BYD, Honda, Kia, Chery, Geely, Suzuki and Nissan), 90 model entries (21 Toyota, 8 current BYD plus historical Song Pro EVGL, and current model names manually checked on six more local importer sites), 24 model-year relations, 6 trims (5 hybrid and 1 electric), 16 historical specification values, 6 body types, and 9 fuel categories. It includes Corolla records reported for 2002 and 2023, BYD Song Pro EVGL for 2022, and current-market names from local importer pages. MOPT years use `SOURCE_REPORTED`, not confirmed model-year semantics. Only the Toyota models have curated current model-year records; other new-market names do not receive years or specifications unless the source confirms them. No confirmed generations, aliases, images, logos or motorcycles are in the demo data.

Aggregate counts were verified in Supabase after applying the migration and expanded seed: 9 source records, 8 brands, 90 models, 24 model-year rows, 6 trims, 16 specifications, 6 body types, 9 fuel types and 0 images. This is not national fleet coverage; the project does not claim to cover every vehicle sold or circulating in Costa Rica.

## Sources and permissions

| Source | Seed use | Reuse status |
| --- | --- | --- |
| [AutoHacienda](https://serviciosnet.hacienda.go.cr/autohacienda/) | Official reference for vehicle consultation/valuation | No public catalog API or catalog reuse license confirmed; no automated import |
| [MOPT vehicle registry dataset](https://repositorio.mopt.go.cr/server/api/core/bitstreams/2133afe0-604e-4a79-b8e9-6af4c642084a/content) | A few manually curated registral facts for Corolla and BYD Song Pro EVGL | Dataset-specific reuse license not confirmed; recorded as `UNKNOWN`; bulk import blocked |
| [Executive Decree 40199 / open data](https://repositorio.mopt.go.cr/items/d247c108-5826-424b-a0cd-57dcd9500840) | General Costa Rica open-data policy context | Does not alone establish permission for this particular MOPT item or commercial/bulk reuse |
| [Toyota Costa Rica](https://www.toyotacr.com/) | Manually checked model names and local offer | `REFERENCE_ONLY`; no images, logos, commercial prose or bulk technical data copied |
| [BYD Costa Rica](https://bydautocr.com/precios-nuevos/) | Manually checked model names in the local offer | `REFERENCE_ONLY`; no images, logos, commercial prose or technical specifications copied |
| [Honda Costa Rica](https://appweb.hondacostarica.com/) | Names shown on the current local-vehicle page | `REFERENCE_ONLY`; names only, no year/specification or imagery copied |
| [Kia Costa Rica](https://kia.cr/nuestros-modelos/) | Names shown on the current local models page | `REFERENCE_ONLY`; names only, no technical catalog or imagery copied |
| [Chery Costa Rica](https://www.cherycr.com/) | Names shown by the local importer | `REFERENCE_ONLY`; names only, no technical catalog or imagery copied |
| [Geely Costa Rica](https://www.geely.cr/) | Names shown by the local importer | `REFERENCE_ONLY`; names only, no technical catalog or imagery copied |
| [Suzuki Costa Rica](https://www.suzuki.cr/) | Names shown by the local importer | `REFERENCE_ONLY`; names only, no technical catalog or imagery copied |
| [Nissan Costa Rica](https://www.nissancr.com/) | Names shown by the local importer | `REFERENCE_ONLY`; names only, no technical catalog or imagery copied |

Commercial sites were used as manual verification references; no scraping is implemented. Public availability or general open-data policy is not treated as a substitute for rights to reuse a specific dataset. The importer accepts only registered, active `AUTHORIZED` sources with named license and license URL.

## Coverage gaps

- More local brands/importers, including other Chinese makers, supported by evidence of Costa Rican market presence.
- Discontinued, imported used and older circulating models; confirmed generations, styles, years and trims.
- A verified reuse license for the MOPT dataset or an authorized AutoHacienda API/feed.
- More aliases and technical configurations from approved sources.
- Images only when a compatible license and author attribution are documented.
- Motorcycles as a separately scoped later expansion.
- Apply migration and seed in Supabase, then verify actual database counts before describing a deployed catalog snapshot.

The references document provenance; they are not a legal conclusion. Further reuse requires review of source terms and applicable licensing.
