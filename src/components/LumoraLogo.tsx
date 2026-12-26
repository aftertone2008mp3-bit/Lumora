interface LumoraLogoProps {
  showWordmark?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  tone?: 'light' | 'dark';
  animated?: boolean;
  className?: string;
}

const SIZE_CONFIG: Record<NonNullable<LumoraLogoProps['size']>, { icon: number; wordmark: string; gap: string }> = {
  xs: { icon: 22, wordmark: 'text-[12px] tracking-[0.26em]', gap: 'gap-2' },
  sm: { icon: 28, wordmark: 'text-[13px] tracking-[0.28em]', gap: 'gap-2' },
  md: { icon: 36, wordmark: 'text-[15px] tracking-[0.30em]', gap: 'gap-2.5' },
  lg: { icon: 48, wordmark: 'text-[20px] tracking-[0.32em]', gap: 'gap-3' },
  xl: { icon: 72, wordmark: 'text-[24px] tracking-[0.34em]', gap: 'gap-4' },
};

// Exact traced paths from Logo Concept No. 12 (viewBox 0 0 256 256)
const CRESCENT_PATH =
  'M 148.5 22.6 C 146.6 23.8, 140.2 27.2, 135.9 30.4 C 131.6 33.6, 125.7 38.2, 121.5 42.6 C 117.2 47.0, 112.6 52.8, 109.3 57.7 C 106.0 62.5, 103.0 67.9, 100.8 72.8 C 98.7 77.6, 96.8 83.0, 95.7 87.9 C 94.6 92.7, 94.2 98.1, 94.0 103.0 C 93.8 107.8, 93.9 113.2, 94.5 118.1 C 95.0 122.9, 96.1 128.3, 97.5 133.1 C 98.9 138.0, 100.9 143.4, 103.3 148.2 C 105.6 153.1, 108.9 158.5, 112.1 163.3 C 115.3 168.1, 119.5 173.7, 123.5 178.1 C 127.6 182.6, 132.9 187.3, 137.3 191.2 C 141.6 195.0, 150.9 200.0, 150.8 202.0 C 150.7 204.1, 141.3 203.7, 136.6 203.8 C 131.9 203.9, 126.3 203.6, 121.5 202.7 C 116.7 201.8, 111.2 200.3, 106.4 198.4 C 101.6 196.5, 96.1 194.1, 91.3 190.9 C 86.5 187.7, 80.5 182.8, 76.2 178.4 C 71.9 174.0, 67.4 168.2, 64.3 163.3 C 61.2 158.5, 58.7 153.1, 56.9 148.2 C 55.0 143.4, 53.7 138.0, 52.9 133.1 C 52.0 128.3, 51.5 122.9, 51.5 118.1 C 51.5 113.2, 52.0 107.8, 52.9 103.0 C 53.8 98.1, 55.2 92.7, 57.0 87.9 C 58.8 83.0, 61.3 77.6, 64.3 72.8 C 67.3 67.9, 71.4 62.2, 75.6 57.7 C 79.8 53.1, 85.8 48.0, 90.6 44.4 C 95.4 40.8, 100.9 37.6, 105.7 35.0 C 110.5 32.5, 116.0 30.3, 120.8 28.6 C 125.6 27.0, 131.6 25.5, 135.9 24.6 C 140.2 23.6, 145.5 22.9, 147.5 22.6 C 149.5 22.3, 150.3 21.3, 148.5 22.6 Z';

const RIBBON_PATH =
  'M 116.6 53.4 C 115.9 55.3, 112.1 62.6, 110.9 67.3 C 109.7 71.9, 108.9 77.5, 109.1 82.4 C 109.4 87.2, 110.3 92.6, 112.2 97.5 C 114.1 102.3, 117.2 107.9, 120.9 112.6 C 124.6 117.2, 130.5 122.8, 135.2 126.6 C 139.9 130.4, 145.5 133.4, 150.3 136.4 C 155.1 139.3, 160.6 141.8, 165.4 145.0 C 170.2 148.2, 176.5 152.2, 180.5 156.5 C 184.5 160.7, 188.4 166.7, 190.4 171.6 C 192.4 176.4, 193.1 181.8, 192.8 186.7 C 192.5 191.5, 191.0 196.9, 188.7 201.8 C 186.4 206.6, 182.4 212.5, 178.4 216.8 C 174.3 221.2, 166.7 226.5, 163.3 229.0 C 159.9 231.5, 157.2 233.6, 157.2 232.4 C 157.1 231.3, 161.5 225.8, 163.0 221.7 C 164.5 217.5, 166.7 211.4, 166.8 206.6 C 166.9 201.7, 165.7 196.3, 163.6 191.5 C 161.5 186.6, 157.6 181.1, 153.6 176.4 C 149.6 171.7, 143.5 166.6, 138.6 162.1 C 133.8 157.6, 127.8 152.9, 123.5 148.2 C 119.3 143.6, 114.9 138.0, 112.1 133.1 C 109.3 128.3, 107.3 122.9, 105.9 118.1 C 104.6 113.2, 103.9 107.8, 103.6 103.0 C 103.4 98.1, 103.6 92.7, 104.2 87.9 C 104.8 83.0, 105.9 77.6, 107.4 72.8 C 108.9 67.9, 112.3 60.5, 113.6 57.7 C 114.8 54.8, 114.7 55.7, 115.1 55.0 C 115.6 54.3, 117.2 51.4, 116.6 53.4 Z';

const STAR_PATH =
  'M 175.68 61.11 Q 178.77 87.86 204.50 90.95 Q 178.77 94.04 175.68 120.80 Q 172.59 94.04 146.87 90.95 Q 172.59 87.86 175.68 61.11 Z';

/**
 * Official LUMORA Brand Identity (Logo Concept No. 12):
 * crescent outer form, flowing S-shaped inner ribbon, and four-point celestial star.
 */
export function LumoraLogo({
  showWordmark = true,
  size = 'md',
  tone = 'light',
  animated = false,
  className = '',
}: LumoraLogoProps) {
  const cfg = SIZE_CONFIG[size];
  const fill = tone === 'dark' ? '#080B10' : '#F2EEE5';
  const wordmarkColor = tone === 'dark' ? 'text-canvas' : 'text-ivory';

  return (
    <span className={`inline-flex items-center ${cfg.gap} select-none whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width={cfg.icon}
        height={cfg.icon}
        viewBox="0 0 256 256"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d={CRESCENT_PATH}
          fill={fill}
          className={animated ? 'lumora-logo-crescent' : undefined}
        />
        <path
          d={RIBBON_PATH}
          fill={fill}
          className={animated ? 'lumora-logo-ribbon' : undefined}
        />
        <path
          d={STAR_PATH}
          fill={fill}
          className={animated ? 'lumora-logo-star' : undefined}
        />
      </svg>
      {showWordmark && (
        <span
          className={`font-sans font-normal uppercase leading-none ${wordmarkColor} ${cfg.wordmark}`}
        >
          LUMORA
        </span>
      )}
    </span>
  );
}
