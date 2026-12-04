import React from 'react';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Modal } from '../../../components/ui/Modal';
import { Select } from '../../../components/ui/Select';
import { Textarea } from '../../../components/ui/Textarea';
import type { Vehicle } from '../../../types/vehicle';

type Props = {
  isOpen: boolean;
  vehicles: Vehicle[];
  technicians: Array<{ id: string; name: string; role: string }>;
  vehicleId: string;
  title: string;
  description: string;
  mileage: string;
  technicianId: string;
  onVehicleChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onMileageChange: (value: string) => void;
  onTechnicianChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
};

export const CreateWorkOrderDialog: React.FC<Props> = ({
  isOpen, vehicles, technicians, vehicleId, title, description, mileage, technicianId,
  onVehicleChange, onTitleChange, onDescriptionChange, onMileageChange, onTechnicianChange, onClose, onSubmit,
}) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    title="Aperturar Orden de Trabajo"
    description="Ingresa los datos iniciales para asignar una bahía de trabajo y técnico responsable."
    size="lg"
  >
    <form onSubmit={onSubmit} className="space-y-4">
      <Select
        label="Vehículo en Bahía"
        value={vehicleId}
        onChange={(event) => onVehicleChange(event.target.value)}
        placeholder="Selecciona el vehículo..."
        options={vehicles.map((vehicle) => ({ value: vehicle.id, label: `${vehicle.plate} — ${vehicle.year} ${vehicle.make} ${vehicle.model} (${vehicle.mileageKm.toLocaleString()} km)` }))}
      />
      <Input label="Título de la Orden de Trabajo" placeholder="Ej. Servicio de Afinación Mayor y Balatas Cerámicas" value={title} onChange={(event) => onTitleChange(event.target.value)} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input label="Kilometraje de recepción (opcional)" type="number" min={0} max={5000000} value={mileage} onChange={(event) => onMileageChange(event.target.value)} />
        {technicians.length > 0 && <Select
          label="Técnico Responsable Asignado"
          value={technicianId}
          onChange={(event) => onTechnicianChange(event.target.value)}
          options={technicians.map((member) => ({ value: member.id, label: `${member.name} (${member.role})` }))}
        />}
      </div>
      <Textarea label="Descripción del Trabajo y Síntomas Reportados" placeholder="Indicios del cliente, ruidos o revisiones solicitadas..." value={description} onChange={(event) => onDescriptionChange(event.target.value)} rows={3} />
      <div className="pt-3 border-t border-graphite-700/60 flex items-center justify-end gap-3">
        <Button type="button" variant="ghost" size="sm" onClick={onClose}>Cancelar</Button>
        <Button type="submit" variant="primary" size="sm">Crear Orden</Button>
      </div>
    </form>
  </Modal>
);
