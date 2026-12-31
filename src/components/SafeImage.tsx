import { useState, useEffect } from 'react';
import { User } from 'lucide-react';
import { safeImageUrl } from '../utils/format';

interface SafeImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  fallbackText?: string;
  fallbackIconClassName?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackText,
  fallbackIconClassName = 'h-6 w-6 text-slate-400',
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const validatedSrc = safeImageUrl(src);

  useEffect(() => {
    setFailed(false);
  }, [validatedSrc]);

  if (!validatedSrc || failed) {
    const initial = fallbackText?.trim().charAt(0).toUpperCase();
    return (
      <div
        className={`flex items-center justify-center bg-slate-100 text-slate-500 select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        {initial ? (
          <span className="font-display font-semibold text-base text-slate-500">{initial}</span>
        ) : (
          <User className={fallbackIconClassName} aria-hidden="true" />
        )}
      </div>
    );
  }

  return (
    <img
      src={validatedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
