import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../components/layout/Sidebar';
import { Navbar } from '../components/layout/Navbar';
import { MobileNav } from '../components/layout/MobileNav';
import { BottomNav } from '../components/layout/BottomNav';
import { Badge } from '../components/ui/Badge';
import { useAuth } from '../context/AuthContext';

export const WorkshopLayout: React.FC = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isDemo } = useAuth();

  return (
    <div className="min-h-screen bg-carbon text-ink flex">
      {/* Desktop Sidebar */}
      <Sidebar
        type="workshop"
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed(!isCollapsed)}
      />

      {/* Mobile Sidebar */}
      <MobileNav
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        type="workshop"
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          type="workshop"
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
        {/* Demo mode badge */}
        {isDemo && (
          <div className="flex justify-center border-b border-primary-100 bg-primary-50 py-2">
            <Badge variant="info" size="sm">Modo demostración</Badge>
          </div>
        )}
        <main id="main-content" className="flex-1 p-4 pb-28 sm:p-6 md:pb-6 lg:p-8 max-w-7xl w-full mx-auto animate-in fade-in duration-200">
          <Outlet />
        </main>
      </div>
      <BottomNav type="workshop" onMore={() => setMobileMenuOpen(true)} />
    </div>
  );
};
