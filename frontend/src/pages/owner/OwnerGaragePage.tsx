import React, { useEffect, useMemo, useState } from 'react';
import { ContextualAgentPanel } from '../../components/ai/ContextualAgentPanel';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { vehicleService } from '../../services/vehicleService';
import type { Vehicle } from '../../types/vehicle';
import { PageLoading } from '../../components/ui/Loading';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useToast } from '../../hooks/useToast';
import { catalogService, type CatalogBrand, type CatalogModel, type CatalogTrim, type CatalogVehicleImage, type CatalogYear } from '../../services/catalogService';
import { VehiclePhoto } from '../../components/vehicles/VehiclePhoto';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { MaterialSymbol } from '../../components/ui/MaterialSymbol';

const COLORS = [
  { name: 'Blanco', value: '#F5F7F8' }, { name: 'Negro', value: '#20252A' }, { name: 'Gris', value: '#69747C' },
  { name: 'Plata', value: '#B7C0C5' }, { name: 'Rojo', value: '#C83D45' }, { name: 'Azul', value: '#2876B5' },
  { name: 'Verde', value: '#32846F' }, { name: 'Amarillo', value: '#E6C94F' }, { name: 'Naranja', value: '#D78335' },
  { name: 'Café', value: '#76533F' }, { name: 'Beige', value: '#C8BDA3' }, { name: 'Dorado', value: '#B69A56' },
  { name: 'Otro', value: 'linear-gradient(135deg, #A78BFA 0 50%, #55C8B8 50%)' },
];
const STEPS = ['Marca y modelo', 'Año y versión', 'Color y fotografía', 'Datos del vehículo', 'Confirmación'];

type VehicleDraft = {
  make: string; model: string; brandId: string; modelId: string; year: string; modelYearId: string; trimId: string;
  color: string; customColor: string; plate: string; vin: string; mileageKm: string;
};
const EMPTY_DRAFT: VehicleDraft = { make: '', model: '', brandId: '', modelId: '', year: '', modelYearId: '', trimId: '', color: '', customColor: '', plate: '', vin: '', mileageKm: '' };

const fileError = (file: File) => {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Usa una imagen JPG, PNG o WebP.';
  if (file.size > 10_000_000) return 'La fotografía debe pesar 10 MB o menos.';
  return '';
};

export const OwnerGaragePage: React.FC = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<VehicleDraft>(EMPTY_DRAFT);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [brands, setBrands] = useState<CatalogBrand[]>([]);
  const [brandsLoading, setBrandsLoading] = useState(true);
  const [brandsLoadAttempt, setBrandsLoadAttempt] = useState(0);
  const [brandSuggestionsOpen, setBrandSuggestionsOpen] = useState(false);
  const [brandActiveIndex, setBrandActiveIndex] = useState(-1);
  const [models, setModels] = useState<CatalogModel[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelSuggestionsOpen, setModelSuggestionsOpen] = useState(false);
  const [modelActiveIndex, setModelActiveIndex] = useState(-1);
  const [years, setYears] = useState<CatalogYear[]>([]);
  const [trims, setTrims] = useState<CatalogTrim[]>([]);
  const [catalogReferenceImage, setCatalogReferenceImage] = useState<CatalogVehicleImage | null>(null);
  const [manualEntry, setManualEntry] = useState(false);
  const [catalogWarning, setCatalogWarning] = useState('');
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [photoBusyId, setPhotoBusyId] = useState('');
  const [vehicleToRemove, setVehicleToRemove] = useState<Vehicle | null>(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [removeError, setRemoveError] = useState('');
  const { success, error: toastError } = useToast();
  const isDemo = isExplicitDemoMode();

  const refreshVehicles = async () => {
    setLoadError('');
    try { setVehicles(await vehicleService.getVehicles()); }
    catch (cause) { setLoadError(cause instanceof Error ? cause.message : 'No se pudo cargar el garaje.'); }
    finally { setIsLoading(false); }
  };

  useEffect(() => { void refreshVehicles(); }, []);
  useEffect(() => {
    let active = true;
    setBrandsLoading(true);
    setCatalogWarning('');
    catalogService.getBrands().then((result) => {
      if (!active) return;
      setBrands(result);
      if (result.length === 0) setCatalogWarning('El catálogo no tiene marcas disponibles. Puedes ingresar los datos manualmente.');
    }).catch((cause: unknown) => {
      if (!active) return;
      const detail = cause instanceof Error ? cause.message : '';
      setBrands([]);
      setCatalogWarning(`El catálogo no respondió${detail ? `: ${detail}` : '.'} Puedes reintentar o registrar marca y modelo manualmente.`);
    })
      .finally(() => { if (active) setBrandsLoading(false); });
    return () => { active = false; };
  }, [brandsLoadAttempt]);
  useEffect(() => {
    let active = true;
    if (!draft.brandId || manualEntry) { setModels([]); setModelsLoading(false); return () => { active = false; }; }
    setModelsLoading(true);
    catalogService.getModels(draft.brandId).then((result) => { if (active) setModels(result); })
      .catch(() => { if (active) { setModels([]); setCatalogWarning('No se pudieron consultar los modelos de esta marca. Puedes completar los datos manualmente.'); } })
      .finally(() => { if (active) setModelsLoading(false); });
    return () => { active = false; };
  }, [draft.brandId, manualEntry]);
  useEffect(() => {
    let active = true;
    if (!draft.modelId || manualEntry) { setYears([]); setTrims([]); return () => { active = false; }; }
    catalogService.getYears(draft.modelId).then((result) => { if (active) setYears(result); })
      .catch(() => { if (active) setCatalogWarning('No se pudieron consultar los años del modelo. Puedes ingresar el año manualmente.'); });
    return () => { active = false; };
  }, [draft.modelId, manualEntry]);
  useEffect(() => {
    let active = true;
    const year = Number(draft.year);
    if (!draft.modelId || !year || manualEntry) { setTrims([]); return () => { active = false; }; }
    catalogService.getTrims(draft.modelId, year).then((result) => { if (active) setTrims(result); })
      .catch(() => { if (active) setTrims([]); });
    return () => { active = false; };
  }, [draft.modelId, draft.year, manualEntry]);
  useEffect(() => {
    let active = true;
    setCatalogReferenceImage(null);
    const catalogTargetId = draft.trimId || draft.modelYearId;
    if (!catalogTargetId || manualEntry) return () => { active = false; };
    catalogService.getImages(catalogTargetId).then((images) => {
      if (!active) return;
      const exact = images.find((image) => Boolean(draft.trimId && image.trimId === draft.trimId) || Boolean(draft.modelYearId && image.modelYearId === draft.modelYearId));
      if (exact) setCatalogReferenceImage(exact);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [draft.modelYearId, draft.trimId, manualEntry]);
  useEffect(() => {
    if (!photo) { setPhotoPreview(''); return; }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const selectedBrand = useMemo(() => brands.find((brand) => brand.id === draft.brandId), [brands, draft.brandId]);
  const selectedModel = useMemo(() => models.find((model) => model.id === draft.modelId), [models, draft.modelId]);
  const brandQuery = draft.make.trim().toLocaleLowerCase('es');
  const modelQuery = draft.model.trim().toLocaleLowerCase('es');
  const filteredBrands = useMemo(() => brandQuery ? brands.filter((brand) => brand.name.toLocaleLowerCase('es').startsWith(brandQuery)).slice(0, 8) : [], [brandQuery, brands]);
  const filteredModels = useMemo(() => modelQuery ? models.filter((model) => model.name.toLocaleLowerCase('es').startsWith(modelQuery)).slice(0, 8) : [], [modelQuery, models]);
  const selectedYear = useMemo(() => years.find((modelYear) => modelYear.id === draft.modelYearId), [years, draft.modelYearId]);
  const selectableYears = useMemo(() => years.filter((modelYear) => modelYear.yearKind === 'MODEL_YEAR'), [years]);
  const selectedTrim = useMemo(() => trims.find((trim) => trim.id === draft.trimId), [trims, draft.trimId]);

  const setField = <K extends keyof VehicleDraft>(field: K, value: VehicleDraft[K]) => setDraft((current) => ({ ...current, [field]: value }));
  const chooseBrand = (brand: CatalogBrand) => {
    setDraft((current) => ({ ...current, brandId: brand.id, make: brand.name, modelId: '', model: '', year: '', modelYearId: '', trimId: '' }));
    setBrandSuggestionsOpen(false);
    setBrandActiveIndex(-1);
    setModelSuggestionsOpen(false);
  };
  const chooseModel = (model: CatalogModel) => {
    setDraft((current) => ({ ...current, modelId: model.id, model: model.name, year: '', modelYearId: '', trimId: '' }));
    setModelSuggestionsOpen(false);
    setModelActiveIndex(-1);
  };
  const handleSuggestionKeyDown = <T extends { id: string }>(event: React.KeyboardEvent<HTMLInputElement>, options: T[], activeIndex: number, setActiveIndex: React.Dispatch<React.SetStateAction<number>>, choose: (option: T) => void, close: () => void) => {
    if (!options.length) {
      if (event.key === 'Escape') close();
      return;
    }
    if (event.key === 'ArrowDown') { event.preventDefault(); setActiveIndex((index) => Math.min(index + 1, options.length - 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActiveIndex((index) => Math.max(index - 1, 0)); }
    else if (event.key === 'Enter' && activeIndex >= 0) { event.preventDefault(); choose(options[activeIndex]); }
    else if (event.key === 'Escape') close();
  };
  const resetForm = () => { setDraft(EMPTY_DRAFT); setPhoto(null); setFormError(''); setStep(1); setManualEntry(false); setBrandSuggestionsOpen(false); setModelSuggestionsOpen(false); setBrandActiveIndex(-1); setModelActiveIndex(-1); };
  const openForm = () => { resetForm(); setIsModalOpen(true); };
  const choosePhoto = (file: File | undefined) => {
    if (!file) return;
    const problem = fileError(file);
    if (problem) { toastError('Fotografía no válida', problem); return; }
    setPhoto(file);
  };

  const validateStep = () => {
    setFormError('');
    if (step === 1 && (!draft.make.trim() || !draft.model.trim())) return 'Indica la marca y el modelo.';
    if (step === 1 && !manualEntry && brands.length > 0 && !draft.brandId) return 'Elige una marca de las sugerencias del cat\u00e1logo.';
    if (step === 2) {
      const year = Number(draft.year);
      if (!Number.isInteger(year) || year < 1886 || year > new Date().getFullYear() + 1) return 'Ingresa un año válido.';
      if (draft.modelYearId && selectedYear && selectedYear.year !== year) return 'El año seleccionado no coincide con el año del catálogo.';
    }
    if (step === 4) {
      if (!draft.plate.trim()) return 'Ingresa la placa del vehículo.';
      if (draft.vin.trim() && !/^[A-HJ-NPR-Z0-9]{17}$/i.test(draft.vin.trim())) return 'El VIN debe tener 17 caracteres válidos.';
      if (!Number.isInteger(Number(draft.mileageKm)) || Number(draft.mileageKm) < 0 || Number(draft.mileageKm) > 5_000_000) return 'Ingresa un kilometraje válido.';
    }
    if (step === 5 && (!draft.color.trim() || (draft.color === 'Otro' && !draft.customColor.trim()))) return 'Selecciona o describe el color exterior.';
    return '';
  };

  const handleNext = () => {
    const issue = validateStep();
    if (issue) { setFormError(issue); return; }
    setStep((current) => Math.min(5, current + 1));
  };

  const handleSubmit = async () => {
    const issue = validateStep();
    if (issue) { setFormError(issue); return; }
    setIsSaving(true);
    setFormError('');
    try {
      const created = await vehicleService.createVehicle({
        make: draft.make.trim(), model: draft.model.trim(), year: Number(draft.year), vin: draft.vin.trim().toUpperCase() || undefined,
        plate: draft.plate.trim() || undefined, mileageKm: Number(draft.mileageKm), exteriorColor: draft.color === 'Otro' ? draft.customColor.trim() : draft.color,
        dataSource: 'MANUAL', catalogModelYearId: manualEntry ? undefined : draft.modelYearId || undefined,
        catalogTrimId: manualEntry ? undefined : draft.trimId || undefined,
      });
      let saved = created;
      if (photo) {
        try {
          await vehicleService.uploadPhoto(created.id, photo);
          saved = { ...created, hasPhoto: true, photoDataUrl: isDemo ? await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(); reader.onerror = () => reject(); reader.readAsDataURL(photo); }) : undefined };
        } catch (photoError) {
          toastError('Vehículo registrado; foto pendiente', photoError instanceof Error ? photoError.message : 'No se pudo guardar la fotografía. Puedes reintentar desde el garaje.');
        }
      }
      setVehicles((current) => [saved, ...current.filter((vehicle) => vehicle.id !== saved.id)]);
      setIsModalOpen(false);
      resetForm();
      success('Vehículo registrado', 'El registro quedó asociado a tu cuenta. Esto no constituye una verificación legal de propiedad.');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'No se pudo registrar el vehículo.';
      setFormError(message);
      toastError('No se pudo guardar', message);
    } finally { setIsSaving(false); }
  };

  const handlePhotoChange = async (vehicleId: string, file: File | undefined) => {
    if (!file) return;
    const problem = fileError(file);
    if (problem) { toastError('Fotografía no válida', problem); return; }
    setPhotoBusyId(vehicleId);
    try {
      await vehicleService.uploadPhoto(vehicleId, file);
      let dataUrl: string | undefined;
      if (isDemo) dataUrl = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(); reader.onerror = () => reject(); reader.readAsDataURL(file); });
      setVehicles((current) => current.map((vehicle) => vehicle.id === vehicleId ? { ...vehicle, hasPhoto: true, photoDataUrl: dataUrl, photoUploadedAt: new Date().toISOString() } : vehicle));
      success('Fotografía actualizada', 'La imagen del vehículo quedó guardada.');
    } catch (cause) { toastError('No se pudo guardar la foto', cause instanceof Error ? cause.message : 'Intenta nuevamente.'); }
    finally { setPhotoBusyId(''); }
  };

  const handlePhotoDelete = async (vehicle: Vehicle) => {
    if (!window.confirm(`¿Eliminar la fotografía de ${vehicle.year} ${vehicle.make} ${vehicle.model}?`)) return;
    setPhotoBusyId(vehicle.id);
    try {
      await vehicleService.deletePhoto(vehicle.id);
      setVehicles((current) => current.map((item) => item.id === vehicle.id ? { ...item, hasPhoto: false, photoDataUrl: undefined, photoUploadedAt: undefined } : item));
      success('Fotografía eliminada', 'La ficha conserva sus demás datos.');
    } catch (cause) { toastError('No se pudo eliminar', cause instanceof Error ? cause.message : 'Intenta nuevamente.'); }
    finally { setPhotoBusyId(''); }
  };

  const handleRemoveVehicle = async () => {
    if (!vehicleToRemove || isRemoving) return;
    setIsRemoving(true);
    setRemoveError('');
    try {
      await vehicleService.deleteVehicle(vehicleToRemove.id);
      setVehicles((current) => current.filter((vehicle) => vehicle.id !== vehicleToRemove.id));
      setVehicleToRemove(null);
      success('Vehículo archivado', 'Ya no aparece en el garaje. Su historial se conserva.');
    } catch (cause) {
      setRemoveError(cause instanceof Error ? cause.message : 'No se pudo archivar el vehículo.');
    } finally { setIsRemoving(false); }
  };

  if (isLoading) return <PageLoading message="Cargando tu garaje digital..." />;

  return (
    <div className="space-y-6">
      <PageHeader title="Mi garaje" description="Tus vehículos y su información documentada, en un solo lugar." actions={<Button size="sm" variant="primary" leftIcon={<MaterialSymbol name="add" />} onClick={openForm}>Registrar vehículo</Button>} />
      {!isLoading && vehicles[0] && <ContextualAgentPanel module="garage" vehicleId={vehicles[0].id} revisionKey={vehicles[0].updatedAt} onMileageRecorded={refreshVehicles} />}
      {isDemo && <p className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-xs text-warning">Modo demostración: los registros de esta sesión se guardan en este navegador.</p>}
      {loadError && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"><span>{loadError}</span><Button size="sm" variant="outline" onClick={() => { setIsLoading(true); void refreshVehicles(); }}>Reintentar</Button></div>}

      {!loadError && vehicles.length === 0 && (
        <Card className="border-dashed"><CardContent className="flex flex-col items-center py-14 text-center">
          <div className="mb-4 rounded-2xl border border-graphite-600 bg-carbon-900 p-4 text-primary"><MaterialSymbol name="add" className="text-3xl" /></div>
          <h2 className="font-display text-xl font-bold text-platinum">Agrega tu primer vehículo</h2>
          <p className="mt-2 max-w-md text-sm text-graphite-400">Completa su ficha para organizar mantenimientos, diagnósticos y el pasaporte digital.</p>
          <Button className="mt-5" onClick={openForm}>Registrar vehículo</Button>
        </CardContent></Card>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {vehicles.map((vehicle) => (
          <Card key={vehicle.id} className="overflow-hidden transition-colors hover:border-primary/40">
            <VehiclePhoto vehicle={vehicle} className="mx-4 mt-4 h-48" imageClassName="object-contain p-2" />
            <CardHeader className="items-start pb-3">
              <div><CardTitle className="text-lg">{vehicle.year} {vehicle.make}</CardTitle><p className="mt-1 text-sm font-medium text-graphite-300">{vehicle.model}</p></div>
              <Badge variant={vehicle.status === 'ACTIVE' ? 'success' : 'default'} size="sm" dot>{vehicle.status === 'ACTIVE' ? 'Activo' : vehicle.status}</Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-carbon-900 p-3"><p className="text-graphite-400">Placa</p><p className="mt-1 truncate font-mono font-semibold text-platinum">{vehicle.plate || 'No indicada'}</p></div>
                <div className="rounded-xl bg-carbon-900 p-3"><p className="text-graphite-400">Kilometraje</p><p className="mt-1 flex items-center gap-1 font-mono font-semibold text-platinum"><MaterialSymbol name="speed" className="text-base text-primary" />{vehicle.mileageKm.toLocaleString()} km</p></div>
                <div className="rounded-xl bg-carbon-900 p-3"><p className="text-graphite-400">Color exterior</p><p className="mt-1 flex items-center gap-2 font-medium text-platinum"><span className="h-3.5 w-3.5 rounded-full border border-white/30" style={{ background: vehicle.exteriorColor || '#34454D' }} />{vehicle.exteriorColor || 'No indicado'}</p></div>
                <div className="rounded-xl bg-carbon-900 p-3"><p className="text-graphite-400">Fuente</p><p className="mt-1 font-medium text-platinum">{vehicle.dataSource === 'MANUAL' ? 'Declarado' : vehicle.dataSource}</p></div>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-graphite-700/60 pt-3">
                <div className="flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-graphite-300 hover:bg-graphite-800 hover:text-platinum" htmlFor={`photo-${vehicle.id}`}>
                    <MaterialSymbol name="photo_camera" className="text-base" />{photoBusyId === vehicle.id ? 'Guardando…' : vehicle.hasPhoto ? 'Cambiar foto' : 'Añadir foto'}
                  </label>
                  <input id={`photo-${vehicle.id}`} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={photoBusyId === vehicle.id} onChange={(event) => { void handlePhotoChange(vehicle.id, event.target.files?.[0]); event.currentTarget.value = ''; }} />
                  {vehicle.hasPhoto && <button type="button" disabled={photoBusyId === vehicle.id} onClick={() => void handlePhotoDelete(vehicle)} aria-label={`Eliminar foto de ${vehicle.make} ${vehicle.model}`} className="rounded-lg p-2 text-graphite-400 hover:bg-error/10 hover:text-error disabled:opacity-50"><MaterialSymbol name="delete" className="text-base" /></button>}
                </div>
                <Link to={`/owner/vehicles/${vehicle.id}`}><Button variant="ghost" size="sm" rightIcon={<MaterialSymbol name="arrow_forward" className="text-base" />}>Expediente</Button></Link>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Link to="/owner/passport" className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"><MaterialSymbol name="verified_user" className="text-base" />Pasaporte digital</Link>
                <button type="button" onClick={() => { setRemoveError(''); setVehicleToRemove(vehicle); }} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-error hover:bg-error/10" aria-label={`Eliminar vehículo ${vehicle.year} ${vehicle.make} ${vehicle.model}`}><MaterialSymbol name="delete" className="text-base" />Eliminar vehículo</button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal isOpen={Boolean(vehicleToRemove)} onClose={() => { if (!isRemoving) { setVehicleToRemove(null); setRemoveError(''); } }} title="Eliminar vehículo del garaje" size="sm" footer={(
        <><Button variant="ghost" disabled={isRemoving} onClick={() => setVehicleToRemove(null)}>Cancelar</Button><Button variant="danger" isLoading={isRemoving} onClick={() => void handleRemoveVehicle()}>Archivar vehículo</Button></>
      )}>
        <p>Se archivará <strong>{vehicleToRemove?.year} {vehicleToRemove?.make} {vehicleToRemove?.model}</strong> y dejará de aparecer en los listados de quienes tienen acceso. Su historial se conservará.</p>
        <p className="mt-3">Los enlaces de pasaporte existentes no se revocan automáticamente. Si querés dejar de compartirlos, revocalos desde Pasaporte digital antes de continuar.</p>
        {removeError && <p role="alert" className="mt-3 rounded-lg border border-error/30 bg-error/10 p-3 text-error">{removeError}</p>}
      </Modal>

      <Modal isOpen={isModalOpen} onClose={() => { if (!isSaving) { setIsModalOpen(false); resetForm(); } }} title="Registrar vehículo" description="Completa la ficha en cinco pasos. El registro no verifica la titularidad legal." size="lg" footer={(
        <div className="flex w-full items-center justify-between gap-3">
          <Button variant="ghost" size="sm" disabled={step === 1 || isSaving} onClick={() => { setFormError(''); setStep((current) => Math.max(1, current - 1)); }}>Atrás</Button>
          <span className="text-xs text-graphite-400">Paso {step} de 5</span>
          {step < 5 ? <Button size="sm" onClick={handleNext}>Continuar</Button> : <Button size="sm" isLoading={isSaving} onClick={() => void handleSubmit()} leftIcon={!isSaving ? <MaterialSymbol name="check" /> : undefined}>Guardar vehículo</Button>}
        </div>
      )}>
        <div className="space-y-5">
          <div className="flex gap-1.5" aria-label={`Paso ${step} de 5`}>{STEPS.map((label, index) => <span key={label} title={label} className={`h-1.5 flex-1 rounded-full ${index < step ? 'bg-primary' : 'bg-graphite-700'}`} />)}</div>
          {formError && <p role="alert" className="rounded-lg border border-error/30 bg-error/10 px-3 py-2 text-sm text-error">{formError}</p>}

          {step === 1 && <section className="space-y-4">
            <div className="flex items-center justify-between gap-3"><h3 className="font-display font-bold text-platinum">¿Qué vehículo vas a registrar?</h3><button type="button" className="text-xs font-semibold text-primary hover:underline" onClick={() => { setManualEntry((value) => !value); setField('brandId', ''); setField('modelId', ''); setField('modelYearId', ''); setField('trimId', ''); }}>{manualEntry ? 'Usar catálogo' : 'Ingresar manualmente'}</button></div>
            {!manualEntry && brandsLoading ? <p role="status" className="rounded-xl border border-graphite-700 bg-carbon-900 px-3 py-3 text-sm text-graphite-400">Cargando marcas del catálogo…</p> : !manualEntry && brands.length > 0 ? <>
              <div className="relative">
                <Input id="vehicle-brand" label="Marca" role="combobox" aria-autocomplete="list" aria-expanded={brandSuggestionsOpen && brandQuery.length > 0} aria-controls="vehicle-brand-options" aria-activedescendant={brandActiveIndex >= 0 ? `vehicle-brand-option-${brandActiveIndex}` : undefined} value={draft.make} placeholder="Escribe para buscar, por ejemplo: Toyota" onFocus={() => { if (brandQuery.length > 0) setBrandSuggestionsOpen(true); }} onBlur={() => window.setTimeout(() => setBrandSuggestionsOpen(false), 120)} onKeyDown={(event) => handleSuggestionKeyDown(event, filteredBrands, brandActiveIndex, setBrandActiveIndex, chooseBrand, () => setBrandSuggestionsOpen(false))} onChange={(event) => {
                  const value = event.target.value;
                  const brand = brands.find((item) => item.name.trim().toLocaleLowerCase('es') === value.trim().toLocaleLowerCase('es'));
                  setDraft((current) => ({ ...current, brandId: brand?.id || '', make: brand?.name || value, modelId: '', model: '', year: '', modelYearId: '', trimId: '' }));
                  setBrandActiveIndex(-1);
                  setBrandSuggestionsOpen(value.trim().length > 0);
                }} maxLength={80} required />
                {brandSuggestionsOpen && brandQuery.length > 0 && <div id="vehicle-brand-options" role="listbox" aria-label="Sugerencias de marca" className="absolute inset-x-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border border-graphite-200 bg-white p-1 shadow-xl">
                  {filteredBrands.length ? filteredBrands.map((brand, index) => <button id={`vehicle-brand-option-${index}`} key={brand.id} type="button" role="option" aria-selected={index === brandActiveIndex} onMouseDown={(event) => event.preventDefault()} onClick={() => chooseBrand(brand)} className={`block min-h-10 w-full rounded-lg px-3 py-2 text-left text-sm text-ink transition-colors ${index === brandActiveIndex ? 'bg-primary/15' : 'hover:bg-primary/10'}`}>{brand.name}</button>) : <p className="px-3 py-2 text-sm text-graphite-500">No hay marcas que coincidan.</p>}
                </div>}
              </div>
              <div className="relative">
                <Input id="vehicle-model" label="Modelo" role="combobox" aria-autocomplete="list" aria-expanded={modelSuggestionsOpen && modelQuery.length > 0} aria-controls="vehicle-model-options" aria-activedescendant={modelActiveIndex >= 0 ? `vehicle-model-option-${modelActiveIndex}` : undefined} value={draft.model} placeholder={!draft.brandId ? 'Primero elige una marca' : modelsLoading ? 'Cargando modelos…' : 'Escribe para buscar un modelo'} disabled={!draft.brandId || modelsLoading} onFocus={() => { if (modelQuery.length > 0) setModelSuggestionsOpen(true); }} onBlur={() => window.setTimeout(() => setModelSuggestionsOpen(false), 120)} onKeyDown={(event) => handleSuggestionKeyDown(event, filteredModels, modelActiveIndex, setModelActiveIndex, chooseModel, () => setModelSuggestionsOpen(false))} onChange={(event) => {
                  const value = event.target.value;
                  const model = models.find((item) => item.name.trim().toLocaleLowerCase('es') === value.trim().toLocaleLowerCase('es'));
                  setDraft((current) => ({ ...current, modelId: model?.id || '', model: model?.name || value, year: '', modelYearId: '', trimId: '' }));
                  setModelActiveIndex(-1);
                  setModelSuggestionsOpen(value.trim().length > 0);
                }} maxLength={80} required />
                {modelSuggestionsOpen && modelQuery.length > 0 && <div id="vehicle-model-options" role="listbox" aria-label="Sugerencias de modelo" className="absolute inset-x-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-xl border border-graphite-200 bg-white p-1 shadow-xl">
                  {filteredModels.length ? filteredModels.map((model, index) => <button id={`vehicle-model-option-${index}`} key={model.id} type="button" role="option" aria-selected={index === modelActiveIndex} onMouseDown={(event) => event.preventDefault()} onClick={() => chooseModel(model)} className={`block min-h-10 w-full rounded-lg px-3 py-2 text-left text-sm text-ink transition-colors ${index === modelActiveIndex ? 'bg-primary/15' : 'hover:bg-primary/10'}`}><span className="block">{model.name}</span>{model.registralStyle && <span className="block text-xs text-graphite-500">{model.registralStyle}</span>}</button>) : <p className="px-3 py-2 text-sm text-graphite-500">No hay modelos que coincidan.</p>}
                </div>}
              </div>
            </> : <div className="grid gap-4 sm:grid-cols-2"><Input label="Marca" value={draft.make} onChange={(event) => setField('make', event.target.value)} maxLength={80} required /><Input label="Modelo" value={draft.model} onChange={(event) => setField('model', event.target.value)} maxLength={80} required /></div>}
            {(manualEntry || (!brandsLoading && brands.length === 0)) && catalogWarning && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning/5 px-3 py-2.5"><p className="min-w-0 flex-1 text-xs leading-5 text-warning">{catalogWarning}</p><Button type="button" size="sm" variant="outline" disabled={brandsLoading} onClick={() => setBrandsLoadAttempt((attempt) => attempt + 1)}>Reintentar catálogo</Button></div>}
            {selectedBrand && selectedModel && <p className="rounded-lg bg-carbon-900 px-3 py-2 text-xs text-graphite-300">Selección del catálogo: <strong className="text-platinum">{selectedBrand.name} {selectedModel.name}</strong>. El vínculo se guarda en la ficha del vehículo.</p>}
          </section>}

          {step === 2 && <section className="space-y-4"><h3 className="font-display font-bold text-platinum">Año y versión</h3>
            {!manualEntry && selectableYears.length > 0 ? <Select label="Año modelo" value={draft.modelYearId} placeholder="Selecciona el año" options={selectableYears.map((year) => ({ value: year.id, label: `${year.year}${year.generation?.name ? ` · ${year.generation.name}` : ''}` }))} onChange={(event) => { const modelYear = selectableYears.find((item) => item.id === event.target.value); setDraft((current) => ({ ...current, modelYearId: event.target.value, year: modelYear ? String(modelYear.year) : '', trimId: '' })); }} /> : <Input label="Año modelo" type="number" min="1886" max={new Date().getFullYear() + 1} value={draft.year} onChange={(event) => setField('year', event.target.value)} required />}
            {!manualEntry && trims.length > 0 && <Select label="Versión / motorización (opcional)" value={draft.trimId} placeholder="Sin especificar" options={trims.map((trim) => ({ value: trim.id, label: trim.name }))} onChange={(event) => setField('trimId', event.target.value)} />}
            {selectedYear?.generation?.name && <p className="text-xs text-graphite-400">Generación indicada por catálogo: {selectedYear.generation.name}</p>}
            {draft.modelId && selectableYears.length === 0 && <p className="text-xs text-graphite-400">No hay un año modelo confirmado para este modelo. Ingresa el año manualmente; no se enlazará una ficha de catálogo.</p>}
          </section>}

          {step === 3 && <section className="space-y-4"><h3 className="font-display font-bold text-platinum">Color y fotografía</h3>
            <fieldset><legend className="mb-2 text-xs font-semibold uppercase tracking-wider text-graphite-400">Color exterior</legend><div className="grid grid-cols-4 gap-2 sm:grid-cols-7">{COLORS.map((color) => <button key={color.name} type="button" aria-pressed={draft.color === color.name} onClick={() => { setField('color', color.name); if (color.name !== 'Otro') setField('customColor', ''); }} className={`flex min-h-16 flex-col items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[10px] font-medium transition-colors ${draft.color === color.name ? 'border-primary bg-primary/10 text-platinum ring-1 ring-primary/50' : 'border-graphite-700 bg-carbon-900 text-graphite-300 hover:border-graphite-500'}`}><span className="h-5 w-5 rounded-full border border-white/25" style={{ background: color.value }} /><span>{color.name}</span></button>)}</div></fieldset>
            {draft.color === 'Otro' && <Input label="Describe el color" value={draft.customColor} onChange={(event) => setField('customColor', event.target.value)} maxLength={40} placeholder="Ej. vino metálico" />}
            <div className="rounded-xl border border-dashed border-graphite-600 bg-carbon-900 p-4"><label htmlFor="vehicle-registration-photo" className="block cursor-pointer text-sm font-semibold text-platinum">Fotografía del vehículo <span className="font-normal text-graphite-400">(opcional, hasta 10 MB)</span></label><input id="vehicle-registration-photo" type="file" accept="image/jpeg,image/png,image/webp" className="mt-3 block w-full text-xs text-graphite-300 file:mr-3 file:rounded-lg file:border-0 file:bg-graphite-700 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-platinum" onChange={(event) => choosePhoto(event.target.files?.[0])} />{photoPreview ? <img src={photoPreview} alt="Vista previa de la foto del vehículo" className="mt-3 h-40 w-full rounded-xl object-cover" /> : catalogReferenceImage && <><img src={catalogReferenceImage.url} alt={`Referencia visual de ${draft.year} ${draft.make} ${draft.model}`} className="mt-3 h-40 w-full rounded-xl object-cover" /><p className="mt-2 text-[10px] text-graphite-400">Imagen de referencia del catálogo · licencia {catalogReferenceImage.license}{catalogReferenceImage.author ? ` · ${catalogReferenceImage.author}` : ''}{catalogReferenceImage.sourceUrl ? <> · <a className="underline" href={catalogReferenceImage.sourceUrl} target="_blank" rel="noreferrer">fuente</a></> : ''}</p></>}</div>
          </section>}

          {step === 4 && <section className="space-y-4"><h3 className="font-display font-bold text-platinum">Datos del vehículo</h3><Input label="Placa" value={draft.plate} onChange={(event) => setField('plate', event.target.value.toUpperCase())} maxLength={20} required placeholder="Ej. ABC123" /><Input label="VIN (opcional)" value={draft.vin} onChange={(event) => setField('vin', event.target.value.toUpperCase())} maxLength={17} minLength={17} placeholder="17 caracteres" helperText="Si no lo conoces, puedes añadirlo después. Engrain todavía no lo obtiene automáticamente de las instituciones." /><Input label="Kilometraje registrado (km)" type="number" min="0" max="5000000" value={draft.mileageKm} onChange={(event) => setField('mileageKm', event.target.value)} required placeholder="Ej. 78000" /></section>}

          {step === 5 && <section className="space-y-4"><h3 className="font-display font-bold text-platinum">Confirma la ficha</h3><div className="grid gap-2 rounded-xl bg-carbon-900 p-4 text-sm sm:grid-cols-2"><p><span className="text-graphite-400">Vehículo</span><br /><strong>{draft.year} {draft.make} {draft.model}</strong></p><p><span className="text-graphite-400">Versión</span><br /><strong>{selectedTrim?.name || 'No indicada'}</strong></p><p><span className="text-graphite-400">Color</span><br /><strong>{draft.color === 'Otro' ? draft.customColor : draft.color || 'No indicado'}</strong></p><p><span className="text-graphite-400">Placa</span><br /><strong>{draft.plate || 'No indicada'}</strong></p><p><span className="text-graphite-400">VIN</span><br /><strong className="font-mono">{draft.vin || 'Pendiente'}</strong></p><p><span className="text-graphite-400">Kilometraje</span><br /><strong>{Number(draft.mileageKm || 0).toLocaleString()} km</strong></p><p><span className="text-graphite-400">Fotografía</span><br /><strong>{photo ? photo.name : 'Sin foto'}</strong></p></div><p className="text-xs leading-relaxed text-graphite-400">Este registro inicia el expediente del vehículo. No confirma titularidad ni que se hayan realizado mantenimientos no documentados.</p></section>}
        </div>
      </Modal>
    </div>
  );
};
