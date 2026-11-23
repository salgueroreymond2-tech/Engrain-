import { apiClient } from '../lib/api-client';

export interface CatalogBrand {
  id: string;
  name: string;
  countryOfOrigin?: string | null;
}

export interface CatalogModel {
  id: string;
  name: string;
  registralStyle?: string | null;
  modelYears?: CatalogYear[];
}

export interface CatalogYear {
  id: string;
  year: number;
  yearKind?: string;
  generation?: { id: string; name: string } | null;
}

export interface CatalogTrim {
  id: string;
  name: string;
  modelYear?: { id: string; year: number };
  generation?: { id: string; name: string } | null;
}

export interface CatalogVehicleImage {
  id: string;
  url: string;
  license: string;
  author?: string | null;
  sourceUrl?: string | null;
  licenseUrl?: string | null;
  isDefault: boolean;
  generationId?: string | null;
  modelYearId?: string | null;
  trimId?: string | null;
}

export const catalogService = {
  async getBrands() {
    const result = await apiClient<{ brands: CatalogBrand[] }>('/catalog/brands', { params: { limit: 100, offset: 0 } });
    return result.brands;
  },

  async getModels(brandId: string) {
    const result = await apiClient<{ models: CatalogModel[] }>(`/catalog/brands/${brandId}/models`, { params: { limit: 100, offset: 0 } });
    return result.models;
  },

  async getYears(modelId: string) {
    const result = await apiClient<{ years: CatalogYear[] }>(`/catalog/models/${modelId}/years`);
    return result.years;
  },

  async getTrims(modelId: string, year: number) {
    const result = await apiClient<{ trims: CatalogTrim[] }>(`/catalog/models/${modelId}/trims`, { params: { year } });
    return result.trims;
  },

  async getImages(catalogYearOrTrimId: string) {
    const result = await apiClient<{ images: CatalogVehicleImage[] }>(`/catalog/vehicles/${catalogYearOrTrimId}/images`);
    return result.images;
  },
};
