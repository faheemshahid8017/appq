/**
 * Cute, cheerful storybook SVG avatars for kids (8 designs, compatible with existing AVATAR_IDS)
 * plus a crisp rounded level badge. Zero external image dependencies.
 */

import React from 'react';
import { AvatarId, getRankForLevel } from '../game/progression';

interface AvatarBadgeProps {
  avatarId: AvatarId | '';
  level?: number;
  size?: number;
  showLevel?: boolean;
  className?: string;
}

const AVATAR_PALETTE: Record<AvatarId, { bg1: string; bg2: string; fg: string; accent: string; ink: string }> = {
  crown: { bg1: '#fef08a', bg2: '#fb923c', fg: '#ef4444', accent: '#ffffff', ink: '#7c2d12' },
  shield: { bg1: '#bae6fd', bg2: '#38bdf8', fg: '#ffffff', accent: '#facc15', ink: '#0c4a6e' },
  knight: { bg1: '#ddd6fe', bg2: '#a78bfa', fg: '#ffffff', accent: '#fde047', ink: '#3b0764' },
  diamond: { bg1: '#a7f3d0', bg2: '#34d399', fg: '#ecfeff', accent: '#fde68a', ink: '#064e3b' },
  flame: { bg1: '#fed7aa', bg2: '#f97316', fg: '#fef08a', accent: '#ffffff', ink: '#7c2d12' },
  owl: { bg1: '#fde68a', bg2: '#f59e0b', fg: '#fffbeb', accent: '#fb7185', ink: '#451a03' },
  star: { bg1: '#fbcfe8', bg2: '#f472b6', fg: '#fde047', accent: '#ffffff', ink: '#831843' },
  fox: { bg1: '#fed7aa', bg2: '#fb923c', fg: '#ea580c', accent: '#fff7ed', ink: '#431407' },
};

function renderSmile(ink: string, y = 24.5) {
  return (
    <>
      <circle cx="15.5" cy={y - 4} r="1.8" fill={ink} />
      <circle cx="24.5" cy={y - 4} r="1.8" fill={ink} />
      <circle cx="15" cy={y - 4.6} r="0.6" fill="#fff" />
      <circle cx="24" cy={y - 4.6} r="0.6" fill="#fff" />
      <path d={`M16.5 ${y} Q20 ${y + 3.4} 23.5 ${y}`} fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round" />
    </>
  );
}

function renderGlyph(id: AvatarId, fg: string, accent: string, ink: string) {
  switch (id) {
    case 'crown':
      return (
        <>
          <path d="M8 28 L11 13 L20 20 L29 13 L32 28 Z" fill="#facc15" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
          <rect x="8" y="28" width="24" height="4" rx="2" fill={fg} stroke={ink} strokeWidth="1.4" />
          <circle cx="20" cy="12" r="2.2" fill={accent} stroke={ink} strokeWidth="1.2" />
          <circle cx="16.5" cy="23.5" r="1.4" fill={ink} />
          <circle cx="23.5" cy="23.5" r="1.4" fill={ink} />
        </>
      );
    case 'shield':
      return (
        <>
          <path d="M20 7 L31 12 V22 C31 28 26 32 20 34 C14 32 9 28 9 22 V12 Z" fill={fg} stroke={ink} strokeWidth="2" />
          {renderSmile(ink, 24)}
          <circle cx="20" cy="12.5" r="2" fill={accent} />
        </>
      );
    case 'knight':
      return (
        <>
          <circle cx="20" cy="22" r="10.5" fill={fg} stroke={ink} strokeWidth="1.8" />
          <path d="M12 16 Q20 7 28 16 Z" fill={accent} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
          {renderSmile(ink, 25)}
        </>
      );
    case 'diamond':
      return (
        <>
          <polygon points="20,7 32,20 20,33 8,20" fill={fg} stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
          {renderSmile(ink, 23.5)}
        </>
      );
    case 'flame':
      return (
        <>
          <path d="M20 7 C24 13 30 16 30 23.5 C30 29 25.5 33 20 33 C14.5 33 10 29 10 23.5 C10 18.5 13 15.5 14.5 13 C15 16 16.5 17 17.5 17 C16.5 13.5 18 10 20 7 Z" fill={fg} stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
          {renderSmile(ink, 26)}
        </>
      );
    case 'owl':
      return (
        <>
          <polygon points="10,12 16,14 12,18" fill={ink} />
          <polygon points="30,12 24,14 28,18" fill={ink} />
          <circle cx="20" cy="22" r="11" fill={fg} stroke={ink} strokeWidth="1.8" />
          <circle cx="15.5" cy="20" r="3.4" fill="#fff" stroke={ink} strokeWidth="1.4" />
          <circle cx="24.5" cy="20" r="3.4" fill="#fff" stroke={ink} strokeWidth="1.4" />
          <circle cx="15.5" cy="20" r="1.5" fill={ink} />
          <circle cx="24.5" cy="20" r="1.5" fill={ink} />
          <polygon points="20,22.5 22.8,26 17.2,26" fill="#f97316" stroke={ink} strokeWidth="1.1" strokeLinejoin="round" />
          <ellipse cx="11.5" cy="24.5" rx="2" ry="1.2" fill={accent} opacity="0.8" />
          <ellipse cx="28.5" cy="24.5" rx="2" ry="1.2" fill={accent} opacity="0.8" />
        </>
      );
    case 'star':
      return (
        <>
          <polygon
            points="20,6.5 24,15 33,16 26.2,22.4 28,31.6 20,27 12,31.6 13.8,22.4 7,16 16,15"
            fill={fg}
            stroke={ink}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          {renderSmile(ink, 22.8)}
        </>
      );
    case 'fox':
      return (
        <>
          <polygon points="9,9 17.5,16 10.5,22" fill={fg} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="31,9 22.5,16 29.5,22" fill={fg} stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="20" cy="23" r="10.5" fill={fg} stroke={ink} strokeWidth="1.8" />
          <path d="M11 23 Q20 33 29 23 Q20 20 11 23 Z" fill={accent} />
          <circle cx="15.5" cy="21" r="1.7" fill={ink} />
          <circle cx="24.5" cy="21" r="1.7" fill={ink} />
          <circle cx="20" cy="25.8" r="2" fill={ink} />
        </>
      );
  }
}

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({
  avatarId,
  level = 1,
  size = 40,
  showLevel = false,
  className = '',
}) => {
  const safeId: AvatarId = avatarId && AVATAR_PALETTE[avatarId] ? avatarId : 'crown';
  const pal = AVATAR_PALETTE[safeId];
  const rank = getRankForLevel(level);
  const gradId = `av-${safeId}-${size}`;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        className="rounded-full shadow-sm"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={gradId} cx="35%" cy="25%" r="80%">
            <stop offset="0%" stopColor={pal.bg1} />
            <stop offset="100%" stopColor={pal.bg2} />
          </radialGradient>
        </defs>
        <circle cx="20" cy="20" r="18.5" fill={`url(#${gradId})`} stroke={rank.color} strokeWidth="2.5" />
        {renderGlyph(safeId, pal.fg, pal.accent, pal.ink)}
      </svg>
      {showLevel && (
        <span
          className="absolute -bottom-1 -right-1 inline-flex min-w-[20px] items-center justify-center rounded-full border-2 border-white dark:border-slate-900 px-1 text-[10px] font-extrabold leading-[14px] text-white tabular-nums shadow"
          style={{ backgroundColor: rank.color }}
        >
          {level}
        </span>
      )}
    </div>
  );
};
