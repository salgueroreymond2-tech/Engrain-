import React from 'react';

type Props = { image: string; children: React.ReactNode; minHeight?: string };

export const ParallaxSection: React.FC<Props> = ({ image, children, minHeight = '520px' }) => (
  <section
    className="parallax-section relative flex items-center overflow-hidden bg-carbon bg-cover bg-center bg-scroll"
    style={{ minHeight, backgroundImage: `linear-gradient(rgba(32, 40, 48, .62), rgba(32, 40, 48, .70)), url(${image})` }}
  >
    <div className="relative z-10 mx-auto w-full max-w-7xl px-6 py-24 lg:px-10">{children}</div>
  </section>
);
