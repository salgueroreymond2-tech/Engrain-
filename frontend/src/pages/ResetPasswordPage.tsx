import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { PasswordInput } from '../components/ui/PasswordInput';
import { authService } from '../services/authService';

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [token, setToken] = useState('');
  const [tokenReady, setTokenReady] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const resetToken = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '';
    setToken(resetToken);
    if (resetToken) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    setTokenReady(true);
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (password !== confirmation) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setLoading(true);
    try {
      await authService.completePasswordReset(token, password);
      authService.logout();
      navigate('/login', { replace: true, state: { passwordReset: true } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cambiar la contraseña. Solicita un enlace nuevo.');
    } finally {
      setLoading(false);
    }
  };

  if (!tokenReady) return <p role="status" className="text-sm text-graphite-400">Validando enlace…</p>;
  if (!token) return <section className="space-y-4">
    <h1 className="text-3xl font-extrabold font-display tracking-tight text-ink">Enlace no válido</h1>
    <p className="text-sm leading-6 text-graphite-400">El enlace no contiene un token de recuperación. Solicita otro para continuar.</p>
    <Link to="/forgot-password" className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"><ArrowLeft className="h-4 w-4" /> Solicitar otro enlace</Link>
  </section>;

  return <section className="space-y-6" aria-labelledby="reset-password-title">
    <div className="space-y-2">
      <h1 id="reset-password-title" className="text-3xl font-extrabold font-display tracking-tight text-ink">Crea una contraseña nueva</h1>
      <p className="text-sm leading-6 text-graphite-400">Usa al menos 8 caracteres. Por seguridad, se cerrarán las demás sesiones de tu cuenta.</p>
    </div>
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <PasswordInput label="Nueva contraseña" autoComplete="new-password" placeholder="Al menos 8 caracteres" leftIcon={<Lock className="h-4 w-4" />} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} maxLength={128} />
      <PasswordInput label="Confirma la contraseña" autoComplete="new-password" placeholder="Repite la contraseña" leftIcon={<Lock className="h-4 w-4" />} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required minLength={8} maxLength={128} />
      {error && <p role="alert" className="rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error">{error}</p>}
      <Button type="submit" size="lg" className="w-full" isLoading={loading} disabled={!password || !confirmation}>Cambiar contraseña</Button>
    </form>
  </section>;
};
