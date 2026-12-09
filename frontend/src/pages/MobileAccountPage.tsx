import { Bell, Check, LogOut, Settings, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { EngrainNotification, notificationService } from '../services/notificationService';

export function MobileAccountPage() {
  const { user, isDemo, logout } = useAuth();
  const [notifications, setNotifications] = useState<EngrainNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationsError, setNotificationsError] = useState('');
  const [markingReadId, setMarkingReadId] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    if (isDemo) {
      setNotifications([]);
      setNotificationsLoading(false);
      setNotificationsError('');
      return;
    }

    setNotificationsLoading(true);
    setNotificationsError('');
    try {
      setNotifications(await notificationService.list());
    } catch {
      setNotificationsError('No se pudieron cargar las notificaciones. Comprueba la conexión e inténtalo de nuevo.');
    } finally {
      setNotificationsLoading(false);
    }
  }, [isDemo]);

  useEffect(() => { void loadNotifications(); }, [loadNotifications]);

  const markRead = async (notification: EngrainNotification) => {
    setMarkingReadId(notification.id);
    setNotificationsError('');
    try {
      await notificationService.markRead(notification.id);
      setNotifications((current) => current.map((item) => item.id === notification.id
        ? { ...item, readAt: new Date().toISOString() }
        : item));
    } catch {
      setNotificationsError('No se pudo guardar el estado de lectura. Inténtalo de nuevo.');
    } finally {
      setMarkingReadId(null);
    }
  };

  return <div className="mx-auto max-w-2xl space-y-5">
    <div><p className="eyebrow">ENGRAIN · Mi cuenta</p><h1 className="mt-2 text-3xl font-extrabold">Perfil y configuración</h1></div>
    <section className="rounded-3xl border border-line bg-white p-5"><div className="flex items-center gap-3"><span className="rounded-2xl bg-primary-50 p-3 text-primary-700"><UserRound /></span><div><h2 className="font-bold">{user?.name ?? 'Usuario ENGRAIN'}</h2><p className="text-sm text-muted">{user?.email}</p></div></div><p className="mt-4 text-xs text-muted">{isDemo ? 'Cuenta de demostración' : `Rol: ${user?.role ?? 'Sin rol'}`}</p></section>
    <section className="rounded-3xl border border-line bg-white p-5" aria-labelledby="account-notifications-title">
      <h2 id="account-notifications-title" className="flex items-center gap-2 font-bold"><Bell size={19}/> Notificaciones</h2>
      {isDemo ? <p className="mt-2 text-sm leading-6 text-muted">Las notificaciones del servidor no se consultan en modo demostración.</p> : <>
        {notificationsLoading && <p role="status" className="mt-3 text-sm text-muted">Cargando notificaciones…</p>}
        {notificationsError && <div className="mt-3 space-y-2"><p role="alert" className="text-sm text-danger">{notificationsError}</p><Button type="button" size="sm" variant="outline" onClick={() => void loadNotifications()}>Reintentar</Button></div>}
        {!notificationsLoading && !notificationsError && notifications.length === 0 && <p className="mt-3 text-sm leading-6 text-muted">No tienes notificaciones registradas.</p>}
        {!notificationsLoading && notifications.length > 0 && <ul className="mt-3 divide-y divide-line">
          {notifications.map((notification) => <li key={notification.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="font-semibold text-ink">{notification.title}{!notification.readAt && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-primary" aria-label="Sin leer" />}</p>
              {notification.body && <p className="mt-1 text-sm leading-5 text-muted">{notification.body}</p>}
              <time className="mt-1 block text-xs text-muted" dateTime={notification.createdAt}>{new Date(notification.createdAt).toLocaleString('es-CR')}</time>
            </div>
            {!notification.readAt && <Button type="button" size="sm" variant="ghost" disabled={markingReadId === notification.id} onClick={() => void markRead(notification)} leftIcon={<Check size={15}/>}>Marcar leída</Button>}
          </li>)}
        </ul>}
      </>}
    </section>
    <Link to="privacy" className="flex items-center gap-3 rounded-3xl border border-line bg-white p-5 font-semibold text-ink hover:border-brand"><ShieldCheck size={19} className="text-brand"/> Privacidad y datos</Link>
    {!isDemo && <section className="rounded-3xl border border-line bg-white p-5" aria-labelledby="account-deletion-title">
      <h2 id="account-deletion-title" className="flex items-center gap-2 font-bold text-ink"><Trash2 size={19}/> Eliminación de mi cuenta</h2>
      <p className="mt-2 text-sm leading-6 text-muted">Podés solicitar el cierre de tu cuenta y revisar el estado de la solicitud. Te pediremos tu contraseña actual para confirmar tu identidad. Los datos vinculados a otras personas requieren revisión administrativa.</p>
      <Link to="privacy?request=deletion#privacy-request-form" className="mt-4 inline-flex min-h-11 items-center rounded-xl border border-accentError px-4 py-2 text-sm font-semibold text-accentError hover:bg-red-50">Solicitar eliminación de mi cuenta</Link>
    </section>}
    <section className="rounded-3xl border border-line bg-white p-5"><h2 className="flex items-center gap-2 font-bold"><Settings size={19}/> Configuración</h2><p className="mt-2 text-sm leading-6 text-muted">Las preferencias de accesibilidad están disponibles desde el botón de accesibilidad.</p><Button type="button" variant="outline" className="mt-4" onClick={() => void logout()} leftIcon={<LogOut size={16}/>}>Cerrar sesión</Button></section>
  </div>;
}
