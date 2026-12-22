import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';

interface EditorialImageProps {
  src?: string;
  alt: string;
  caption?: string;
  aspectClass?: string;
  className?: string;
  priority?: boolean;
}

export const EditorialImage: React.FC<EditorialImageProps> = ({
  src,
  alt,
  caption,
  aspectClass = 'aspect-[4/3]',
  className = '',
  priority = false,
}) => {
  const [failed, setFailed] = useState(false);

  return (
    <figure className={className}>
      <div className={`relative w-full overflow-hidden bg-[#EFEAE0] ${aspectClass}`}>
        {src && !failed ? (
          <img
            src={src}
            alt={alt}
            loading={priority ? 'eager' : 'lazy'}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#EFEAE0] via-[#E7DFD2] to-[#DDD3C3] p-6 text-center">
            <BookOpen className="h-6 w-6 text-[#767066] mb-2" strokeWidth={1.5} />
            <span className="font-display text-sm italic text-[#57524A] max-w-[22ch] line-clamp-2">
              {alt}
            </span>
          </div>
        )}
      </div>
      {caption && (
        <figcaption className="mt-2 font-editorial text-xs italic text-[#767066] leading-snug">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};
