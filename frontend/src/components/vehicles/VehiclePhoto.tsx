import React, { useEffect, useState } from 'react';
import type { Vehicle } from '../../types/vehicle';
import { vehicleService } from '../../services/vehicleService';
import { catalogService, type CatalogVehicleImage } from '../../services/catalogService';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { cn } from '../../lib/cn';
import { MaterialSymbol } from '../ui/MaterialSymbol';

interface VehiclePhotoProps {
  vehicle: Vehicle;
  className?: string;
  imageClassName?: string;
}

export const VehiclePhoto: React.FC<VehiclePhotoProps> = ({ vehicle, className, imageClassName }) => {
  const [src, setSrc] = useState<string | null>(vehicle.photoDataUrl || vehicle.catalogPhoto?.url || null);
  const [catalogImage, setCatalogImage] = useState<CatalogVehicleImage | null>(null);

  useEffect(() => {
    let active = true;
    const loadExactCatalogImage = () => {
      if (!vehicle.catalogTrimId && !vehicle.catalogModelYearId) return;
      const exactYearOrTrimId = vehicle.catalogTrimId || vehicle.catalogModelYearId!;
      catalogService.getImages(exactYearOrTrimId).then((images) => {
        if (!active) return;
        const exact = images.find((image) => Boolean(vehicle.catalogTrimId && image.trimId === vehicle.catalogTrimId) || Boolean(vehicle.catalogModelYearId && image.modelYearId === vehicle.catalogModelYearId));
        if (exact) { setCatalogImage(exact); setSrc(exact.url); }
      }).catch(() => undefined);
    };

    setCatalogImage(null);
    setSrc(vehicle.photoDataUrl || vehicle.catalogPhoto?.url || null);
    if (!vehicle.photoDataUrl && !isExplicitDemoMode()) {
      if (vehicle.hasPhoto) {
        vehicleService.getPhotoUrl(vehicle.id)
          .then((url) => { if (active) setSrc(url); })
          .catch(() => { if (active) { setSrc(vehicle.catalogPhoto?.url || null); loadExactCatalogImage(); } });
      } else if (!vehicle.catalogPhoto) {
        loadExactCatalogImage();
      }
    }
    return () => { active = false; };
  }, [vehicle.id, vehicle.hasPhoto, vehicle.photoDataUrl, vehicle.catalogPhoto?.url, vehicle.catalogModelYearId, vehicle.catalogTrimId]);

  return (
    <div className={cn('relative overflow-hidden rounded-2xl bg-carbon-900 border border-graphite-700/60', className)}>
      {src ? (
        <img src={src} alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`} className={cn('h-full w-full object-cover', imageClassName)} loading="lazy" onError={() => setSrc(null)} />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-graphite-500" aria-label="No hay una fotografía personal del vehículo">
          <MaterialSymbol name="directions_car" className="text-5xl" />
          <span className="text-[10px] font-medium uppercase tracking-widest">Sin fotografía</span>
        </div>
      )}
      {(vehicle.hasPhoto || vehicle.photoDataUrl || catalogImage || vehicle.catalogPhoto) && (
        <div className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-x-1.5 gap-y-0.5 rounded-lg bg-carbon-950/95 px-2.5 py-1 text-[10px] font-medium text-platinum">
          {vehicle.catalogPhoto && !vehicle.photoDataUrl && !vehicle.hasPhoto ? <>
            <a href={vehicle.catalogPhoto.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">Imagen ilustrativa · {vehicle.catalogPhoto.author}</a>
            <a href={vehicle.catalogPhoto.licenseUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">{vehicle.catalogPhoto.license}</a>
          </> : catalogImage && !vehicle.photoDataUrl ? <span title={`Referencia del catálogo · licencia ${catalogImage.license}${catalogImage.author ? ` · ${catalogImage.author}` : ''}`}>Referencia · {catalogImage.license}</span> : <span>Foto del propietario</span>}
        </div>
      )}
    </div>
  );
};
