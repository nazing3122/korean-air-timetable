import { getCountryByAirport } from '../utils/airportCountry';

interface CountryFlagProps {
  airportCode?: string;
  countryCode?: string;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Windows/Mac/iOS/Android 어디서나 깨지지 않는 공식 4:3 벡터 SVG 국기 배지
 */
export function CountryFlag({
  airportCode,
  countryCode,
  size = 'sm',
  className = '',
}: CountryFlagProps) {
  const info = airportCode ? getCountryByAirport(airportCode) : null;
  const code = (countryCode ?? info?.code)?.toLowerCase();
  if (!code) return null;

  const sizeClass =
    size === 'md' ? 'w-[18px] h-[13.5px]' : 'w-[16px] h-[12px]';

  return (
    <img
      src={`./flags/${code}.svg`}
      alt={info ? `${info.nameKo} 국기` : ''}
      title={info?.nameKo}
      loading="lazy"
      decoding="async"
      className={`${sizeClass} rounded-[2px] object-cover ring-1 ring-slate-900/15 shrink-0 inline-block ${className}`}
    />
  );
}
