import React, { useState, useEffect, useRef } from 'react';
import { ContextualAgentPanel } from '../../components/ai/ContextualAgentPanel';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  ExternalLink,
  Copy,
  CheckCircle2,
  RefreshCw,
  Car,
  AlertTriangle,
} from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Select } from '../../components/ui/Select';
import { PageLoading } from '../../components/ui/Loading';
import { useToast } from '../../hooks/useToast';
import { QRCodeCanvas } from 'qrcode.react';
import { passportService } from '../../services/passportService';
import { vehicleService } from '../../services/vehicleService';
import { Vehicle } from '../../types/vehicle';
import { PassportVisibility, PassportStatus } from '../../types/passport';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { demoLinkStore } from '../../services/demoLinkStore';
import { QrScanner } from '../../components/qr/QrScanner';
import { getPassportUrlInfo } from '../../lib/publicPassportUrl';
import { HistoryCoveragePanel } from '../../components/history-coverage/HistoryCoveragePanel';

export const OwnerPassportPage: React.FC = () => {
  const { success, error: toastError } = useToast();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [visibility, setVisibility] = useState<PassportVisibility>('PUBLIC');
  const [passportId, setPassportId] = useState<string>('');
  const [token, setToken] = useState<string>('');
  const [status, setStatus] = useState<PassportStatus>('ACTIVE');
  const [expiresAt, setExpiresAt] = useState<string | undefined>();
  const [isDemo, setIsDemo] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [showScanner, setShowScanner] = useState(false);
  const [pageError, setPageError] = useState('');
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);

  const passportUrlInfo = getPassportUrlInfo(token, window.location.origin);
  const passportUrl = passportUrlInfo.publicUrl || '';
  const qrUrl = passportUrl || passportUrlInfo.localUrl || '';
  const canShare = Boolean(token && status === 'ACTIVE' && visibility !== 'PRIVATE');

  // Load the owner vehicles and request a server passport. Demo tokens exist only in explicit demo mode.
  useEffect(() => {
    const init = async () => {
      setIsLoading(true);
      setPageError('');
      const demoMode = isExplicitDemoMode();
      setIsDemo(demoMode);

      try {
        const userVehicles = await vehicleService.getVehicles();
        setVehicles(userVehicles);

        if (userVehicles.length > 0) {
          const firstVeh = userVehicles[0];
          setSelectedVehicleId(firstVeh.id);

          if (demoMode) {
            const demoToken = 'demo-token-123';
            const demoStatus = demoLinkStore.getStatus(demoToken);
            setToken(demoToken);
            setStatus(demoStatus);
          } else {
            try {
              const pass = await passportService.createPassport(firstVeh.id, 'PUBLIC');
              setPassportId(pass.id);
              setToken(pass.publicToken);
              setStatus(pass.status);
              setVisibility(pass.visibility);
              setExpiresAt(pass.expiresAt);
              setIsDemo(Boolean(pass._isDemo));
            } catch (cause) {
              setPageError(cause instanceof Error ? cause.message : 'No se pudo generar el enlace del pasaporte.');
            }
          }
        } else {
          setPageError('Registra un vehículo antes de crear un pasaporte digital.');
        }
      } catch (cause) {
        setPageError(cause instanceof Error ? cause.message : 'No se pudieron cargar los vehículos.');
      } finally {
        setIsLoading(false);
      }
    };

    init();
  }, []);

  const handleVehicleChange = async (vehicleId: string) => {
    setSelectedVehicleId(vehicleId);
    if (isDemo) return;

    setPageError('');
    setToken('');
    setPassportId('');
    setExpiresAt(undefined);
    setStatus('ACTIVE');
    setIsProcessing(true);
    try {
      const pass = await passportService.createPassport(vehicleId, visibility);
      setPassportId(pass.id);
      setToken(pass.publicToken);
      setStatus(pass.status);
      setVisibility(pass.visibility);
      setExpiresAt(pass.expiresAt);
      setIsDemo(Boolean(pass._isDemo));
      setPageError('');
      success('Pasaporte vinculado', `Asociado al vehículo seleccionado.`);
    } catch (err: any) {
      setPageError(err.message || 'No se pudo generar el pasaporte para este vehículo.');
      toastError('Error al vincular pasaporte', err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async () => {
    const urlToCopy = canShare ? (passportUrl || passportUrlInfo.localUrl) : null;
    if (!urlToCopy) return;
    try {
      await navigator.clipboard.writeText(urlToCopy);
      setCopied(true);
      success('Enlace copiado', passportUrl ? 'El enlace HTTPS está listo para compartir.' : 'Copiaste un enlace local; sólo será accesible desde este entorno.');
      setTimeout(() => setCopied(false), 3000);
    } catch {
      toastError('No se pudo copiar', 'Selecciona el enlace y cópialo manualmente.');
    }
  };

  const handleDownloadQr = () => {
    const canvas = qrCanvasRef.current;
    if (!canvas || !qrUrl || !canShare) return;
    const anchor = document.createElement('a');
    anchor.href = canvas.toDataURL('image/png');
    anchor.download = 'engrain-pasaporte-qr.png';
    anchor.click();
  };

  const handleShare = async () => {
    const urlToShare = canShare ? (passportUrl || passportUrlInfo.localUrl) : null;
    if (!urlToShare) return;
    if (navigator.share && passportUrl) {
      try { await navigator.share({ title: 'Pasaporte digital ENGRAIN', url: urlToShare }); }
      catch (cause) { if (cause instanceof Error && cause.name !== 'AbortError') toastError('No se pudo compartir', cause.message); }
      return;
    }
    await handleCopy();
  };

  const handleOpenLocal = () => {
    if (passportUrlInfo.localUrl) window.open(passportUrlInfo.localUrl, '_blank', 'noopener,noreferrer');
  };

  const handleRegenerateToken = async () => {
    setIsProcessing(true);
    try {
      if (!isDemo && selectedVehicleId) {
        // En backend real: revocar anterior si existe y crear nuevo pasaporte
        if (passportId) {
          await passportService.revokePassport(passportId, token);
          setStatus('REVOKED');
        }
        const newPass = await passportService.createPassport(selectedVehicleId, visibility);
        setPassportId(newPass.id);
        setToken(newPass.publicToken);
        setExpiresAt(newPass.expiresAt);
        setStatus('ACTIVE');
        success('Token renovado en Backend', 'El token anterior ha sido revocado y se generó uno nuevo.');
      } else {
        // En modo demostración
        const newToken = `engrain-demo-${Math.random().toString(36).substring(2, 8)}`;
        demoLinkStore.regenerate(token, newToken);
        setToken(newToken);
        setStatus('ACTIVE');
        success('Token renovado (Demo)', 'El token anterior ha sido revocado en este navegador.');
      }
    } catch (err: any) {
      toastError('Error al regenerar token', err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRevoke = async () => {
    setIsProcessing(true);
    try {
      if (!isDemo && passportId) {
        await passportService.revokePassport(passportId, token);
        setStatus('REVOKED');
        success('Enlace revocado en Backend', 'El pasaporte digital ha sido marcado como REVOCADO en el servidor.');
      } else {
        await passportService.revokeLink(token);
        setStatus('REVOKED');
        success('Enlace revocado (Demo)', 'El enlace ya no es accesible desde la vista pública en este navegador.');
      }
    } catch (err: any) {
      toastError('Error al revocar enlace', err.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleVisibilityChange = async (newVis: PassportVisibility) => {
    if (!isDemo && passportId) {
      try {
        await passportService.updatePassport(passportId, { visibility: newVis });
        setVisibility(newVis);
        success('Visibilidad modificada', `El pasaporte ahora es ${newVis}.`);
      } catch (err: any) {
        toastError('Error al actualizar visibilidad', err.message);
      }
    } else {
      setVisibility(newVis);
      success('Visibilidad modificada', `El pasaporte ahora es ${newVis} (Demo).`);
    }
  };

  if (isLoading) {
    return <PageLoading message="Cargando expediente del pasaporte digital..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gestión del Pasaporte Digital"
        description="Controla el acceso a los registros que compartes sobre tu vehículo."
        actions={
          canShare ? (
            <Link to={`/passport/${token}`} target="_blank">
              <Button size="sm" variant="outline" rightIcon={<ExternalLink className="w-3.5 h-3.5" />}>
                Ver Vista Pública
              </Button>
            </Link>
          ) : undefined
        }
      />

      <Button size="sm" variant="secondary" onClick={() => setShowScanner(true)}>
        Escanear QR
      </Button>

      {showScanner && (
        <QrScanner
          onClose={() => setShowScanner(false)}
          onResult={(value) => {
            try {
              const url = new URL(value, window.location.origin);
              if (url.origin !== window.location.origin || !/^\/passport\/[^/]+$/.test(url.pathname)) throw new Error('invalid');
              window.location.assign(url.pathname);
            } catch {
              toastError('QR no válido', 'El código no corresponde a un pasaporte público de ENGRAIN.');
              setShowScanner(false);
            }
          }}
        />
      )}

      {pageError && (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4 text-sm text-warning sm:flex-row sm:items-center sm:justify-between">
          <span>{pageError}</span>
          {vehicles.length === 0 ? <Link to="/owner/garage" className="font-semibold underline">Ir a mi garaje</Link> : !token && <Button size="sm" variant="outline" disabled={isProcessing} onClick={() => void handleVehicleChange(selectedVehicleId)}>Reintentar</Button>}
        </div>
      )}

      {/* Demo vs Real Banner */}
      {isDemo ? (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-xs text-amber-800">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>Modo Demostración:</strong> El pasaporte utiliza tokens y almacenamiento simulado persistido en este navegador. Las revocaciones no se sincronizan con otros dispositivos.
            </span>
          </div>
          <Badge variant="warning" size="sm">Modo demostración</Badge>
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-trust/10 border border-trust/30 flex items-center justify-between text-xs text-trust-700">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-trust shrink-0" />
            <span>
              <strong>Modo Real Verificado:</strong> Conectado con la API oficial de ENGRAIN. Los tokens y estados son gobernados por el servidor.
            </span>
          </div>
          <Badge variant="success" size="sm" dot>Integración Backend Activa</Badge>
        </div>
      )}

      {/* Vehicle Selector if multiple vehicles */}
      {vehicles.length > 1 && (
        <Card className="p-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-platinum">
              <Car className="w-4 h-4 text-brand" />
              <span>Vehículo seleccionado para pasaporte:</span>
            </div>
            <div className="w-full sm:w-72">
              <Select
                value={selectedVehicleId}
                onChange={(e) => handleVehicleChange(e.target.value)}
                options={vehicles.map((v) => ({
                  value: v.id,
                  label: `${v.year} ${v.make} ${v.model}${v.plate ? ` (${v.plate})` : ''}`,
                }))}
              />
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Token & Link Generation */}
        <Card className="lg:col-span-2 border-brand/30">
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-brand" />
              <CardTitle className="text-base text-white">
                {!token ? 'Pasaporte digital' : status === 'ACTIVE' ? 'Enlace de pasaporte activo' : 'Enlace de pasaporte revocado'}
              </CardTitle>
            </div>
            {!token ? <Badge variant="default" size="sm">SIN ENLACE</Badge> : status === 'ACTIVE' ? (
              <Badge variant="success" size="sm" dot>ACTIVO</Badge>
            ) : (
              <Badge variant="danger" size="sm" dot>REVOCADO</Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-graphite-400">
                Enlace Compartible para Compradores
              </label>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={passportUrl || passportUrlInfo.localUrl || 'Genera un enlace para mostrarlo aquí'}
                  disabled={!canShare}
                  className="flex-1 bg-carbon-900 border border-graphite-700/80 rounded-xl px-4 py-2.5 text-xs font-mono text-platinum truncate select-all disabled:opacity-50"
                />
                <Button
                  size="sm"
                  variant="primary"
                  onClick={handleCopy}
                  disabled={!canShare}
                  leftIcon={<Copy className="w-3.5 h-3.5" />}
                >
                  {copied ? 'Copiado' : 'Copiar'}
                </Button>
                {!passportUrl && passportUrlInfo.localUrl && canShare && (
                  <Button size="sm" variant="outline" onClick={handleOpenLocal} leftIcon={<ExternalLink className="w-3.5 h-3.5" />}>
                    Abrir local
                  </Button>
                )}
              </div>
              <p className="text-[11px] text-graphite-400">
                {!token ? 'Selecciona un vehículo para generar un enlace autorizado.'
                  : status === 'ACTIVE' && passportUrl
                    ? `Enlace HTTPS activo. Expira: ${expiresAt ? new Date(expiresAt).toLocaleString() : 'sin fecha informada por el servidor'}.`
                    : status === 'ACTIVE'
                      ? `Enlace local de desarrollo; no es accesible desde otro dispositivo. ${passportUrlInfo.reason || ''}`
                      : 'Este enlace fue revocado; la vista pública no debe mostrar información del vehículo.'}
              </p>
              {token && expiresAt && <p className="text-[11px] text-graphite-400">Vigencia hasta {new Date(expiresAt).toLocaleString()}</p>}
              {canShare && <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => void handleShare()} leftIcon={<ExternalLink className="h-3.5 w-3.5" />}>Compartir</Button></div>}
            </div>

            {/* QR Code */}
            {qrUrl && canShare && (
              <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl bg-carbon-900 border border-graphite-700/60">
                <div className="p-2 bg-white rounded-lg shrink-0">
                  <QRCodeCanvas ref={qrCanvasRef} value={qrUrl} size={180} level="Q" includeMargin title="Código QR del pasaporte digital" />
                </div>
                <div className="space-y-1 text-center sm:text-left">
                  <p className="text-xs font-bold text-white">Código QR del pasaporte</p>
                  <p className="text-[11px] text-graphite-400">
                    {passportUrl ? <>Enlace HTTPS: <span className="font-mono break-all">{new URL(passportUrl).origin}</span>.</> : 'Enlace local de desarrollo; el QR no se podrá abrir desde otro teléfono.'}
                  </p>
                  <p className="text-[11px] text-graphite-400">El código contiene únicamente el enlace aleatorio del pasaporte.</p>
                  <Button size="sm" variant="outline" onClick={handleDownloadQr}>Descargar QR en PNG</Button>
                </div>
              </div>
            )}

            {/* Visibility Selector */}
            <div className="space-y-3 pt-4 border-t border-graphite-700/60">
              <label className="text-xs font-semibold uppercase tracking-wider text-graphite-400">
                Nivel de Visibilidad
              </label>
              <div className="grid grid-cols-3 gap-3 text-xs">
                {[
                  { id: 'PUBLIC', label: 'Público', desc: 'Accesible con el token' },
                  { id: 'SHAREABLE', label: 'Restringido', desc: 'Requiere enlace directo' },
                  { id: 'PRIVATE', label: 'Privado', desc: 'Solo tú puedes consultarlo' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isProcessing || !token}
                    onClick={() => handleVisibilityChange(opt.id as PassportVisibility)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      visibility === opt.id
                        ? 'bg-brand/10 border-brand text-brand ring-1 ring-brand/30'
                        : 'bg-carbon-900 border-graphite-700/60 text-graphite-400 hover:text-platinum'
                    }`}
                  >
                    <p className="font-bold">{opt.label}</p>
                    <p className="text-[10px] text-graphite-400 mt-0.5">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Revoke / Regenerate Actions */}
            <div className="pt-4 border-t border-graphite-700/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <span className="text-xs text-graphite-400">
                ¿Sospechas que el enlace se filtró a personas no autorizadas?
              </span>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isProcessing}
                  onClick={handleRegenerateToken}
                  leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                >
                  Revocar y Regenerar
                </Button>
                {token && status === 'ACTIVE' && (
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={isProcessing}
                    onClick={handleRevoke}
                    leftIcon={<Lock className="w-3.5 h-3.5" />}
                  >
                    Revocar Enlace
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Security and Privacy Assurance */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-trust" />
              <CardTitle className="text-base">Privacidad del pasaporte</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-graphite-300">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-trust shrink-0 mt-0.5" />
                <span>La vista compartida no muestra el nombre ni el correo del propietario.</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-trust shrink-0 mt-0.5" />
                <span>No se comparten importes de facturas ni métodos de pago personales.</span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-trust shrink-0 mt-0.5" />
                <span>
                  Los registros dependen de la visibilidad autorizada y de la información disponible; el pasaporte no certifica el estado mecánico.
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      {selectedVehicleId && <ContextualAgentPanel module="passport" vehicleId={selectedVehicleId} />}
      {selectedVehicleId && <HistoryCoveragePanel vehicleId={selectedVehicleId} allowManage={!isDemo} isDemo={isDemo} />}
    </div>
  );
};
