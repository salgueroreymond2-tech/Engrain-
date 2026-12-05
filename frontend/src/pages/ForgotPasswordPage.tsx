import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { authService } from '../services/authService';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      await authService.requestPasswordReset(email.trim());
      setSubmitted(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo solicitar el enlace. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  return <section className="space-y-6" aria-labelledby="forgot-password-title">
    <div className="space-y-2">
      <h1 id="forgot-password-title" className="text-3xl font-extrabold font-display tracking-tight text-ink">Recuperar contraseña</h1>
      <p className="text-sm leading-6 text-graphite-400">Escribe el correo de tu cuenta y te enviaremos un enlace para crear una contraseña nueva.</p>
    </div>
    {submitted ? <div role="status" className="space-y-4 rounded-xl border border-primary-300 bg-primary-50 p-4 text-sm text-ink">
      <p>Si el correo corresponde a una cuenta activa, recibirás un enlace de recuperación. Revisa también la carpeta de correo no deseado.</p>
      <p>El enlace vence en 30 minutos y sólo se puede usar una vez.</p>
    </div> : <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <Input label="Correo electrónico" type="email" autoComplete="email" placeholder="nombre@ejemplo.com" leftIcon={<Mail className="h-4 w-4" />} value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} />
      {error && <p role="alert" className="rounded-lg border border-error/30 bg-error/10 p-3 text-sm text-error">{error}</p>}
      <Button type="submit" size="lg" className="w-full" isLoading={loading} disabled={!email.trim()}>Enviar enlace</Button>
    </form>}
    <Link to="/login" className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline"><ArrowLeft className="h-4 w-4" /> Volver al inicio de sesión</Link>
  </section>;
};
