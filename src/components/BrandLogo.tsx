import { useState } from 'react';

interface BrandLogoProps {
  variant: 'safco' | 'papaya';
  className?: string;
}

export function BrandLogo({ variant, className = 'h-14 w-auto' }: BrandLogoProps) {
  const [hasError, setHasError] = useState(false);

  const isSafco = variant === 'safco';
  const src = isSafco
    ? '/assets/aistudio/d_5a1f5056.PNG'
    : '/assets/aistudio/a_0cee8504.PNG';
  const alt = isSafco
    ? 'SAFCO — South American Fruit Company'
    : 'Mais Papaya — Mais saudável, Mais doce';

  if (hasError) {
    return (
      <div
        className={`flex items-center justify-center rounded-lg border border-[#DCE5DF] bg-[#F6F8F7] px-4 py-2 text-center ${className}`}
      >
        <span className="font-display text-sm font-bold tracking-tight text-[#005221]">
          {isSafco ? 'SAFCO' : 'Mais Papaya'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`object-contain select-none ${className}`}
    />
  );
}
