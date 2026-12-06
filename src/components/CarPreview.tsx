import React from 'react';

interface CarPreviewProps {
  color: string;
  driverName?: string;
  rankLabel?: string;
  isNpc?: boolean;
  showNitro?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const CarPreview: React.FC<CarPreviewProps> = ({
  color,
  driverName = 'Racer',
  rankLabel,
  isNpc = false,
  showNitro = false,
  size = 'md',
}) => {
  const shortLabel = driverName.length > 10 ? `${driverName.slice(0, 9)}…` : driverName;
  const dims =
    size === 'sm'
      ? { width: 44, height: 74 }
      : size === 'lg'
        ? { width: 72, height: 120 }
        : { width: 56, height: 94 };

  const badgeHeight = rankLabel ? 26 : 18;
  const badgeY = rankLabel ? 50 : 53;

  return (
    <svg
      width={dims.width}
      height={dims.height}
      viewBox="0 0 64 116"
      fill="none"
      aria-label={`${driverName}${rankLabel ? ` ${rankLabel}` : ''} race car`}
      className="shrink-0 drop-shadow-sm"
    >
      {showNitro && <path d="M22 92 L32 115 L42 92 Z" fill="#F97316" />}

      {/* Soft ground shadow */}
      <rect x="14" y="14" width="40" height="82" rx="11" fill="rgba(0,0,0,0.22)" />

      {/* Chassis */}
      <rect x="11" y="10" width="40" height="82" rx="11" fill={color} />

      {/* Racing stripe */}
      <rect x="28" y="12" width="6" height="78" fill="#FFFFFF" />

      {/* Windshield */}
      <rect x="16" y="28" width="30" height="20" rx="5" fill="#0F172A" />

      {/* Headlights */}
      <rect x="15" y="11" width="7" height="5" rx="1" fill="#FEF08A" />
      <rect x="40" y="11" width="7" height="5" rx="1" fill="#FEF08A" />

      {/* Driver roof badge */}
      {shortLabel && (
        <g>
          <rect
            x="6"
            y={badgeY}
            width="50"
            height={badgeHeight}
            rx="7"
            fill={isNpc ? 'rgba(15, 23, 42, 0.92)' : 'rgba(0, 55, 176, 0.94)'}
          />
          <text
            x="31"
            y={badgeY + 11.5}
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="9.5"
            fontWeight="700"
            fontFamily="Commissioner, sans-serif"
          >
            {shortLabel}
          </text>
          {rankLabel && (
            <text
              x="31"
              y={badgeY + 21}
              textAnchor="middle"
              fill="#FEF08A"
              fontSize="7.5"
              fontWeight="600"
              fontFamily="Commissioner, sans-serif"
            >
              {rankLabel}
            </text>
          )}
        </g>
      )}
    </svg>
  );
};
