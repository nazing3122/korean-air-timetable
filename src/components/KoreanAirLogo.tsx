interface KoreanAirLogoProps {
  className?: string;
  /** 'light' = 다크 네이비 배경 위 화이트 마크, 'dark' = 화이트 배경 위 딥네이비(#051766) 마크 */
  variant?: 'light' | 'dark';
}

/**
 * 2025 대한항공(Korean Air) 신규 CI 모노크롬 태극 엠블럼 SVG
 */
export function KoreanAirLogo({
  className = 'w-7 h-7',
  variant = 'light',
}: KoreanAirLogoProps) {
  const fill = variant === 'light' ? '#FFFFFF' : '#051766';

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label="대한항공 로고"
    >
      {/* 상단 외곽 초승달 곡선 */}
      <path
        d="M 10.5 46 C 12 22 30 7 52 7 C 70 7 84 18 89 35 C 82 22 68 14 51 14 C 31 14 16 27 11.5 46 Z"
        fill={fill}
      />
      {/* 하단 외곽 초승달 곡선 (180도 점대칭) */}
      <path
        d="M 89.5 54 C 88 78 70 93 48 93 C 30 93 16 82 11 65 C 18 78 32 86 49 86 C 69 86 84 73 88.5 54 Z"
        fill={fill}
      />
      {/* 중앙 태극 S-리본 곡선 */}
      <path
        d="M 10 47 C 11 65 21 76 35 76 C 46 76 51 67 54 55 C 57 44 61 36 70 36 C 80 36 87 43 89.5 55 C 90 36 80 24 66 24 C 54 24 49 33 46 45 C 43 56 39 64 30 64 C 20 64 13 57 10 47 Z"
        fill={fill}
      />
    </svg>
  );
}
