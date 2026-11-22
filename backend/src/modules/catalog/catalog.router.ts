import { Router } from "express";

import { authenticate, authorize } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { catalogImportRateLimit } from "./catalog-import-rate-limit";
import {
  commitCatalogImport,
  createCatalogSource,
  createManualCatalogModel,
  getCatalogImport,
  getCatalogModel,
  getCatalogVehicleImages,
  getCatalogVehicleSpecifications,
  listCatalogBrandModels,
  listCatalogBrands,
  listCatalogImports,
  listCatalogModelTrims,
  listCatalogModelYears,
  listCatalogSources,
  linkRegisteredVehicleToCatalog,
  matchRegisteredVehicleToCatalog,
  previewCatalogImport,
  reviewManualCatalogModel,
  searchCatalog
} from "./catalog.controller";
import {
  catalogImportRequestSchema,
  catalogModelIdParamsSchema,
  catalogReviewSchema,
  catalogSearchQuerySchema,
  catalogVehicleLinkSchema,
  createCatalogModelSchema,
  createCatalogSourceSchema,
  listCatalogQuerySchema
} from "./catalog-import.schemas";

export const catalogRouter = Router();

catalogRouter.get("/brands", validate(listCatalogQuerySchema, "query"), listCatalogBrands);
catalogRouter.get("/brands/:id/models", validate(catalogModelIdParamsSchema, "params"), validate(listCatalogQuerySchema, "query"), listCatalogBrandModels);
catalogRouter.get("/models/:id", validate(catalogModelIdParamsSchema, "params"), getCatalogModel);
catalogRouter.get("/models/:id/years", validate(catalogModelIdParamsSchema, "params"), listCatalogModelYears);
catalogRouter.get("/models/:id/trims", validate(catalogModelIdParamsSchema, "params"), validate(listCatalogQuerySchema, "query"), listCatalogModelTrims);
catalogRouter.get("/search", validate(catalogSearchQuerySchema, "query"), searchCatalog);
catalogRouter.get("/vehicles/:id/specifications", validate(catalogModelIdParamsSchema, "params"), getCatalogVehicleSpecifications);
catalogRouter.get("/vehicles/:id/images", validate(catalogModelIdParamsSchema, "params"), getCatalogVehicleImages);

const adminRouter = Router();
adminRouter.use(authenticate, authorize("SUPER_ADMIN"));
adminRouter.get("/sources", listCatalogSources);
adminRouter.post("/sources", validate(createCatalogSourceSchema), createCatalogSource);
adminRouter.post("/imports/preview", catalogImportRateLimit, validate(catalogImportRequestSchema), previewCatalogImport);
adminRouter.post("/imports", catalogImportRateLimit, validate(catalogImportRequestSchema), commitCatalogImport);
adminRouter.get("/imports", validate(listCatalogQuerySchema, "query"), listCatalogImports);
adminRouter.get("/imports/:id", validate(catalogModelIdParamsSchema, "params"), getCatalogImport);
adminRouter.post("/models", validate(createCatalogModelSchema), createManualCatalogModel);
adminRouter.post("/models/:id/review", validate(catalogModelIdParamsSchema, "params"), validate(catalogReviewSchema), reviewManualCatalogModel);

catalogRouter.use("/admin", adminRouter);

export const catalogVehicleRouter = Router();
catalogVehicleRouter.use(authenticate);
catalogVehicleRouter.get("/:id/catalog-matches", validate(catalogModelIdParamsSchema, "params"), matchRegisteredVehicleToCatalog);
catalogVehicleRouter.put("/:id/catalog-link", validate(catalogModelIdParamsSchema, "params"), validate(catalogVehicleLinkSchema), linkRegisteredVehicleToCatalog);
