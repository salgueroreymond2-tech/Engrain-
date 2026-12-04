import React, { useState } from 'react';
import { OwnerMaintenanceRecordsPanel } from './OwnerMaintenanceRecordsPanel';
import { OwnerPreventiveMaintenancePanel } from './OwnerPreventiveMaintenancePanel';

type MaintenanceView = 'history' | 'preventive';

export const OwnerMaintenancePage: React.FC = () => {
  const [view, setView] = useState<MaintenanceView>('history');

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Secciones de mantenimiento" className="flex flex-wrap gap-2">
        <button
          type="button"
          role="tab"
          aria-selected={view === 'history'}
          onClick={() => setView('history')}
          className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${view === 'history' ? 'border-brand bg-brand text-white' : 'border-graphite-700 bg-graphite-900 text-graphite-300 hover:border-brand/50'}`}
        >
          Historial y registro
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={view === 'preventive'}
          onClick={() => setView('preventive')}
          className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${view === 'preventive' ? 'border-brand bg-brand text-white' : 'border-graphite-700 bg-graphite-900 text-graphite-300 hover:border-brand/50'}`}
        >
          Mantenimiento preventivo
        </button>
      </div>
      <div role="tabpanel">
        {view === 'history' ? <OwnerMaintenanceRecordsPanel /> : <OwnerPreventiveMaintenancePanel />}
      </div>
    </div>
  );
};
