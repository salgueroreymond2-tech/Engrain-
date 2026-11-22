import React, { Suspense } from 'react';
import { RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/query-client';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { router } from './routes';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { AccessibilitySettings } from './components/accessibility/AccessibilitySettings';

export const App: React.FC = () => {
  return (
    <AccessibilityProvider><QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <a className="skip-link" href="#main-content">Saltar al contenido principal</a><Suspense fallback={<div className="min-h-screen bg-white p-8 text-ink" role="status">Cargando sección…</div>}><RouterProvider router={router} /></Suspense><AccessibilitySettings />
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider></AccessibilityProvider>
  );
};
