import { useEffect, useState } from 'react';
import {
  Headphones,
  Home,
  Shirt,
  Sparkles,
  Utensils,
} from 'lucide-react';
import {
  CATEGORY_VISUAL_THEMES,
  sanitizeHttpUrl,
  type CategoryName,
  type StoreName,
} from '../lib/types';

interface DealVisualProps {
  imageUrl: string;
  title: string;
  category: CategoryName;
  store: StoreName;
  discountPercent?: number;
  aspectClass?: string;
  className?: string;
  compact?: boolean;
}

function CategoryGlyph({ category, className }: { category: CategoryName; className?: string }) {
  switch (category) {
    case 'Electronics':
      return <Headphones className={className} />;
    case 'Fashion':
      return <Shirt className={className} />;
    case 'Beauty':
      return <Sparkles className={className} />;
    case 'Home':
      return <Home className={className} />;
    case 'Food & Dining':
      return <Utensils className={className} />;
  }
}

export function DealVisual({
  imageUrl,
  title,
  category,
  store,
  discountPercent = 0,
  aspectClass = 'aspect-[4/3]',
  className = '',
  compact = false,
}: DealVisualProps) {
  const safeUrl = sanitizeHttpUrl(imageUrl);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [safeUrl]);

  const showImage = Boolean(safeUrl) && !failed;
  const theme = CATEGORY_VISUAL_THEMES[category];

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${theme.bg} ${aspectClass} ${className}`}
    >
      {showImage ? (
        <img
          src={safeUrl}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-4 select-none">
          <div
            className={`${compact ? 'w-8 h-8 rounded-lg' : 'w-14 h-14 rounded-2xl mb-3'} bg-white/90 border border-slate-200/80 flex items-center justify-center ${theme.accent}`}
          >
            <CategoryGlyph category={category} className={compact ? 'w-4 h-4' : 'w-7 h-7'} />
          </div>
          {!compact && (
            <>
              <span className="text-xs font-semibold tracking-wide text-slate-600">{store}</span>
              <span className="text-[11px] text-slate-500 mt-0.5">{theme.label}</span>
            </>
          )}
        </div>
      )}

      {!compact && discountPercent > 0 && (
        <span className="absolute top-3 right-3 bg-slate-900/90 text-white font-mono tabular-nums text-[11px] font-bold px-2 py-1 rounded-md">
          {discountPercent}% off
        </span>
      )}
    </div>
  );
}
