import type { RequestHandler } from "express";

import { asyncHandler } from "../../shared/utils/async-handler";
import { catalogImportService } from "./catalog-import.service";
import { catalogService } from "./catalog.service";

const query = (response: Parameters<RequestHandler>[1]) => response.locals.validatedQuery as Record<string, unknown>;

export const listCatalogBrands: RequestHandler = asyncHandler(async (_request, response) => {
  const result = await catalogService.listBrands(query(response) as never);
  response.status(200).json({ success: true, data: result });
});

export const listCatalogBrandModels: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const result = await catalogService.listModelsByBrand(id, query(response) as never);
  response.status(200).json({ success: true, data: result });
});

export const getCatalogModel: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const model = await catalogService.getModel(id);
  response.status(200).json({ success: true, data: { model } });
});

export const listCatalogModelYears: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const years = await catalogService.listYears(id);
  response.status(200).json({ success: true, data: { years } });
});

export const listCatalogModelTrims: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const year = (query(response).year as number | undefined);
  const trims = await catalogService.listTrims(id, year);
  response.status(200).json({ success: true, data: { trims } });
});

export const searchCatalog: RequestHandler = asyncHandler(async (_request, response) => {
  const result = await catalogService.search(query(response));
  response.status(200).json({ success: true, data: result });
});

export const getCatalogVehicleSpecifications: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const specifications = await catalogService.getVehicleSpecifications(id);
  response.status(200).json({ success: true, data: { specifications } });
});

export const getCatalogVehicleImages: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const images = await catalogService.getVehicleImages(id);
  response.status(200).json({ success: true, data: { images } });
});

export const createCatalogSource: RequestHandler = asyncHandler(async (request, response) => {
  const source = await catalogImportService.createSource(response.locals.auth!, request.body);
  response.status(201).json({ success: true, data: { source } });
});

export const listCatalogSources: RequestHandler = asyncHandler(async (_request, response) => {
  const sources = await catalogImportService.listSources();
  response.status(200).json({ success: true, data: { sources } });
});

export const previewCatalogImport: RequestHandler = asyncHandler(async (request, response) => {
  const result = await catalogImportService.preview(response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: result });
});

export const commitCatalogImport: RequestHandler = asyncHandler(async (request, response) => {
  const result = await catalogImportService.commit(response.locals.auth!, request.body, response.locals.requestId);
  response.status(201).json({ success: true, data: result });
});

export const listCatalogImports: RequestHandler = asyncHandler(async (_request, response) => {
  const values = query(response);
  const result = await catalogImportService.listImports(values.limit as number, values.offset as number);
  response.status(200).json({ success: true, data: result });
});

export const getCatalogImport: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const record = await catalogImportService.getImport(id);
  response.status(200).json({ success: true, data: { import: record } });
});

export const createManualCatalogModel: RequestHandler = asyncHandler(async (request, response) => {
  const model = await catalogService.createManualModel(response.locals.auth!, request.body, response.locals.requestId);
  response.status(202).json({ success: true, data: { model } });
});

export const reviewManualCatalogModel: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const model = await catalogService.reviewManualModel(response.locals.auth!, id, request.body, response.locals.requestId);
  response.status(200).json({ success: true, data: { model } });
});

export const matchRegisteredVehicleToCatalog: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const result = await catalogService.matchRegisteredVehicle(id, response.locals.auth!);
  response.status(200).json({ success: true, data: result });
});

export const linkRegisteredVehicleToCatalog: RequestHandler = asyncHandler(async (request, response) => {
  const { id } = request.params as { id: string };
  const vehicle = await catalogService.linkRegisteredVehicle(id, response.locals.auth!, request.body, response.locals.requestId);
  response.status(200).json({ success: true, data: { vehicle } });
});
