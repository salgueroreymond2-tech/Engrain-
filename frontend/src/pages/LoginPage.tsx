import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight } from 'lucide-react';
import { Input } from '../components/ui/Input';
import { PasswordInput } from '../components/ui/PasswordInput';
import { Button } from '../components/ui/Button';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

const loginSchema = z.object({
  email: z.string().email('Ingresa un correo electrónico válido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
});

type LoginFormData = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { success, error: toastError } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [logoutWarning] = useState(() => sessionStorage.getItem('engrain_logout_warning'));

  const { register, handleSubmit, formState: { errors } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (data: LoginFormData) => {
    setIsSubmitting(true);
    try {
      const user = await login(data);
      sessionStorage.removeItem('engrain_logout_warning');
      success('Bienvenido a ENGRAIN', 'Sesión iniciada correctamente');
      if (user.role === 'SUPER_ADMIN') {
        navigate('/admin');
      } else if (['WORKSHOP_ADMIN', 'MECHANIC', 'TECHNICIAN'].includes(user.role)) {
        navigate('/workshop');
      } else {
        navigate('/owner');
      }
    } catch (err: any) {
      toastError('Error al iniciar sesión', err.message || 'Credenciales no válidas');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {location.state?.passwordReset && <p role="status" className="rounded-lg border border-primary-300 bg-primary-50 p-3 text-sm text-ink">Contraseña actualizada. Inicia sesión con tu contraseña nueva.</p>}
      {logoutWarning && <p role="alert" className="rounded-lg border border-amber-500 p-3 text-sm text-ink">{logoutWarning}</p>}
      <div className="space-y-2">
        <h1 className="text-3xl font-extrabold font-display tracking-tight text-ink">Acceso a la plataforma</h1>
        <p className="text-xs sm:text-sm text-graphite-400">Ingresa tus credenciales para consultar expedientes o administrar tu taller.</p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Correo Electrónico"
          type="email"
          placeholder="nombre@ejemplo.com"
          leftIcon={<Mail className="w-4 h-4" />}
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordInput
          label="Contraseña"
          autoComplete="current-password"
          placeholder="••••••••••••"
          leftIcon={<Lock className="w-4 h-4" />}
          error={errors.password?.message}
          {...register('password')}
        />
        <div className="flex items-center justify-between text-xs pt-1">
          <span className="text-graphite-400">La sesión se conserva mientras esté abierta la aplicación.</span>
          <Link to="/forgot-password" className="font-semibold text-brand hover:underline">¿Olvidaste tu contraseña?</Link>
        </div>
        <Button type="submit" size="lg" className="w-full mt-2" isLoading={isSubmitting} rightIcon={<ArrowRight className="w-4 h-4" />}>Iniciar Sesión</Button>
      </form>
      <div className="pt-4 border-t border-line text-center text-xs text-graphite-400">
        ¿No tienes una cuenta aún? <Link to="/register" className="text-brand hover:underline font-semibold">Crear cuenta en ENGRAIN</Link>
      </div>
    </div>
  );
};
