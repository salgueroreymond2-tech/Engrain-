import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, Lock, User as UserIcon, ArrowRight, Wrench, Shield, Building2, Phone, MapPin } from 'lucide-react';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { UserRole } from '../types/auth';
import { cn } from '../lib/cn';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres'),
  email: z.string().trim().email('Ingresa un correo electrónico válido'),
  password: z.string().min(8, 'La contraseña debe tener entre 8 y 128 caracteres').max(128, 'La contraseña no puede exceder 128 caracteres'),
  role: z.enum(['OWNER', 'WORKSHOP_ADMIN']),
  workshopName: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
}).superRefine((data, context) => {
  if (data.role === 'WORKSHOP_ADMIN' && (data.workshopName?.length ?? 0) < 2) {
    context.addIssue({ code: 'custom', path: ['workshopName'], message: 'Ingresa el nombre del taller.' });
  }
  if (data.phone && data.phone.length < 7) {
    context.addIssue({ code: 'custom', path: ['phone'], message: 'Ingresa un teléfono válido.' });
  }
});

type RegisterFormData = z.infer<typeof registerSchema>;

export const RegisterPage: React.FC = () => {
  const { register: registerAuth } = useAuth();
  const { success, error: toastError } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'WORKSHOP_ADMIN' ? 'WORKSHOP_ADMIN' : 'OWNER';
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', role: initialRole, workshopName: '', phone: '', address: '' },
  });
  const selectedRole = watch('role');

  const onSubmit = async (data: RegisterFormData) => {
    setIsSubmitting(true);
    try {
      await registerAuth({
        name: data.name,
        email: data.email,
        password: data.password,
        role: data.role as UserRole,
        ...(data.role === 'WORKSHOP_ADMIN' ? {
          workshopName: data.workshopName,
          phone: data.phone || undefined,
          address: data.address || undefined,
        } : {}),
      });
      success('Cuenta creada', 'Tu cuenta de ENGRAIN ya está lista.');
      navigate(data.role === 'WORKSHOP_ADMIN' ? '/workshop' : '/owner');
    } catch (err: any) {
      toastError('Error al crear cuenta', err.message || 'No fue posible registrar el usuario');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">Crea tu cuenta</h1>
        <p className="text-xs text-graphite-400 sm:text-sm">Únete al ecosistema digital de confianza vehicular.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-graphite-400">Tipo de cuenta</label>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setValue('role', 'OWNER')} className={cn('flex flex-col items-center justify-center rounded-xl border p-3.5 text-center transition-all', selectedRole === 'OWNER' ? 'border-brand bg-brand/10 text-brand ring-1 ring-brand/30' : 'border-graphite-600/60 bg-graphite-800 text-graphite-400 hover:border-graphite-500 hover:text-platinum')}>
              <Shield className="mb-1 h-5 w-5" /><span className="text-xs font-bold">Propietario</span><span className="mt-0.5 text-[10px] text-graphite-400">Gestiona tus vehículos</span>
            </button>
            <button type="button" onClick={() => setValue('role', 'WORKSHOP_ADMIN')} className={cn('flex flex-col items-center justify-center rounded-xl border p-3.5 text-center transition-all', selectedRole === 'WORKSHOP_ADMIN' ? 'border-brand bg-brand/10 text-brand ring-1 ring-brand/30' : 'border-graphite-600/60 bg-graphite-800 text-graphite-400 hover:border-graphite-500 hover:text-platinum')}>
              <Wrench className="mb-1 h-5 w-5" /><span className="text-xs font-bold">Taller mecánico</span><span className="mt-0.5 text-[10px] text-graphite-400">Órdenes y servicios</span>
            </button>
          </div>
        </div>

        <Input label="Tu nombre" placeholder="Ej. Roberto Sánchez" leftIcon={<UserIcon className="h-4 w-4" />} error={errors.name?.message} {...register('name')} />
        <Input label="Correo electrónico" type="email" placeholder="nombre@correo.com" leftIcon={<Mail className="h-4 w-4" />} error={errors.email?.message} {...register('email')} />

        {selectedRole === 'WORKSHOP_ADMIN' && <div className="space-y-4 rounded-xl border border-graphite-700 bg-graphite-900/60 p-4">
          <div><h2 className="text-sm font-bold text-white">Datos del taller</h2><p className="mt-1 text-xs leading-5 text-graphite-400">El taller quedará creado como no verificado hasta completar una validación de identidad.</p></div>
          <Input label="Nombre del taller" placeholder="Ej. Taller Central" leftIcon={<Building2 className="h-4 w-4" />} error={errors.workshopName?.message} {...register('workshopName')} />
          <Input label="Teléfono (opcional)" type="tel" placeholder="8888-8888" leftIcon={<Phone className="h-4 w-4" />} error={errors.phone?.message} {...register('phone')} />
          <Input label="Dirección (opcional)" placeholder="Provincia, cantón y señas" leftIcon={<MapPin className="h-4 w-4" />} error={errors.address?.message} {...register('address')} />
          <p className="text-xs leading-5 text-graphite-400">Crear la cuenta no verifica la identidad legal ni da acceso a vehículos. Cada propietario autoriza el acceso desde su cuenta.</p>
        </div>}

        <Input label="Contraseña" type="password" placeholder="Mínimo 8 caracteres" leftIcon={<Lock className="h-4 w-4" />} helperText="Debe contener entre 8 y 128 caracteres." error={errors.password?.message} {...register('password')} />
        <Button type="submit" size="lg" className="mt-3 w-full" isLoading={isSubmitting} rightIcon={<ArrowRight className="h-4 w-4" />}>Crear cuenta</Button>
      </form>

      <div className="border-t border-graphite-800 pt-4 text-center text-xs text-graphite-400">¿Ya tienes cuenta?{' '}<Link to="/login" className="font-semibold text-brand hover:underline">Iniciar sesión</Link></div>
    </div>
  );
};
