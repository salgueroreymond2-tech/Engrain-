import React, { useEffect, useRef, useState } from 'react';
import type { Html5Qrcode as Html5QrcodeType } from 'html5-qrcode';
import { Camera, X } from 'lucide-react';
import { Button } from '../ui/Button';

type Props = { onResult: (value: string) => void; onClose: () => void };

export const QrScanner: React.FC<Props> = ({ onResult, onClose }) => {
  const scanner = useRef<Html5QrcodeType | null>(null);
  const [error, setError] = useState('');
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [cameraId, setCameraId] = useState('');
  const [manualValue, setManualValue] = useState('');

  useEffect(() => {
    const id = 'engrain-qr-reader';
    let stopped = false;
    const start = async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        const instance = new Html5Qrcode(id);
        scanner.current = instance;
        const devices = await Html5Qrcode.getCameras();
        setCameras(devices);
        const selected = devices.find((device) => /back|rear|environment|trasera/i.test(device.label)) ?? devices[0];
        if (!selected) throw new Error('NO_CAMERA');
        setCameraId(selected.id);
        await instance.start(selected.id, { fps: 10, qrbox: { width: 250, height: 250 } }, (decoded) => {
          if (!stopped) { stopped = true; void instance.stop().finally(() => onResult(decoded)); }
        }, () => undefined);
      } catch {
        setError('No se pudo abrir la cámara. Verificá el permiso y usá HTTPS o localhost.');
      }
    };
    void start();
    return () => { stopped = true; if (scanner.current?.isScanning) void scanner.current.stop().catch(() => undefined); };
  }, [onResult]);

  const changeCamera = async (nextId: string) => {
    if (!scanner.current || !nextId || nextId === cameraId) return;
    try {
      if (scanner.current.isScanning) await scanner.current.stop();
      setCameraId(nextId);
      await scanner.current.start(nextId, { fps: 10, qrbox: { width: 250, height: 250 } }, onResult, () => undefined);
    } catch {
      setError('No se pudo cambiar de cámara.');
    }
  };

  return <div className="space-y-3 rounded-2xl border border-graphite-700 bg-carbon-900 p-4">
    <div className="flex items-center justify-between"><p className="flex items-center gap-2 text-sm font-semibold text-white"><Camera size={16} /> Escanear QR</p><Button size="sm" variant="ghost" onClick={onClose} leftIcon={<X size={15} />}>Cerrar</Button></div>
    {cameras.length > 1 && <select value={cameraId} onChange={(event) => void changeCamera(event.target.value)} className="w-full rounded-lg border border-graphite-700 bg-carbon px-3 py-2 text-xs text-white"><option value="">Seleccionar cámara</option>{cameras.map((camera) => <option key={camera.id} value={camera.id}>{camera.label || 'Cámara disponible'}</option>)}</select>}
    <div id="engrain-qr-reader" className="overflow-hidden rounded-xl bg-black" />
    {error && <p className="text-xs text-red-300">{error}</p>}
    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (manualValue.trim()) onResult(manualValue.trim()); }}><input value={manualValue} onChange={(event) => setManualValue(event.target.value)} placeholder="Pegar enlace o token del pasaporte" className="min-w-0 flex-1 rounded-lg border border-graphite-700 bg-carbon px-3 py-2 text-xs text-white" /><Button size="sm" type="submit">Abrir</Button></form>
    <p className="text-xs text-graphite-400">Apuntá la cámara al código QR del pasaporte. La cámara se detiene al leerlo.</p>
  </div>;
};
