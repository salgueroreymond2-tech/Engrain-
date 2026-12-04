import React from 'react';
import { AlertCircle, LoaderCircle } from 'lucide-react';

export const AdminLoading: React.FC<{ label?: string }> = ({ label = 'Consultando información autorizada…' }) => <div role="status" className="flex items-center gap-2 rounded-xl border border-line bg-white p-5 text-sm text-muted"><LoaderCircle className="h-4 w-4 animate-spin text-primary" />{label}</div>;
export const AdminError: React.FC<{ message: string }> = ({ message }) => <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{message}</div>;
export const AdminPageHeader: React.FC<{ eyebrow?: string; title: string; description: string }> = ({ eyebrow = 'Administración de plataforma', title, description }) => <div className="mb-6"><p className="text-xs font-bold uppercase tracking-[.14em] text-primary">{eyebrow}</p><h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{title}</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{description}</p></div>;
