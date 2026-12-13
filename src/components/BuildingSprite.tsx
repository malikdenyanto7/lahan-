import type { BuildingLevel, BuildingType } from '../types/game';

interface BuildingSpriteProps {
  type: BuildingType;
  level: BuildingLevel;
}

export function BuildingSprite({ type, level: rawLevel }: BuildingSpriteProps) {
  const level = rawLevel >= 70 ? 5 : rawLevel >= 35 ? 4 : rawLevel >= 12 ? 3 : rawLevel >= 3 ? 2 : 1;
  const showCrown = level >= 4;
  const isMega = level === 5;

  if (type === 'rumah') {
    return (
      <svg viewBox="0 0 96 86" className="w-full h-full drop-shadow-md" aria-hidden="true">
        <ellipse cx="48" cy="75" rx="34" ry="8" fill="rgba(0,0,0,0.24)" />
        {level >= 2 && (
          <path d="M16 64 L48 52 L80 64 L48 76 Z" fill="#C7B299" stroke="#785A3C" strokeWidth="1.5" />
        )}
        <path
          d={level >= 3 ? 'M22 44 L48 34 L48 66 L22 56 Z' : 'M24 46 L48 38 L48 68 L24 60 Z'}
          fill={level === 1 ? '#D6A87C' : level === 2 ? '#E7E5E4' : isMega ? '#FFFBEB' : '#FEF3C7'}
          stroke="#44403C"
          strokeWidth="1.5"
        />
        <path
          d={level >= 3 ? 'M48 34 L74 44 L74 56 L48 66 Z' : 'M48 38 L72 46 L72 60 L48 68 Z'}
          fill={level === 1 ? '#B8895E' : level === 2 ? '#D6D3D1' : isMega ? '#FDE68A' : '#FCD34D'}
          stroke="#44403C"
          strokeWidth="1.5"
        />
        {level >= 2 && (
          <>
            <path d="M28 32 L48 24 L48 44 L28 50 Z" fill="#F5F5F4" stroke="#44403C" strokeWidth="1.4" />
            <path d="M48 24 L68 32 L68 50 L48 44 Z" fill="#E7E5E4" stroke="#44403C" strokeWidth="1.4" />
          </>
        )}
        {showCrown && (
          <>
            <path d="M32 21 L48 15 L48 29 L32 34 Z" fill="#FFFFFF" stroke="#334155" strokeWidth="1.3" />
            <path d="M48 15 L64 21 L64 34 L48 29 Z" fill="#E2E8F0" stroke="#334155" strokeWidth="1.3" />
          </>
        )}
        <path
          d={showCrown ? 'M27 20 L48 6 L69 20 L48 14 Z' : level >= 2 ? 'M23 33 L48 13 L73 33 L48 25 Z' : 'M20 47 L48 23 L76 47 L48 39 Z'}
          fill={level === 1 ? '#B45309' : level === 2 ? '#DC2626' : isMega ? '#F59E0B' : '#0D9488'}
          stroke="#451A03"
          strokeWidth="1.5"
        />
        <rect x="42" y="53" width="8" height="12" rx="1" fill="#78350F" />
        <rect x="30" y="48" width="6" height="6" rx="1" fill="#BAE6FD" stroke="#44403C" strokeWidth="1" />
        <rect x="57" y="48" width="6" height="6" rx="1" fill="#BAE6FD" stroke="#44403C" strokeWidth="1" />
        {level >= 3 && (
          <>
            <ellipse cx="72" cy="64" rx="8" ry="4.5" fill="#38BDF8" stroke="#0284C7" strokeWidth="1.2" />
            <line x1="48" y1={showCrown ? 6 : 13} x2="48" y2="2" stroke="#E7E5E4" strokeWidth="1.8" />
            <path d="M48 2 L58 5 L48 8 Z" fill="#F59E0B" />
          </>
        )}
      </svg>
    );
  }

  if (type === 'kafe') {
    return (
      <svg viewBox="0 0 96 86" className="w-full h-full drop-shadow-md" aria-hidden="true">
        <ellipse cx="48" cy="75" rx="35" ry="8" fill="rgba(0,0,0,0.24)" />
        <path d="M16 64 L48 52 L80 64 L48 76 Z" fill="#92400E" stroke="#451A03" strokeWidth="1.5" />
        <path d="M24 40 L48 32 L48 64 L24 56 Z" fill="#FFFBEB" stroke="#451A03" strokeWidth="1.5" />
        <path d="M48 32 L72 40 L72 56 L48 64 Z" fill="#FEF3C7" stroke="#451A03" strokeWidth="1.5" />
        <path d="M20 42 L48 32 L76 42 L72 48 L48 39 L24 48 Z" fill="#EA580C" stroke="#7C2D12" strokeWidth="1.3" />
        <path d="M32 38 L40 35 L42 42 L34 45 Z" fill="#FFFFFF" />
        <path d="M56 35 L64 38 L62 45 L54 42 Z" fill="#FFFFFF" />
        {level >= 2 && (
          <>
            <path d="M28 24 L48 17 L68 24 L48 31 Z" fill="#78350F" stroke="#451A03" strokeWidth="1.4" />
            <circle cx="48" cy="24" r="5" fill="#F59E0B" />
          </>
        )}
        {showCrown && (
          <path d="M30 14 L48 8 L66 14 L48 20 Z" fill={isMega ? '#F59E0B' : '#38BDF8'} stroke="#451A03" strokeWidth="1.3" />
        )}
        <rect x="43" y={showCrown ? 2 : level >= 2 ? 9 : 21} width="10" height="8" rx="2" fill="#FFFFFF" stroke="#78350F" strokeWidth="1.5" />
        <path
          d={showCrown ? 'M53 4 C56 4 56 9 53 9' : level >= 2 ? 'M53 11 C56 11 56 16 53 16' : 'M53 23 C56 23 56 28 53 28'}
          fill="none"
          stroke="#78350F"
          strokeWidth="1.5"
        />
        <rect x="30" y="48" width="11" height="8" rx="1" fill="#FDE047" stroke="#78350F" strokeWidth="1.2" />
        <rect x="54" y="48" width="9" height="11" rx="1" fill="#78350F" />
        {level >= 3 && (
          <>
            <line x1="72" y1="64" x2="72" y2="52" stroke="#F5F5F4" strokeWidth="1.6" />
            <path d="M64 53 Q72 46 80 53 Z" fill="#EF4444" stroke="#7F1D1D" strokeWidth="1" />
          </>
        )}
      </svg>
    );
  }

  if (type === 'toko') {
    return (
      <svg viewBox="0 0 96 86" className="w-full h-full drop-shadow-md" aria-hidden="true">
        <ellipse cx="48" cy="75" rx="34" ry="8" fill="rgba(0,0,0,0.24)" />
        <path d="M22 42 L48 33 L48 66 L22 58 Z" fill="#EFF6FF" stroke="#1E3A8A" strokeWidth="1.5" />
        <path d="M48 33 L74 42 L74 58 L48 66 Z" fill="#DBEAFE" stroke="#1E3A8A" strokeWidth="1.5" />
        <path d="M19 42 L48 30 L77 42 L48 50 Z" fill="#2563EB" stroke="#1E3A8A" strokeWidth="1.5" />
        {level >= 2 && (
          <>
            <path d="M26 27 L48 19 L70 27 L70 37 L48 29 L26 37 Z" fill="#93C5FD" stroke="#1E3A8A" strokeWidth="1.4" />
            <path d="M24 27 L48 16 L72 27 L48 34 Z" fill="#1D4ED8" stroke="#1E3A8A" strokeWidth="1.4" />
          </>
        )}
        {showCrown && (
          <path d="M30 13 L48 6 L66 13 L48 19 Z" fill={isMega ? '#F59E0B' : '#38BDF8'} stroke="#1E3A8A" strokeWidth="1.3" />
        )}
        <rect x="34" y={showCrown ? 4 : level >= 2 ? 12 : 24} width="28" height="9" rx="2" fill="#F59E0B" stroke="#78350F" strokeWidth="1.4" />
        <rect x="28" y="48" width="13" height="9" rx="1" fill="#93C5FD" stroke="#1E3A8A" strokeWidth="1.2" />
        <rect x="55" y="48" width="11" height="12" rx="1" fill="#1E40AF" />
        {level >= 3 && (
          <circle cx="48" cy={showCrown ? 3 : 9} r="4" fill="#FDE047" stroke="#B45309" strokeWidth="1.2" />
        )}
      </svg>
    );
  }

  if (type === 'taman') {
    return (
      <svg viewBox="0 0 96 86" className="w-full h-full drop-shadow-md" aria-hidden="true">
        <ellipse cx="48" cy="74" rx="34" ry="9" fill="rgba(0,0,0,0.2)" />
        <path d="M14 60 L48 46 L82 60 L48 74 Z" fill="#4ADE80" stroke="#15803D" strokeWidth="1.5" />
        <ellipse cx="48" cy="60" rx={level >= 2 ? 14 : 9} ry={level >= 2 ? 7 : 5} fill={level >= 2 ? '#38BDF8' : '#E7E5E4'} stroke="#0284C7" strokeWidth="1.5" />
        <rect x="25" y="44" width="4" height="12" fill="#78350F" />
        <circle cx="27" cy="40" r="9" fill="#16A34A" stroke="#14532D" strokeWidth="1.3" />
        <rect x="67" y="44" width="4" height="12" fill="#78350F" />
        <circle cx="69" cy="40" r="9" fill="#22C55E" stroke="#14532D" strokeWidth="1.3" />
        <circle cx="38" cy="64" r="2.6" fill="#F43F5E" />
        <circle cx="58" cy="64" r="2.6" fill="#FBBF24" />
        <circle cx="48" cy="68" r="2.6" fill="#A855F7" />
        {level >= 2 && (
          <>
            <rect x="46" y="46" width="4" height="13" fill="#E7E5E4" />
            <path d="M48 46 Q41 39 39 50 M48 46 Q55 39 57 50" fill="none" stroke="#BAE6FD" strokeWidth="1.8" />
          </>
        )}
        {level >= 3 && (
          <path d={isMega ? 'M38 26 L48 12 L58 26 Z' : 'M42 28 L48 18 L54 28 Z'} fill="#F59E0B" stroke="#78350F" strokeWidth="1.2" />
        )}
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 96 86" className="w-full h-full drop-shadow-md" aria-hidden="true">
      <ellipse cx="48" cy="76" rx="30" ry="8" fill="rgba(0,0,0,0.26)" />
      <path d="M28 54 L48 46 L48 70 L28 62 Z" fill="#E7E5E4" stroke="#334155" strokeWidth="1.5" />
      <path d="M48 46 L68 54 L68 62 L48 70 Z" fill="#CBD5E1" stroke="#334155" strokeWidth="1.5" />
      <rect
        x="37"
        y={level === 1 ? 30 : level === 2 ? 22 : level === 3 ? 16 : level === 4 ? 12 : 9}
        width="22"
        height={level === 1 ? 28 : level === 2 ? 36 : level === 3 ? 42 : level === 4 ? 46 : 49}
        rx="2"
        fill={isMega ? '#FFFBEB' : '#F8FAFC'}
        stroke="#334155"
        strokeWidth="1.5"
      />
      <path
        d={level === 1 ? 'M34 30 L48 16 L62 30 Z' : level === 2 ? 'M34 22 L48 8 L62 22 Z' : 'M34 14 L48 2 L62 14 Z'}
        fill={isMega ? '#F59E0B' : '#7C3AED'}
        stroke="#4C1D95"
        strokeWidth="1.5"
      />
      <circle cx="48" cy={level === 1 ? 40 : level === 2 ? 32 : 24} r="5.5" fill="#FEF08A" stroke="#854D0E" strokeWidth="1.4" />
      <line x1="48" y1={level === 1 ? 40 : level === 2 ? 32 : 24} x2="48" y2={(level === 1 ? 40 : level === 2 ? 32 : 24) - 3} stroke="#1E293B" strokeWidth="1.2" />
      <line x1="48" y1={level === 1 ? 40 : level === 2 ? 32 : 24} x2="50.5" y2={level === 1 ? 40 : level === 2 ? 32 : 24} stroke="#1E293B" strokeWidth="1.2" />
      <rect x="44" y="56" width="8" height="12" rx="4" fill="#475569" />
    </svg>
  );
}
