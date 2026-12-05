import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, Lock, User as UserIcon, ArrowRight, Wrench, Shield, Building2, Phone, MapPin } from 'lucide-react';
import { Input } from '../components/ui/Input';
import { PasswordInput } from '../components/ui/PasswordInput';
import { Button } from '../components/ui/Button';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { UserRole } from '../types/auth';
import { cn } from '../lib/cn';
import { privacyService, type PrivacyDocument } from '../services/privacyService';

const registerSchema = z.object({
  name: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres'),
  email: z.string().trim().email('Ingresa un correo electrónico válido'),
  password: z
    .string()
    .min(8, 'La contraseña debe tener entre 8 y 128 caracteres')
    .max(128, 'La contraseña no puede exceder 128 caracteres')
    .refine((value) => new TextEncoder().encode(value).length <= 72, 'La contraseña no puede superar 72 bytes en UTF-8'),
  role: z.enum(['OWNER', 'WORKSHOP_ADMIN']),
  workshopName: z.string().trim().optional(),
  workshopInviteCode: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
  acceptedTerms: z.boolean(),
  acceptedPrivacy: z.boolean(),
}).superRefine((data, context) => {
  if (data.role === 'WORKSHOP_ADMIN' && (data.workshopName?.length ?? 0) < 2) {
    context.addIssue({ code: 'custom', path: ['workshopName'], message: 'Ingresa el nombre del taller.' });
  }
  if (data.role === 'WORKSHOP_ADMIN' && (data.workshopInviteCode?.length ?? 0) < 32) {
    context.addIssue({ code: 'custom', path: ['workshopInviteCode'], message: 'Solicita una invitación válida al equipo ENGRAIN.' });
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
  const [legalDocuments, setLegalDocuments] = useState<PrivacyDocument[]>([]);
  const [legalDocumentsError, setLegalDocumentsError] = useState('');
  const [legalDocumentsLoading, setLegalDocumentsLoading] = useState(true);
  useEffect(() => {
    void privacyService.documents().then(({ documents }) => setLegalDocuments(documents)).catch(() => setLegalDocumentsError('No se pudieron cargar los documentos vigentes.')).finally(() => setLegalDocumentsLoading(false));
  }, []);
  const termsDocument = legalDocuments.find((document) => document.type === 'TERMS');
  const privacyDocument = legalDocuments.find((document) => document.type === 'PRIVACY_POLICY');
  const hasIncompleteLegalDocuments = !termsDocument || !privacyDocument;

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: initialRole,
      workshopName: '',
      workshopInviteCode: '',
      phone: '',
      address: '',
      acceptedTerms: false,
      acceptedPrivacy: false,
    },
  });

  const selectedRole = watch('role');

  const onSubmit = async (data: RegisterFormData) => {
    if (hasIncompleteLegalDocuments) { setLegalDocumentsError('El registro está pausado hasta que estén publicados ambos documentos vigentes.'); return; }
    if (termsDocument && !data.acceptedTerms) { setLegalDocumentsError('Debes aceptar los términos vigentes para continuar.'); return; }
    if (privacyDocument && !data.acceptedPrivacy) { setLegalDocumentsError('Debes confirmar que leíste la política de privacidad.'); return; }
    setIsSubmitting(true);
    try {
      await registerAuth({
        name: data.name,
        email: data.email,
        password: data.password,
        role: data.role as UserRole,
        ...(termsDocument && privacyDocument ? { acceptedDocumentIds: [termsDocument.id, privacyDocument.id] } : {}),
        ...(data.role === 'WORKSHOP_ADMIN' ? {
          workshopName: data.workshopName,
          workshopInviteCode: data.workshopInviteCode,
          phone: data.phone || undefined,
          address: data.address || undefined,
        } : {}),
      });
      success('Cuenta creada', 'Bienvenido a ENGRAIN — Driving Trust');
      if (data.role === 'WORKSHOP_ADMIN') {
        navigate('/workshop');
      } else {
        navigate('/owner');
      }
    } catch (err: any) {
      toastError('Error al crear cuenta', err.message || 'No fue posible registrar el usuario');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight text-ink">
          Crea tu cuenta
        </h1>
        <p className="text-xs sm:text-sm text-graphite-400">
          Únete al ecosistema digital de confianza vehicular.
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Role Selection Cards */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-graphite-400">
            Tipo de Cuenta
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setValue('role', 'OWNER', { shouldValidate: true })}
              className={cn(
                'flex flex-col items-center justify-center p-3.5 rounded-xl border text-center transition-all select-none',
                selectedRole === 'OWNER'
                  ? 'bg-brand/10 border-brand text-brand ring-1 ring-brand/30'
                  : 'bg-graphite-800 border-graphite-600/60 text-graphite-400 hover:text-platinum hover:border-graphite-500'
              )}
            >
              <Shield className="w-5 h-5 mb-1 text-inherit" />
              <span className="text-xs font-bold">Propietario</span>
              <span className="text-[10px] text-graphite-400 mt-0.5">Control de mi auto</span>
            </button>

            <button
              type="button"
              onClick={() => setValue('role', 'WORKSHOP_ADMIN', { shouldValidate: true })}
              className={cn(
                'flex flex-col items-center justify-center p-3.5 rounded-xl border text-center transition-all select-none',
                selectedRole === 'WORKSHOP_ADMIN'
                  ? 'bg-brand/10 border-brand text-brand ring-1 ring-brand/30'
                  : 'bg-graphite-800 border-graphite-600/60 text-graphite-400 hover:text-platinum hover:border-graphite-500'
              )}
            >
              <Wrench className="w-5 h-5 mb-1 text-inherit" />
              <span className="text-xs font-bold">Taller Mecánico</span>
              <span className="text-[10px] text-graphite-400 mt-0.5">Gestión y órdenes</span>
            </button>
          </div>
        </div>

        <Input
          label="Nombre Completo"
          placeholder="Ej. Roberto Sánchez"
          leftIcon={<UserIcon className="w-4 h-4" />}
          error={errors.name?.message}
          {...register('name')}
        />

        <Input
          label="Correo Electrónico"
          type="email"
          placeholder="nombre@taller.com"
          leftIcon={<Mail className="w-4 h-4" />}
          error={errors.email?.message}
          {...register('email')}
        />

        {selectedRole === 'WORKSHOP_ADMIN' && <div className="space-y-4 rounded-xl border border-graphite-700 bg-graphite-900/60 p-4">
          <div><h2 className="text-sm font-bold text-white">Datos del taller</h2><p className="mt-1 text-xs leading-5 text-graphite-400">El taller se crea como no verificado. No tendrá acceso a vehículos hasta que su propietario lo autorice.</p></div>
          <Input label="Nombre del taller" placeholder="Ej. Taller Central" leftIcon={<Building2 className="w-4 h-4" />} error={errors.workshopName?.message} {...register('workshopName')} />
          <Input label="Código de invitación" placeholder="Código proporcionado por ENGRAIN" autoComplete="off" error={errors.workshopInviteCode?.message} {...register('workshopInviteCode')} />
          <Input label="Teléfono (opcional)" type="tel" placeholder="8888-8888" leftIcon={<Phone className="w-4 h-4" />} error={errors.phone?.message} {...register('phone')} />
          <Input label="Dirección (opcional)" placeholder="Provincia, cantón y señas" leftIcon={<MapPin className="w-4 h-4" />} error={errors.address?.message} {...register('address')} />
          <p className="text-xs leading-5 text-graphite-400">Crear la cuenta no verifica la identidad legal ni da acceso a vehículos. Cada propietario autoriza el acceso desde su cuenta.</p>
        </div>}

        <PasswordInput
          label="Contraseña"
          placeholder="Mínimo 8 caracteres"
          leftIcon={<Lock className="w-4 h-4" />}
          helperText="Debe contener entre 8 y 128 caracteres y no superar 72 bytes UTF-8."
          error={errors.password?.message}
          {...register('password')}
        />

        {termsDocument && privacyDocument && <div className="space-y-3 rounded-xl border border-line p-4 text-sm text-ink">
          <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" {...register('acceptedTerms')} onClick={() => setLegalDocumentsError('')} /><span>Acepto los <strong>{termsDocument.title}</strong>, versión {termsDocument.version}.</span></label>
          <label className="flex items-start gap-2"><input type="checkbox" className="mt-1" {...register('acceptedPrivacy')} onClick={() => setLegalDocumentsError('')} /><span>Confirmo que leí la <strong>{privacyDocument.title}</strong>, versión {privacyDocument.version}.</span></label>
          {[termsDocument, privacyDocument].map((document) => <details key={document.id} className="rounded-lg bg-surface p-3"><summary className="cursor-pointer font-semibold">Leer {document.title}</summary><div className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap text-xs leading-5">{document.content}</div><p className="mt-2 text-[10px] text-muted">SHA-256 {document.contentSha256}</p></details>)}
        </div>}
        {legalDocumentsLoading && <p role="status" className="text-xs text-muted">Cargando términos y política de privacidad vigentes…</p>}
        {!legalDocumentsLoading && hasIncompleteLegalDocuments && <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">El registro se habilitará cuando estén publicados los términos y la política de privacidad vigentes.</p>}
        {legalDocumentsError && <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">{legalDocumentsError}</p>}

        <Button
          type="submit"
          size="lg"
          className="w-full mt-3"
          isLoading={isSubmitting}
          disabled={legalDocumentsLoading || hasIncompleteLegalDocuments || Boolean(legalDocumentsError)}
          rightIcon={<ArrowRight className="w-4 h-4" />}
        >
          Crear Cuenta
        </Button>
      </form>

      <div className="pt-4 border-t border-graphite-800 text-center text-xs text-graphite-400">
        ¿Ya tienes cuenta en la plataforma?{' '}
        <Link to="/login" className="text-brand hover:underline font-semibold">
          Iniciar sesión
        </Link>
      </div>
    </div>
  );
};
