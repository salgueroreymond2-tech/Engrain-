# NHTSA vPIC VIN decoding in ENGRAIN

## Why this provider

Egobytes' paid Costa Rican report implementation already exists in the backend and owner vehicle screen. It is currently not configured in this environment: `EGOBYTES_ENABLED`, `EGOBYTES_API_KEY`, `EGOBYTES_REPORT_ENCRYPTION_KEY`, and Supabase private storage credentials are absent. Its real endpoint and credentials could therefore not be verified here. Do not use a production Egobytes credit just to test this integration.

ENGRAIN adds the public NHTSA Product Information Catalog Vehicle (vPIC) API as a narrow, no-key VIN decoding source. Its official API documentation says the dataset is populated from manufacturer submissions and supports extended VIN decoding; it applies automated traffic controls. The decode endpoint used is:

`GET https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/{VIN}?format=json&modelyear={year}`

No API key is sent. The backend uses a 10-second timeout and extracts only a whitelist of fields (make, model, model year, body class, manufacturer, engine, fuel and plant country). The user's VIN and vehicle year are sent only after an explicit button click by an authenticated user with OWNER/MANAGE access to that vehicle. The VIN is hashed in the audit record; neither the full VIN nor the provider payload is written to logs.

## Backend and UI

- Route: `POST /api/v1/vehicles/:id/vin-decode`, body `{}`.
- The route reads the saved VIN and year; rejects missing or invalid VINs; checks vehicle MANAGE access; rate limits external requests; and handles timeout, provider HTTP errors, invalid JSON, partial results, and no-data results.
- The owner vehicle detail page shows a separate **Decodificación del VIN** panel. It displays only data returned by NHTSA, source, query timestamp, loading/error/no-data states, and limitations.
- This call is not a legal or mechanical certification and does not return Costa Rican ownership, registry, accident, tax, marchamo, inspection, fine or maintenance history. Coverage for vehicles sold or configured outside NHTSA's manufacturer-reporting scope may be incomplete; this is an inference from the dataset's stated source.
- Egobytes remains available as a separate explicitly paid report integration when its credentials, permitted use, and private storage are configured. It is not treated as verified by the presence of code.

## Reproduce a real provider call

From the repository root:

```powershell
npm --prefix backend run build
node backend/scripts/verify-vpic-live.cjs
```

The script uses NHTSA's published partial VIN example `5UXWX7C5*BA` and year 2011, not any user's vehicle. NHTSA permits partial VIN decoding. The application endpoint itself requires a valid 17-character VIN from the authorized vehicle record. The script prints only the normalized provider fields and a live-call flag; it sends no personal data and uses no secret.

### Live call evidence (2026-12-07)

`npm --prefix backend run verify:vpic-live` completed against the public NHTSA endpoint. The response was HTTP-successful and normalized as `PARTIAL`: make BMW, model X3, model year 2011, SUV, six cylinders, 3.0 L, gasoline, plant country Germany. NHTSA returned error code `6` (`Incomplete VIN`), as expected for its published partial-VIN example. This proves the provider was reached and parsed; it is not evidence that any particular Costa Rican vehicle will decode fully, nor does it verify the authenticated app endpoint against production data.

## Verification status

Unit and controller tests cover normalized success, partial decode, no data, timeout, HTTP error, malformed response, invalid stored VIN, strict request validation, and rejection without MANAGE access. Frontend tests cover the provider result, date/source display, disabled states, no-data, and errors. Record the live script's actual sanitized output and date in the PR description after running it; do not label a mock test as a real provider execution.
