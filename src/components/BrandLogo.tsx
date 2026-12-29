interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-9 h-9 rounded-lg',
  lg: 'w-14 h-14 rounded-2xl',
} as const;

export function BrandLogo({ size = 'sm', className = '' }: BrandLogoProps) {
  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden bg-[#FF4500] shrink-0 ${SIZE_MAP[size]} ${className}`}
    >
      <img
        src="/assets/aistudio/phototune.ai_1798465996_473ccc3a.png"
        alt="DealHob logo"
        className="w-full h-full object-cover scale-[1.85]"
      />
    </span>
  );
}
