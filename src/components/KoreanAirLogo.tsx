import { useId } from 'react';

interface KoreanAirLogoProps {
  className?: string;
}

/**
 * 대한항공(Korean Air) 태극 엠블럼 SVG 로고
 * - 레드(#CD2E3A) + 네이비(#00256C) 태극과 화이트 S-프로펠러 곡선
 */
export function KoreanAirLogo({ className = 'w-7 h-7' }: KoreanAirLogoProps) {
  const clipId = useId();

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label="대한항공 로고"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="50" cy="50" r="44" />
        </clipPath>
      </defs>
      {/* Crisp White Halo Ring for High Contrast on Navy Masthead */}
      <circle cx="50" cy="50" r="48" fill="#FFFFFF" />
      <g clipPath={`url(#${clipId})`} transform="rotate(-18 50 50)">
        <rect x="0" y="0" width="100" height="100" fill="#00256C" />
        <path
          d="M 6 50 A 44 44 0 0 1 94 50 A 22 22 0 0 0 50 50 A 22 22 0 0 1 6 50 Z"
          fill="#CD2E3A"
        />
        <path
          d="M 4 50 A 22 22 0 0 0 50 50 A 22 22 0 0 1 96 50"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
