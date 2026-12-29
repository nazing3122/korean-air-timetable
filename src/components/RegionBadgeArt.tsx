import { CountryFlag } from './CountryFlag';

interface RegionBadgeArtProps {
  regionId: string;
  size?: 'sm' | 'md';
}

/**
 * 권역별 컬러 일러스트 / 공식 국기 아이콘
 * - 일본(🇯🇵), 중국·대만(🇨🇳), 환승전용내항기(🇰🇷): 공식 SVG 국기
 * - 유럽(유럽 성), 미주(자유의 여신상), 동남아(야자수), 대양주(캥거루),
 *   몽골·중앙아(달리는 말), 중동(모스크 돔): 모든 OS에서 동일하게 보이는 컬러 SVG 일러스트
 */
export function RegionBadgeArt({
  regionId,
  size = 'sm',
}: RegionBadgeArtProps) {
  const dim = size === 'md' ? 'w-4 h-4' : 'w-[15px] h-[15px]';

  switch (regionId) {
    case 'japan':
      return <CountryFlag countryCode="jp" size={size} />;

    case 'china':
      return <CountryFlag countryCode="cn" size={size} />;

    case 'domestic_transfer':
      return <CountryFlag countryCode="kr" size={size} />;

    case 'europe':
      // 유럽 성 일러스트 (🏰)
      return (
        <svg
          viewBox="0 0 24 24"
          className={`${dim} shrink-0`}
          aria-hidden="true"
        >
          {/* 좌우·중앙 붉은 지붕 */}
          <polygon points="3,10 5.5,5 8,10" fill="#DC2626" />
          <polygon points="16,10 18.5,5 21,10" fill="#DC2626" />
          <polygon points="9,8.5 12,2.5 15,8.5" fill="#EF4444" />
          {/* 깃발 */}
          <rect x="11.7" y="1" width="0.8" height="2" fill="#94A3B8" />
          <polygon points="12.5,1 15,1.8 12.5,2.6" fill="#F59E0B" />
          {/* 성벽 */}
          <rect x="3.5" y="10" width="4" height="11" fill="#E2E8F0" />
          <rect x="16.5" y="10" width="4" height="11" fill="#E2E8F0" />
          <rect x="7.5" y="8.5" width="9" height="12.5" fill="#F8FAFC" />
          <rect x="3" y="20.5" width="18" height="1.5" rx="0.5" fill="#94A3B8" />
          {/* 아치형 성문 & 창문 */}
          <path d="M10 21v-4.2a2 2 0 0 1 4 0V21z" fill="#78350F" />
          <rect x="11" y="10.5" width="2" height="2.4" rx="1" fill="#3B82F6" />
          <rect x="4.8" y="12.5" width="1.4" height="2" rx="0.5" fill="#64748B" />
          <rect x="17.8" y="12.5" width="1.4" height="2" rx="0.5" fill="#64748B" />
        </svg>
      );

    case 'americas':
      // 자유의 여신상 일러스트 (🗽)
      return (
        <svg
          viewBox="0 0 24 24"
          className={`${dim} shrink-0`}
          aria-hidden="true"
        >
          {/* 횃불 불꽃 */}
          <path d="M7.4 2.2c.9 1.1 1.2 2 .3 2.9-.8-.5-1.1-1.6-.3-2.9z" fill="#F59E0B" />
          <rect x="6.7" y="4.9" width="1.8" height="1.4" rx="0.3" fill="#D97706" />
          {/* 팔 & 횃불대 */}
          <path d="M7.6 6.3L9.5 11.2" stroke="#2DD4BF" strokeWidth="1.9" strokeLinecap="round" />
          {/* 왕관 뿔 */}
          <path
            d="M11 6.8l-1-1.8M12.5 6.2V4.2M14 6.4l.8-1.8M15.3 7.2l1.4-1.3"
            stroke="#14B8A6"
            strokeWidth="1.1"
            strokeLinecap="round"
          />
          {/* 머리 & 몸체 */}
          <circle cx="13" cy="8.5" r="2.1" fill="#5EEAD4" />
          <path d="M10 11.2h6l1.3 10.3H8.7L10 11.2z" fill="#2DD4BF" />
          <path d="M11 11.5l-1 10M13.5 11.5l.6 10" stroke="#0F766E" strokeWidth="0.7" opacity="0.55" />
          {/* 받침대 */}
          <rect x="7" y="21" width="12" height="1.8" rx="0.5" fill="#94A3B8" />
        </svg>
      );

    case 'southeast_asia':
      // 열대 야자수 일러스트 (🌴)
      return (
        <svg
          viewBox="0 0 24 24"
          className={`${dim} shrink-0`}
          aria-hidden="true"
        >
          {/* 모래섬 */}
          <ellipse cx="12" cy="21" rx="6.5" ry="1.6" fill="#FBBF24" />
          {/* 휘어진 줄기 */}
          <path
            d="M11.6 20.6C10.8 16.5 11.3 12.6 13 9"
            stroke="#92400E"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
          {/* 야자잎 5갈래 */}
          <path d="M13 8.8C10 6.5 6.5 7 4.2 9.5c2.7-.5 5.4-.2 8.8-.7z" fill="#16A34A" />
          <path d="M13 8.8C10.8 5 7.5 3.6 5 4.8c2.6.8 5.2 2 8 4z" fill="#22C55E" />
          <path d="M13 8.8c1-3.5 3.8-5.2 6.8-4.2-2.4 1.1-4.5 2.4-6.8 4.2z" fill="#22C55E" />
          <path d="M13 8.8c3.2-1.2 6.2-.2 8 2.4-2.5-.8-5.1-1.3-8-2.4z" fill="#15803D" />
          <path d="M13 9c2.2 1 3.9 2.7 4.6 5.2-1.7-1.8-3.1-3.4-4.6-5.2z" fill="#16A34A" />
          {/* 코코넛 */}
          <circle cx="12.2" cy="9.8" r="1.1" fill="#78350F" />
          <circle cx="14.1" cy="9.9" r="1.0" fill="#78350F" />
        </svg>
      );

    case 'oceania':
      // 호주 캥거루 일러스트 (🦘)
      return (
        <svg
          viewBox="0 0 24 24"
          className={`${dim} shrink-0`}
          aria-hidden="true"
        >
          {/* 꼬리 */}
          <path
            d="M13.5 16.5c3 1.2 6 1.2 8.2.2"
            stroke="#C2410C"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
          {/* 몸통 & 뒷다리 */}
          <path
            d="M7.5 8.5c2.5 0 5.5 2.2 7 5.2 1 2-.2 4.5-2.5 5l-3.5 1.8c-.6.3-1.2-.2-.9-.8l1.7-2.6c-2-.4-3.3-2-3.5-4.1L5.8 9.2c0-.5.8-.7 1.7-.7z"
            fill="#EA580C"
          />
          {/* 목 & 머리 & 귀 */}
          <path
            d="M6.4 9.5L4.5 6.2c-.3-.5 0-1.1.6-1.1h2.4l1.2 3.5"
            fill="#EA580C"
          />
          <path d="M6.6 5.2L7.3 2.5M7.7 5.3L8.9 3.0" stroke="#C2410C" strokeWidth="1.2" strokeLinecap="round" />
          {/* 배 밝은 톤 */}
          <path d="M8.5 13c1 .8 2 1.3 3.2 1.2" stroke="#FDBA74" strokeWidth="1.2" strokeLinecap="round" />
          {/* 발 */}
          <path d="M7.2 20.5h3.5" stroke="#9A3412" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'mongolia':
      // 몽골·중앙아 달리는 말 일러스트 (🐎)
      return (
        <svg
          viewBox="0 0 24 24"
          className={`${dim} shrink-0`}
          aria-hidden="true"
        >
          {/* 꼬리 */}
          <path
            d="M17.5 11.2c2.2-.2 3.6.8 4.2 2.5"
            stroke="#78350F"
            strokeWidth="1.9"
            strokeLinecap="round"
            fill="none"
          />
          {/* 몸통 */}
          <path
            d="M6.8 11.2c2.4-1.6 7.5-1.8 10.8-.2.8.4 1.2 1.5.9 2.6-.3 1.2-1.4 1.9-2.8 1.9H8.8c-1.5 0-2.5-.9-2.5-2.2 0-.9.1-1.6.5-2.1z"
            fill="#B45309"
          />
          {/* 목 & 머리 */}
          <path
            d="M7.8 11.4L5.6 6.8l-2.6 1.5c-.4.2-.4.8 0 1l2.1.8 1.4 3.2"
            fill="#B45309"
          />
          {/* 갈기 */}
          <path d="M6.2 6.8c1 .8 1.7 2 2.2 3.4" stroke="#78350F" strokeWidth="1.5" strokeLinecap="round" />
          {/* 다리 4개 */}
          <path
            d="M8.5 15.2l-2.2 4.8M10.4 15.3l-.3 4.7M15.4 15.2l1.6 4.8M17.2 15l2.8 3.6"
            stroke="#92400E"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'middle_east':
      // 중동 모스크 돔 일러스트 (🕌)
      return (
        <svg
          viewBox="0 0 24 24"
          className={`${dim} shrink-0`}
          aria-hidden="true"
        >
          <path d="M12 4.5c-3.5 2-5.5 4.8-5.5 7.5h11c0-2.7-2-5.5-5.5-7.5z" fill="#F59E0B" />
          <rect x="11.6" y="2" width="0.8" height="2.6" fill="#D97706" />
          <rect x="5" y="12" width="14" height="9" rx="1" fill="#F8FAFC" />
          <rect x="3" y="9" width="2" height="12" fill="#E2E8F0" />
          <rect x="19" y="9" width="2" height="12" fill="#E2E8F0" />
          <path d="M10 21v-4.5a2 2 0 0 1 4 0V21z" fill="#0F766E" />
        </svg>
      );

    default:
      return (
        <svg
          viewBox="0 0 24 24"
          className={`${dim} shrink-0`}
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" fill="#3B82F6" />
          <path d="M3 12h18M12 3a12 12 0 0 1 0 18M12 3a12 12 0 0 0 0 18" stroke="#FFFFFF" strokeWidth="1.5" fill="none" />
        </svg>
      );
  }
}
