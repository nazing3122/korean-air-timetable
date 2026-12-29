import { jsPDF } from 'jspdf';
import type {
  CitySchedule,
  DayOfWeek,
  FilterState,
  Flight,
  RegionSchedule,
} from '../types/timetable';
import { getCountryByAirport } from './airportCountry';
import {
  formatMonthLabel,
  getSeasonForMonth,
  getSeasonLabel,
} from './dateAndFilter';

export type PdfExportMode = 'single' | 'by-region';

export interface VectorPdfExportOptions {
  regions: RegionSchedule[];
  selectedMonth: string;
  updatedFormatted: string;
  todayDay: DayOfWeek;
  filters: FilterState;
  stats: {
    regionCount: number;
    cityCount: number;
    flightCount: number;
    updatedCount: number;
  };
  mode: PdfExportMode;
  filename: string;
}

interface RouteGroup {
  route: string;
  isOutbound: boolean;
  flights: Flight[];
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface PdfImageAssets {
  keLogo: string | null;
  flags: Map<string, string>;
  regionIcons: Map<string, string>;
}

// 폰트 및 아이콘 PNG 데이터 캐시 (최초 1회만 생성)
let cachedFontsPromise: Promise<{ regular: string; bold: string }> | null =
  null;
const svgPngCache = new Map<string, string | null>();

const KE_LOGO_LIGHT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 100 100">
  <path d="M 10.5 46 C 12 22 30 7 52 7 C 70 7 84 18 89 35 C 82 22 68 14 51 14 C 31 14 16 27 11.5 46 Z" fill="#FFFFFF"/>
  <path d="M 89.5 54 C 88 78 70 93 48 93 C 30 93 16 82 11 65 C 18 78 32 86 49 86 C 69 86 84 73 88.5 54 Z" fill="#FFFFFF"/>
  <path d="M 10 47 C 11 65 21 76 35 76 C 46 76 51 67 54 55 C 57 44 61 36 70 36 C 80 36 87 43 89.5 55 C 90 36 80 24 66 24 C 54 24 49 33 46 45 C 43 56 39 64 30 64 C 20 64 13 57 10 47 Z" fill="#FFFFFF"/>
</svg>`;

const REGION_ART_SVGS: Record<string, string> = {
  europe: `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24">
    <polygon points="3,10 5.5,5 8,10" fill="#DC2626"/>
    <polygon points="16,10 18.5,5 21,10" fill="#DC2626"/>
    <polygon points="9,8.5 12,2.5 15,8.5" fill="#EF4444"/>
    <rect x="11.7" y="1" width="0.8" height="2" fill="#94A3B8"/>
    <polygon points="12.5,1 15,1.8 12.5,2.6" fill="#F59E0B"/>
    <rect x="3.5" y="10" width="4" height="11" fill="#CBD5E1"/>
    <rect x="16.5" y="10" width="4" height="11" fill="#CBD5E1"/>
    <rect x="7.5" y="8.5" width="9" height="12.5" fill="#F1F5F9"/>
    <rect x="3" y="20.5" width="18" height="1.5" rx="0.5" fill="#94A3B8"/>
    <path d="M10 21v-4.2a2 2 0 0 1 4 0V21z" fill="#78350F"/>
    <rect x="11" y="10.5" width="2" height="2.4" rx="1" fill="#3B82F6"/>
    <rect x="4.8" y="12.5" width="1.4" height="2" rx="0.5" fill="#64748B"/>
    <rect x="17.8" y="12.5" width="1.4" height="2" rx="0.5" fill="#64748B"/>
  </svg>`,
  americas: `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24">
    <path d="M7.4 2.2c.9 1.1 1.2 2 .3 2.9-.8-.5-1.1-1.6-.3-2.9z" fill="#F59E0B"/>
    <rect x="6.7" y="4.9" width="1.8" height="1.4" rx="0.3" fill="#D97706"/>
    <path d="M7.6 6.3L9.5 11.2" stroke="#14B8A6" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M11 6.8l-1-1.8M12.5 6.2V4.2M14 6.4l.8-1.8M15.3 7.2l1.4-1.3" stroke="#0D9488" stroke-width="1.2" stroke-linecap="round"/>
    <circle cx="13" cy="8.5" r="2.1" fill="#2DD4BF"/>
    <path d="M10 11.2h6l1.3 10.3H8.7L10 11.2z" fill="#14B8A6"/>
    <rect x="7" y="21" width="12" height="1.8" rx="0.5" fill="#64748B"/>
  </svg>`,
  southeast_asia: `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24">
    <ellipse cx="12" cy="21" rx="6.5" ry="1.6" fill="#FBBF24"/>
    <path d="M11.6 20.6C10.8 16.5 11.3 12.6 13 9" stroke="#92400E" stroke-width="2.4" stroke-linecap="round" fill="none"/>
    <path d="M13 8.8C10 6.5 6.5 7 4.2 9.5c2.7-.5 5.4-.2 8.8-.7z" fill="#16A34A"/>
    <path d="M13 8.8C10.8 5 7.5 3.6 5 4.8c2.6.8 5.2 2 8 4z" fill="#22C55E"/>
    <path d="M13 8.8c1-3.5 3.8-5.2 6.8-4.2-2.4 1.1-4.5 2.4-6.8 4.2z" fill="#22C55E"/>
    <path d="M13 8.8c3.2-1.2 6.2-.2 8 2.4-2.5-.8-5.1-1.3-8-2.4z" fill="#15803D"/>
    <path d="M13 9c2.2 1 3.9 2.7 4.6 5.2-1.7-1.8-3.1-3.4-4.6-5.2z" fill="#16A34A"/>
    <circle cx="12.2" cy="9.8" r="1.1" fill="#78350F"/>
    <circle cx="14.1" cy="9.9" r="1.0" fill="#78350F"/>
  </svg>`,
  oceania: `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24">
    <path d="M13.5 16.5c3 1.2 6 1.2 8.2.2" stroke="#C2410C" stroke-width="2.2" stroke-linecap="round" fill="none"/>
    <path d="M7.5 8.5c2.5 0 5.5 2.2 7 5.2 1 2-.2 4.5-2.5 5l-3.5 1.8c-.6.3-1.2-.2-.9-.8l1.7-2.6c-2-.4-3.3-2-3.5-4.1L5.8 9.2c0-.5.8-.7 1.7-.7z" fill="#EA580C"/>
    <path d="M6.4 9.5L4.5 6.2c-.3-.5 0-1.1.6-1.1h2.4l1.2 3.5" fill="#EA580C"/>
    <path d="M6.6 5.2L7.3 2.5M7.7 5.3L8.9 3.0" stroke="#C2410C" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M7.2 20.5h3.5" stroke="#9A3412" stroke-width="1.6" stroke-linecap="round"/>
  </svg>`,
  mongolia: `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24">
    <path d="M17.5 11.2c2.2-.2 3.6.8 4.2 2.5" stroke="#78350F" stroke-width="1.9" stroke-linecap="round" fill="none"/>
    <path d="M6.8 11.2c2.4-1.6 7.5-1.8 10.8-.2.8.4 1.2 1.5.9 2.6-.3 1.2-1.4 1.9-2.8 1.9H8.8c-1.5 0-2.5-.9-2.5-2.2 0-.9.1-1.6.5-2.1z" fill="#B45309"/>
    <path d="M7.8 11.4L5.6 6.8l-2.6 1.5c-.4.2-.4.8 0 1l2.1.8 1.4 3.2" fill="#B45309"/>
    <path d="M6.2 6.8c1 .8 1.7 2 2.2 3.4" stroke="#78350F" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M8.5 15.2l-2.2 4.8M10.4 15.3l-.3 4.7M15.4 15.2l1.6 4.8M17.2 15l2.8 3.6" stroke="#92400E" stroke-width="1.7" stroke-linecap="round"/>
  </svg>`,
  middle_east: `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24">
    <path d="M12 4.5c-3.5 2-5.5 4.8-5.5 7.5h11c0-2.7-2-5.5-5.5-7.5z" fill="#F59E0B"/>
    <rect x="11.6" y="2" width="0.8" height="2.6" fill="#D97706"/>
    <rect x="5" y="12" width="14" height="9" rx="1" fill="#F1F5F9"/>
    <rect x="3" y="9" width="2" height="12" fill="#CBD5E1"/>
    <rect x="19" y="9" width="2" height="12" fill="#CBD5E1"/>
    <path d="M10 21v-4.5a2 2 0 0 1 4 0V21z" fill="#0F766E"/>
  </svg>`,
};

const REGION_FLAG_IDS: Record<string, string> = {
  japan: 'jp',
  china: 'cn',
  domestic_transfer: 'kr',
};

function renderSvgMarkupToPng(
  svgMarkup: string,
  width: number,
  height: number
): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      // Safari/Firefox 호환을 위해 최상위 <svg>에 명시적 width/height 주입
      let normalized = svgMarkup.trim();
      if (!/<svg[^>]*\bwidth=/.test(normalized)) {
        normalized = normalized.replace(
          '<svg',
          `<svg width="${width}" height="${height}"`
        );
      }

      const blob = new Blob([normalized], {
        type: 'image/svg+xml;charset=utf-8',
      });
      const blobUrl = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(blobUrl);
            resolve(null);
            return;
          }
          ctx.clearRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const pngData = canvas.toDataURL('image/png');
          URL.revokeObjectURL(blobUrl);
          resolve(pngData);
        } catch {
          URL.revokeObjectURL(blobUrl);
          resolve(null);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(blobUrl);
        resolve(null);
      };
      img.src = blobUrl;
    } catch {
      resolve(null);
    }
  });
}

async function getFlagPng(countryCode: string): Promise<string | null> {
  const key = `flag:${countryCode}`;
  if (svgPngCache.has(key)) return svgPngCache.get(key) ?? null;

  try {
    const resp = await fetch(`./flags/${countryCode}.svg`);
    if (!resp.ok) {
      svgPngCache.set(key, null);
      return null;
    }
    const svgText = await resp.text();
    const png = await renderSvgMarkupToPng(svgText, 128, 96);
    svgPngCache.set(key, png);
    return png;
  } catch {
    svgPngCache.set(key, null);
    return null;
  }
}

async function loadPdfAssets(
  regions: RegionSchedule[]
): Promise<PdfImageAssets> {
  const flagCodes = new Set<string>();
  const regionIds = new Set<string>();

  for (const r of regions) {
    regionIds.add(r.id);
    if (REGION_FLAG_IDS[r.id]) {
      flagCodes.add(REGION_FLAG_IDS[r.id]);
    }
    for (const c of r.cities) {
      const info = getCountryByAirport(c.airport_code);
      if (info?.code) flagCodes.add(info.code);
    }
  }

  // 1) 2025 대한항공 태극 로고 PNG
  const keLogoPromise = (async () => {
    if (svgPngCache.has('ke-logo')) return svgPngCache.get('ke-logo') ?? null;
    const png = await renderSvgMarkupToPng(KE_LOGO_LIGHT_SVG, 160, 160);
    svgPngCache.set('ke-logo', png);
    return png;
  })();

  // 2) 도시별 국기 PNG 병렬 로드
  const flagEntries = await Promise.all(
    Array.from(flagCodes).map(async (code) => {
      const png = await getFlagPng(code);
      return [code, png] as const;
    })
  );
  const flags = new Map<string, string>();
  for (const [code, png] of flagEntries) {
    if (png) flags.set(code, png);
  }

  // 3) 권역별 일러스트 / 국기 PNG 병렬 로드
  const regionIconEntries = await Promise.all(
    Array.from(regionIds).map(async (rid) => {
      const flagCode = REGION_FLAG_IDS[rid];
      if (flagCode && flags.has(flagCode)) {
        return [rid, flags.get(flagCode)!] as const;
      }
      const key = `region:${rid}`;
      if (svgPngCache.has(key)) {
        return [rid, svgPngCache.get(key) ?? null] as const;
      }
      const svg = REGION_ART_SVGS[rid];
      if (!svg) return [rid, null] as const;
      const png = await renderSvgMarkupToPng(svg, 128, 128);
      svgPngCache.set(key, png);
      return [rid, png] as const;
    })
  );
  const regionIcons = new Map<string, string>();
  for (const [rid, png] of regionIconEntries) {
    if (png) regionIcons.set(rid, png);
  }

  const keLogo = await keLogoPromise;
  return { keLogo, flags, regionIcons };
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function loadKoreanFonts(): Promise<{ regular: string; bold: string }> {
  if (!cachedFontsPromise) {
    cachedFontsPromise = (async () => {
      const [regResp, boldResp] = await Promise.all([
        fetch('./fonts/NanumGothic-Regular.ttf'),
        fetch('./fonts/NanumGothic-Bold.ttf'),
      ]);
      if (!regResp.ok || !boldResp.ok) {
        throw new Error('한글 PDF 폰트 파일을 불러오지 못했습니다.');
      }
      const [regBuf, boldBuf] = await Promise.all([
        regResp.arrayBuffer(),
        boldResp.arrayBuffer(),
      ]);
      return {
        regular: arrayBufferToBase64(regBuf),
        bold: arrayBufferToBase64(boldBuf),
      };
    })();
  }
  return cachedFontsPromise;
}

function registerFonts(
  doc: jsPDF,
  fonts: { regular: string; bold: string }
): void {
  doc.addFileToVFS('NanumGothic-Regular.ttf', fonts.regular);
  doc.addFont('NanumGothic-Regular.ttf', 'NanumGothic', 'normal');
  doc.addFileToVFS('NanumGothic-Bold.ttf', fonts.bold);
  doc.addFont('NanumGothic-Bold.ttf', 'NanumGothic', 'bold');
  doc.setFont('NanumGothic', 'normal');
}

function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return { r: 0, g: 37, b: 108 };
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function mixWithWhite(rgb: RGB, whiteRatio: number): RGB {
  return {
    r: Math.round(rgb.r * (1 - whiteRatio) + 255 * whiteRatio),
    g: Math.round(rgb.g * (1 - whiteRatio) + 255 * whiteRatio),
    b: Math.round(rgb.b * (1 - whiteRatio) + 255 * whiteRatio),
  };
}

function groupFlightsByRoute(flights: Flight[]): RouteGroup[] {
  const map = new Map<string, Flight[]>();
  for (const flight of flights) {
    const existing = map.get(flight.route);
    if (existing) existing.push(flight);
    else map.set(flight.route, [flight]);
  }
  const groups: RouteGroup[] = Array.from(map.entries()).map(
    ([route, list]) => ({
      route,
      isOutbound: route.startsWith('ICN-') || route.startsWith('GMP-'),
      flights: list,
    })
  );
  groups.sort((a, b) => Number(b.isOutbound) - Number(a.isOutbound));
  return groups;
}

function formatDaysShort(flight: Flight): string {
  if (flight.is_daily) return '매일';
  return flight.days.join('·');
}

interface CardMetrics {
  headerH: number;
  colHeaderH: number;
  rowH: number;
  titleFont: number;
  iataFont: number;
  colFont: number;
  cellFont: number;
  supFont: number;
  flagW: number;
  flagH: number;
}

const COMPACT_METRICS: CardMetrics = {
  headerH: 5.2,
  colHeaderH: 3.6,
  rowH: 3.9,
  titleFont: 7.4,
  iataFont: 6.2,
  colFont: 5.8,
  cellFont: 6.3,
  supFont: 4.8,
  flagW: 3.6,
  flagH: 2.7,
};

const COMFORT_METRICS: CardMetrics = {
  headerH: 6.0,
  colHeaderH: 4.2,
  rowH: 4.5,
  titleFont: 8.2,
  iataFont: 6.8,
  colFont: 6.4,
  cellFont: 7.1,
  supFont: 5.3,
  flagW: 4.2,
  flagH: 3.15,
};

function measureCityCardHeight(city: CitySchedule, m: CardMetrics): number {
  return m.headerH + m.colHeaderH + city.flights.length * m.rowH + 0.6;
}

/**
 * 도시 카드 1개를 순수 벡터(선·박스·텍스트) + 공식 SVG 국기 배지로 렌더링합니다.
 * 가는편/오는편 구간 셀 병합(rowSpan)을 그대로 재현합니다.
 */
function drawCityCard(
  doc: jsPDF,
  city: CitySchedule,
  regionColor: RGB,
  x: number,
  y: number,
  w: number,
  m: CardMetrics,
  assets: PdfImageAssets
): number {
  const h = measureCityCardHeight(city, m);
  const routeGroups = groupFlightsByRoute(city.flights);
  const hasNew = city.flights.some((f) => f.is_new);

  // Card background & border
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(191, 219, 254); // #BFDBFE
  doc.setLineWidth(0.22);
  doc.roundedRect(x, y, w, h, 1.2, 1.2, 'FD');

  // Card header background
  doc.setFillColor(248, 250, 252);
  doc.rect(x + 0.15, y + 0.15, w - 0.3, m.headerH - 0.15, 'F');

  // Left region accent bar on header
  doc.setFillColor(regionColor.r, regionColor.g, regionColor.b);
  doc.rect(x + 0.15, y + 0.15, 1.1, m.headerH - 0.15, 'F');

  // Header bottom hairline
  doc.setDrawColor(219, 234, 254);
  doc.setLineWidth(0.18);
  doc.line(x, y + m.headerH, x + w, y + m.headerH);

  // Country Flag (4:3 crisp PNG)
  let nameX = x + 2.1;
  const countryInfo = getCountryByAirport(city.airport_code);
  const flagPng = countryInfo ? assets.flags.get(countryInfo.code) : undefined;
  if (flagPng) {
    const flagY = y + (m.headerH - m.flagH) / 2;
    doc.addImage(flagPng, 'PNG', nameX, flagY, m.flagW, m.flagH);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.12);
    doc.rect(nameX, flagY, m.flagW, m.flagH, 'S');
    nameX += m.flagW + 1.2;
  }

  // City Korean name
  doc.setFont('NanumGothic', 'bold');
  doc.setFontSize(m.titleFont);
  doc.setTextColor(15, 23, 42);
  const headerTextY = y + m.headerH * 0.68;
  doc.text(city.city_ko, nameX, headerTextY);

  const nameWidth = doc.getTextWidth(city.city_ko);
  // IATA pill badge
  const iataX = nameX + nameWidth + 1.2;
  doc.setFontSize(m.iataFont);
  const iataTextW = doc.getTextWidth(city.airport_code);
  const iataPillW = iataTextW + 2.0;
  const iataPillH = m.headerH - 1.7;
  doc.setFillColor(regionColor.r, regionColor.g, regionColor.b);
  doc.roundedRect(iataX, y + 0.85, iataPillW, iataPillH, 0.7, 0.7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.text(city.airport_code, iataX + 1.0, y + m.headerH * 0.65);

  // Right side: NEW pill + flight count
  const countLabel = `${city.flights.length}편`;
  doc.setFont('NanumGothic', 'normal');
  doc.setFontSize(m.colFont);
  doc.setTextColor(100, 116, 139);
  const countW = doc.getTextWidth(countLabel);
  doc.text(countLabel, x + w - 1.5 - countW, headerTextY);

  if (hasNew) {
    doc.setFont('NanumGothic', 'bold');
    doc.setFontSize(m.colFont - 0.5);
    const newW = doc.getTextWidth('NEW') + 1.8;
    const newX = x + w - 1.5 - countW - newW - 1.0;
    if (newX > iataX + iataPillW + 0.8) {
      doc.setFillColor(0, 37, 108);
      doc.roundedRect(newX, y + 0.95, newW, iataPillH - 0.2, 0.6, 0.6, 'F');
      doc.setTextColor(90, 194, 231);
      doc.text('NEW', newX + 0.9, y + m.headerH * 0.65);
    }
  }

  // Column widths
  const colRouteW = w * 0.23;
  const colFlightW = w * 0.2;
  const colTimeW = w * 0.34;
  const colDaysX = x + colRouteW + colFlightW + colTimeW;

  // Table column header bar
  const colY = y + m.headerH;
  doc.setFillColor(241, 245, 249);
  doc.rect(x + 0.15, colY, w - 0.3, m.colHeaderH, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.15);
  doc.line(x, colY + m.colHeaderH, x + w, colY + m.colHeaderH);
  doc.line(x + colRouteW, colY, x + colRouteW, y + h);

  doc.setFont('NanumGothic', 'bold');
  doc.setFontSize(m.colFont);
  doc.setTextColor(71, 85, 105);
  const colTextY = colY + m.colHeaderH * 0.7;
  doc.text('구간', x + 1.6, colTextY);
  doc.text('편명', x + colRouteW + 1.4, colTextY);
  doc.text('출발-도착', x + colRouteW + colFlightW + colTimeW / 2, colTextY, {
    align: 'center',
  });
  doc.text('요일', x + w - 1.6, colTextY, { align: 'right' });

  // Flight Rows grouped by Route (Merged Route Cell)
  let cursorY = colY + m.colHeaderH;

  routeGroups.forEach((group, groupIdx) => {
    const groupH = group.flights.length * m.rowH;

    if (group.isOutbound) {
      doc.setFillColor(248, 250, 252);
    } else {
      doc.setFillColor(244, 246, 250);
    }
    doc.rect(x + 0.15, cursorY, colRouteW - 0.2, groupH, 'F');

    if (groupIdx > 0) {
      doc.setDrawColor(186, 198, 214);
      doc.setLineWidth(0.22);
      doc.line(x, cursorY, x + w, cursorY);
    }

    doc.setFont('NanumGothic', 'bold');
    doc.setFontSize(m.cellFont - 0.4);
    if (group.isOutbound) {
      doc.setTextColor(0, 37, 108);
    } else {
      doc.setTextColor(100, 116, 139);
    }
    doc.text(group.route, x + 1.5, cursorY + groupH / 2 + m.cellFont * 0.12);

    group.flights.forEach((flight, fIdx) => {
      const rowY = cursorY + fIdx * m.rowH;
      const textY = rowY + m.rowH * 0.68;

      if (fIdx > 0) {
        doc.setDrawColor(236, 241, 247);
        doc.setLineWidth(0.12);
        doc.line(x + colRouteW, rowY, x + w, rowY);
      }

      if (flight.is_new) {
        doc.setFillColor(239, 246, 255);
        doc.rect(
          x + colRouteW + 0.1,
          rowY + 0.08,
          w - colRouteW - 0.25,
          m.rowH - 0.14,
          'F'
        );
      }

      doc.setFont('NanumGothic', 'bold');
      doc.setFontSize(m.cellFont);
      doc.setTextColor(0, 37, 108);
      doc.text(flight.flight_no, x + colRouteW + 1.4, textY);

      const timeStr = `${flight.dep_time}-${flight.arr_time}`;
      doc.setFont('NanumGothic', 'normal');
      doc.setFontSize(m.cellFont);
      doc.setTextColor(15, 23, 42);
      const timeCenterX = x + colRouteW + colFlightW + colTimeW / 2;
      const timeW = doc.getTextWidth(timeStr);
      const offsetStr =
        flight.day_offset !== 0
          ? flight.day_offset > 0
            ? `+${flight.day_offset}`
            : `${flight.day_offset}`
          : '';
      const timeStartX =
        timeCenterX - (timeW + (offsetStr ? 2.4 : 0)) / 2;
      doc.text(timeStr, timeStartX, textY);

      if (offsetStr) {
        doc.setFont('NanumGothic', 'bold');
        doc.setFontSize(m.supFont);
        doc.setTextColor(220, 38, 38);
        doc.text(offsetStr, timeStartX + timeW + 0.35, textY - 0.85);
      }

      const daysText = formatDaysShort(flight);
      if (flight.is_daily) {
        doc.setFont('NanumGothic', 'bold');
        doc.setFontSize(m.colFont - 0.2);
        const pillW = Math.min(
          doc.getTextWidth('매일') + 2.4,
          x + w - colDaysX - 1.2
        );
        const pillH = m.rowH - 1.05;
        const pillX = x + w - 1.5 - pillW;
        doc.setFillColor(232, 247, 252);
        doc.setDrawColor(147, 213, 238);
        doc.setLineWidth(0.14);
        doc.roundedRect(pillX, rowY + 0.5, pillW, pillH, 0.55, 0.55, 'FD');
        doc.setTextColor(0, 37, 108);
        doc.text('매일', pillX + pillW / 2, textY - 0.1, { align: 'center' });
      } else {
        doc.setFont('NanumGothic', 'normal');
        doc.setFontSize(m.colFont - 0.3);
        doc.setTextColor(51, 65, 85);
        doc.text(daysText, x + w - 1.5, textY, { align: 'right' });
      }
    });

    cursorY += groupH;
  });

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.18);
  doc.line(x + colRouteW, colY, x + colRouteW, y + h);

  return h;
}

function packCitiesIntoSubColumns(
  cities: CitySchedule[],
  colCount: number,
  m: CardMetrics,
  gapY: number
): { columns: CitySchedule[][]; maxColHeight: number } {
  const safeCols = Math.max(1, Math.min(colCount, cities.length));
  const columns: CitySchedule[][] = Array.from({ length: safeCols }, () => []);
  const colHeights: number[] = Array(safeCols).fill(0);

  for (const city of cities) {
    let bestIdx = 0;
    for (let i = 1; i < safeCols; i += 1) {
      if (colHeights[i] < colHeights[bestIdx]) {
        bestIdx = i;
      }
    }
    const cardH = measureCityCardHeight(city, m);
    if (columns[bestIdx].length > 0) {
      colHeights[bestIdx] += gapY;
    }
    columns[bestIdx].push(city);
    colHeights[bestIdx] += cardH;
  }

  return {
    columns,
    maxColHeight: Math.max(0, ...colHeights),
  };
}

function measureRegionClusterHeight(
  region: RegionSchedule,
  innerCols: number,
  m: CardMetrics,
  pad: number,
  gapY: number
): { totalH: number; columns: CitySchedule[][] } {
  const headerBarH = 6.8;
  const packed = packCitiesIntoSubColumns(region.cities, innerCols, m, gapY);
  const totalH = pad + headerBarH + 1.8 + packed.maxColHeight + pad;
  return { totalH, columns: packed.columns };
}

function drawRegionCluster(
  doc: jsPDF,
  region: RegionSchedule,
  x: number,
  y: number,
  w: number,
  innerCols: number,
  m: CardMetrics,
  pad: number,
  gapX: number,
  gapY: number,
  assets: PdfImageAssets
): number {
  const rgb = hexToRgb(region.color);
  const bgTint = mixWithWhite(rgb, 0.935);
  const borderTint = mixWithWhite(rgb, 0.55);

  const headerBarH = 6.4;
  const { totalH, columns } = measureRegionClusterHeight(
    region,
    innerCols,
    m,
    pad,
    gapY
  );

  // Outer rounded cluster container
  doc.setFillColor(bgTint.r, bgTint.g, bgTint.b);
  doc.setDrawColor(borderTint.r, borderTint.g, borderTint.b);
  doc.setLineWidth(0.35);
  doc.roundedRect(x, y, w, totalH, 2.6, 2.6, 'FD');

  // Solid Region Header Pill with Region Art / Flag Badge
  const pillX = x + pad;
  const pillY = y + pad;
  const pillH = headerBarH - 0.6;
  const regionIcon = assets.regionIcons.get(region.id);
  const hasIcon = Boolean(regionIcon);

  doc.setFont('NanumGothic', 'bold');
  doc.setFontSize(8.0);
  const nameW = doc.getTextWidth(region.name);
  const iconSlotW = hasIcon ? 5.6 : 0;
  const pillW = nameW + 5.6 + iconSlotW;

  doc.setFillColor(rgb.r, rgb.g, rgb.b);
  doc.roundedRect(pillX, pillY, pillW, pillH, 2.4, 2.4, 'F');

  if (regionIcon) {
    const circleR = 2.35;
    const cx = pillX + 3.0;
    const cy = pillY + pillH / 2;
    doc.setFillColor(255, 255, 255);
    doc.circle(cx, cy, circleR, 'F');

    const isFlagRegion = Boolean(REGION_FLAG_IDS[region.id]);
    if (isFlagRegion) {
      doc.addImage(regionIcon, 'PNG', cx - 1.7, cy - 1.28, 3.4, 2.55);
    } else {
      doc.addImage(regionIcon, 'PNG', cx - 1.75, cy - 1.75, 3.5, 3.5);
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.text(region.name, pillX + (hasIcon ? 6.6 : 2.8), pillY + 4.0);

  // Right stats pill
  const totalFlights = region.cities.reduce(
    (sum, c) => sum + c.flights.length,
    0
  );
  const statText = `${region.cities.length}도시 · ${totalFlights}편`;
  doc.setFont('NanumGothic', 'bold');
  doc.setFontSize(6.6);
  const statW = doc.getTextWidth(statText) + 4.0;
  const statX = x + w - pad - statW;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(borderTint.r, borderTint.g, borderTint.b);
  doc.setLineWidth(0.2);
  doc.roundedRect(statX, pillY + 0.3, statW, headerBarH - 1.4, 2.0, 2.0, 'FD');
  doc.setTextColor(rgb.r, rgb.g, rgb.b);
  doc.text(statText, statX + statW / 2, pillY + 3.8, { align: 'center' });

  // Draw inner city columns
  const colsCount = Math.max(1, columns.length);
  const innerW = w - pad * 2;
  const cardW = (innerW - gapX * (colsCount - 1)) / colsCount;
  const startY = pillY + headerBarH + 1.4;

  columns.forEach((colCities, colIdx) => {
    const colX = x + pad + colIdx * (cardW + gapX);
    let cy = startY;
    for (const city of colCities) {
      const ch = drawCityCard(doc, city, rgb, colX, cy, cardW, m, assets);
      cy += ch + gapY;
    }
  });

  return totalH;
}

function drawMasthead(
  doc: jsPDF,
  pageW: number,
  margin: number,
  options: VectorPdfExportOptions,
  assets: PdfImageAssets,
  pageSubtitle?: string
): number {
  const headerH = 15.0;
  const y = margin;
  const w = pageW - margin * 2;

  // Navy Masthead Box (#051766 Korean Air 2025 Dark Blue)
  doc.setFillColor(5, 23, 102);
  doc.roundedRect(margin, y, w, headerH, 2.0, 2.0, 'F');

  // Bottom Sky-Blue signature accent bar
  doc.setFillColor(90, 194, 231);
  doc.rect(margin, y + headerH - 1.1, w, 1.1, 'F');

  // 2025 Korean Air Monochrome Taegeuk Emblem
  let textStartX = margin + 4.0;
  if (assets.keLogo) {
    doc.addImage(assets.keLogo, 'PNG', margin + 3.5, y + 2.3, 9.6, 9.6);
    textStartX = margin + 15.2;
  }

  // KOREAN AIR super label + Creator Credit
  doc.setFont('NanumGothic', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(90, 194, 231);
  const superText = 'KOREAN AIR  |  인천(ICN)·김포(GMP) 기점 정기운항 스케줄';
  doc.text(superText, textStartX, y + 4.6);

  const superW = doc.getTextWidth(superText);
  doc.setFont('NanumGothic', 'bold');
  doc.setFontSize(6.4);
  doc.setTextColor(186, 230, 253);
  doc.text('·  만든이 : syeom', textStartX + superW + 2.5, y + 4.6);

  // Main Fixed Title
  doc.setFont('NanumGothic', 'bold');
  doc.setFontSize(12.2);
  doc.setTextColor(255, 255, 255);
  const titleText = '대한항공 노선별 타임테이블';
  doc.text(titleText, textStartX, y + 10.9);

  // Month & Season Pill
  const monthBadgeText = `${formatMonthLabel(options.selectedMonth)} · ${getSeasonLabel(
    getSeasonForMonth(options.selectedMonth)
  )}`;
  const titleW = doc.getTextWidth(titleText);
  doc.setFontSize(7.6);
  const badgeW = doc.getTextWidth(monthBadgeText) + 5.0;
  const badgeX = textStartX + titleW + 3.2;
  doc.setFillColor(90, 194, 231);
  doc.roundedRect(badgeX, y + 6.7, badgeW, 5.2, 2.0, 2.0, 'F');
  doc.setTextColor(0, 25, 74);
  doc.text(monthBadgeText, badgeX + 2.5, y + 10.25);

  if (pageSubtitle) {
    doc.setFont('NanumGothic', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(224, 242, 254);
    doc.text(pageSubtitle, badgeX + badgeW + 3.5, y + 10.3);
  }

  // Right stats & timestamp
  const activeTags: string[] = [];
  if (options.filters.query.trim()) {
    activeTags.push(`검색: ${options.filters.query.trim()}`);
  }
  if (options.filters.onlyToday) activeTags.push(`오늘(${options.todayDay})`);
  if (options.filters.onlyDaily) activeTags.push('매일 운항');
  if (options.filters.onlyChangedOrNew) activeTags.push('변경/신규');

  const topRight = `${options.stats.regionCount}개 권역 · ${options.stats.cityCount}개 도시 · ${options.stats.flightCount}편${
    activeTags.length > 0 ? `  [${activeTags.join(' / ')}]` : ''
  }`;
  doc.setFont('NanumGothic', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(255, 255, 255);
  doc.text(topRight, margin + w - 4, y + 6.0, { align: 'right' });

  doc.setFont('NanumGothic', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `일 1회 자동 업데이트 (${options.updatedFormatted} KST) · 현지 시각 기준 (+1/+2: 익일 도착)`,
    margin + w - 4,
    y + 11.0,
    { align: 'right' }
  );

  return y + headerH + 3.0;
}

function drawFooter(
  doc: jsPDF,
  pageW: number,
  pageH: number,
  margin: number,
  pageNum: number,
  totalPages: number
): void {
  const y = pageH - margin + 0.5;
  doc.setFont('NanumGothic', 'normal');
  doc.setFontSize(6.0);
  doc.setTextColor(100, 116, 139);
  doc.text(
    '※ 표시된 출발·도착 시각은 각 공항 현지 시각 기준이며, 항공사 사정에 따라 변동될 수 있습니다. (순수 대한항공 자체 정기 운항편 기준)',
    margin,
    y
  );
  doc.text(`만든이 : syeom  |  ${pageNum} / ${totalPages}`, pageW - margin, y, {
    align: 'right',
  });
}

interface RowSpec {
  items: { region: RegionSchedule; span: number; innerCols: number }[];
  stackRight?: RegionSchedule[];
}

function buildSinglePageRows(regions: RegionSchedule[]): RowSpec[] {
  if (regions.length === 1) {
    const r = regions[0];
    const innerCols =
      r.cities.length >= 20
        ? 5
        : r.cities.length >= 12
          ? 4
          : r.cities.length >= 6
            ? 3
            : 2;
    return [{ items: [{ region: r, span: 12, innerCols }] }];
  }

  const large = regions.filter((r) => r.cities.length >= 6);
  const medium = regions.filter(
    (r) => r.cities.length >= 3 && r.cities.length < 6
  );
  const small = regions.filter((r) => r.cities.length < 3);

  const rows: RowSpec[] = [];

  let i = 0;
  while (i + 1 < large.length) {
    const a = large[i];
    const b = large[i + 1];
    rows.push({
      items: [
        { region: a, span: 6, innerCols: a.cities.length >= 10 ? 3 : 2 },
        { region: b, span: 6, innerCols: b.cities.length >= 10 ? 3 : 2 },
      ],
    });
    i += 2;
  }

  if (i < large.length) {
    const lastLarge = large[i];
    if (medium.length > 0 || small.length > 0) {
      const rowItems: RowSpec['items'] = [
        {
          region: lastLarge,
          span: 6,
          innerCols: lastLarge.cities.length >= 10 ? 3 : 2,
        },
      ];
      if (medium.length > 0) {
        rowItems.push({ region: medium[0], span: 3, innerCols: 1 });
        medium.shift();
      }
      rows.push({
        items: rowItems,
        stackRight: small.length > 0 ? [...small] : undefined,
      });
      small.length = 0;
    } else {
      rows.push({
        items: [{ region: lastLarge, span: 12, innerCols: 5 }],
      });
    }
  }

  const leftovers = [...medium, ...small];
  if (leftovers.length > 0) {
    const spanEach = Math.max(3, Math.floor(12 / leftovers.length));
    rows.push({
      items: leftovers.map((r) => ({
        region: r,
        span: spanEach,
        innerCols: r.cities.length >= 4 ? 2 : 1,
      })),
    });
  }

  return rows;
}

/**
 * 100% 벡터 텍스트/도형 + 고해상도 국기/로고/권역 일러스트 PDF 생성기
 * - mode === 'single': 모든 권역을 1장의 고선명 대형 벡터 페이지에 완벽 배치
 * - mode === 'by-region': 권역별로 A4 가로 페이지에 큼직하고 선명하게 자동 구성
 */
export async function exportTimetableToVectorPdf(
  options: VectorPdfExportOptions
): Promise<void> {
  const [fonts, assets] = await Promise.all([
    loadKoreanFonts(),
    loadPdfAssets(options.regions),
  ]);

  if (options.mode === 'single') {
    const m = COMPACT_METRICS;
    const margin = 8;
    const pad = 2.6;
    const gapX = 2.2;
    const gapY = 2.0;
    const rowGap = 3.0;
    const colGap = 3.0;

    const pageW = options.regions.length === 1 ? 297 : 420;
    const contentW = pageW - margin * 2;
    const rows = buildSinglePageRows(options.regions);

    let bodyH = 0;
    const rowHeights: number[] = [];

    for (const row of rows) {
      let maxH = 0;
      for (const item of row.items) {
        const { totalH } = measureRegionClusterHeight(
          item.region,
          item.innerCols,
          m,
          pad,
          gapY
        );
        if (totalH > maxH) maxH = totalH;
      }
      if (row.stackRight && row.stackRight.length > 0) {
        let stackH = 0;
        row.stackRight.forEach((sr, idx) => {
          const { totalH } = measureRegionClusterHeight(sr, 1, m, pad, gapY);
          stackH += totalH + (idx > 0 ? rowGap : 0);
        });
        if (stackH > maxH) maxH = stackH;
      }
      rowHeights.push(maxH);
      bodyH += maxH;
    }
    if (rows.length > 1) {
      bodyH += rowGap * (rows.length - 1);
    }

    const minH = options.regions.length === 1 ? 210 : 297;
    const pageH = Math.max(minH, margin + 15.0 + 3.0 + bodyH + margin + 5.0);

    const doc = new jsPDF({
      orientation: pageW >= pageH ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [pageW, pageH],
      compress: true,
    });
    registerFonts(doc, fonts);

    let cursorY = drawMasthead(
      doc,
      pageW,
      margin,
      options,
      assets,
      '전체 1장 벡터 시트'
    );

    rows.forEach((row, rIdx) => {
      const totalCols =
        row.items.reduce((s, it) => s + it.span, 0) +
        (row.stackRight && row.stackRight.length > 0 ? 3 : 0);
      const unitW =
        (contentW -
          colGap *
            (row.items.length +
              (row.stackRight && row.stackRight.length > 0 ? 1 : 0) -
              1)) /
        Math.max(1, totalCols);

      let cursorX = margin;
      for (const item of row.items) {
        const boxW = unitW * item.span;
        drawRegionCluster(
          doc,
          item.region,
          cursorX,
          cursorY,
          boxW,
          item.innerCols,
          m,
          pad,
          gapX,
          gapY,
          assets
        );
        cursorX += boxW + colGap;
      }

      if (row.stackRight && row.stackRight.length > 0) {
        const boxW = unitW * 3;
        let stackY = cursorY;
        for (const sr of row.stackRight) {
          const h = drawRegionCluster(
            doc,
            sr,
            cursorX,
            stackY,
            boxW,
            1,
            m,
            pad,
            gapX,
            gapY,
            assets
          );
          stackY += h + rowGap;
        }
      }

      cursorY += rowHeights[rIdx] + rowGap;
    });

    drawFooter(doc, pageW, pageH, margin, 1, 1);
    doc.save(options.filename);
    return;
  }

  // =========================================================================
  // Mode 2: 'by-region' — A4 가로(297×210mm) 권역별 고선명 페이지 자동 분할
  // =========================================================================
  const pageW = 297;
  const pageH = 210;
  const margin = 7;
  const pad = 2.4;
  const gapX = 2.2;
  const gapY = 1.9;
  const contentW = pageW - margin * 2;
  const usableBodyH = pageH - margin * 2 - 15.0 - 3.0 - 4.0;

  const pageGroups: RegionSchedule[][] = [];
  let smallAcc: RegionSchedule[] = [];
  let smallCitySum = 0;

  for (const region of options.regions) {
    if (region.cities.length >= 6) {
      if (smallAcc.length > 0) {
        pageGroups.push(smallAcc);
        smallAcc = [];
        smallCitySum = 0;
      }
      pageGroups.push([region]);
    } else {
      if (smallAcc.length > 0 && smallCitySum + region.cities.length > 10) {
        pageGroups.push(smallAcc);
        smallAcc = [];
        smallCitySum = 0;
      }
      smallAcc.push(region);
      smallCitySum += region.cities.length;
    }
  }
  if (smallAcc.length > 0) {
    pageGroups.push(smallAcc);
  }

  interface RenderPage {
    title: string;
    regions: RegionSchedule[];
  }
  const finalPages: RenderPage[] = [];

  for (const group of pageGroups) {
    if (group.length === 1) {
      const reg = group[0];
      const cols = reg.cities.length >= 13 ? 4 : reg.cities.length >= 6 ? 3 : 2;
      const m = reg.cities.length >= 15 ? COMPACT_METRICS : COMFORT_METRICS;
      const { totalH } = measureRegionClusterHeight(reg, cols, m, pad, gapY);

      if (totalH <= usableBodyH) {
        finalPages.push({ title: reg.name, regions: [reg] });
      } else {
        const pageCount = Math.max(2, Math.ceil(totalH / usableBodyH));
        const chunkSize = Math.ceil(reg.cities.length / pageCount);
        const chunks: CitySchedule[][] = [];
        for (let i = 0; i < reg.cities.length; i += chunkSize) {
          chunks.push(reg.cities.slice(i, i + chunkSize));
        }
        chunks.forEach((chunkCities, idx) => {
          const suffix = `(${idx + 1}/${chunks.length})`;
          finalPages.push({
            title: `${reg.name} ${suffix}`,
            regions: [
              {
                ...reg,
                name: `${reg.name} ${suffix}`,
                cities: chunkCities,
              },
            ],
          });
        });
      }
    } else {
      finalPages.push({
        title: group.map((g) => g.name.replace(/\s*노선$/, '')).join(' · '),
        regions: group,
      });
    }
  }

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  registerFonts(doc, fonts);

  finalPages.forEach((page, pageIdx) => {
    if (pageIdx > 0) doc.addPage('a4', 'landscape');

    const startY = drawMasthead(doc, pageW, margin, options, assets, page.title);

    if (page.regions.length === 1) {
      const reg = page.regions[0];
      const cols = reg.cities.length >= 13 ? 4 : reg.cities.length >= 6 ? 3 : 2;
      const m = reg.cities.length >= 15 ? COMPACT_METRICS : COMFORT_METRICS;
      drawRegionCluster(
        doc,
        reg,
        margin,
        startY,
        contentW,
        cols,
        m,
        pad,
        gapX,
        gapY,
        assets
      );
    } else {
      const colGap = 3.0;
      const availW = contentW - colGap * (page.regions.length - 1);
      const colSpecs = page.regions.map((reg) => {
        const innerCols = reg.cities.length >= 4 ? 2 : 1;
        return { reg, innerCols };
      });
      const totalInnerCols = colSpecs.reduce((s, item) => s + item.innerCols, 0);

      let cx = margin;
      for (const { reg, innerCols } of colSpecs) {
        const boxW = availW * (innerCols / Math.max(1, totalInnerCols));
        const { totalH } = measureRegionClusterHeight(
          reg,
          innerCols,
          COMFORT_METRICS,
          pad,
          gapY
        );
        const metricsToUse =
          totalH <= usableBodyH ? COMFORT_METRICS : COMPACT_METRICS;
        drawRegionCluster(
          doc,
          reg,
          cx,
          startY,
          boxW,
          innerCols,
          metricsToUse,
          pad,
          gapX,
          gapY,
          assets
        );
        cx += boxW + colGap;
      }
    }

    drawFooter(doc, pageW, pageH, margin, pageIdx + 1, finalPages.length);
  });

  doc.save(options.filename);
}
