import React from 'react';

type Props = { image: string; children: React.ReactNode; minHeight?: string };

export const ParallaxSection: React.FC<Props> = ({ image, children, minHeight = '520px' }) => (
  <section
    className="parallax-section relative flex items-center overflow-hidden bg-ink bg-cover bg-center bg-scroll md:bg-fixed"
    style={{ minHeight, backgroundImage: `url(${image})` }}
  >
    <div className="absolute inset-0 bg-ink/45" aria-hidden="true" />
    <div className="relative z-10 mx-auto w-full max-w-7xl px-6 py-24 lg:px-10">{children}</div>
  </section>
);
