/**
 * Unified inline-SVG icon set (consistent 24x24 viewBox, stroke-width 2).
 * Zero external image/icon dependencies.
 */

import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
  label?: string;
}

const baseProps = (size: number, className?: string, label?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  role: label ? ('img' as const) : undefined,
  'aria-label': label,
  'aria-hidden': label ? undefined : (true as const),
});

export const LogoIcon: React.FC<IconProps> = ({ size = 36, className }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect x="2" y="2" width="60" height="60" rx="16" fill="#4f9d69" stroke="#d9934c" strokeWidth="4" />
    <circle cx="32" cy="36" r="18" fill="#ef4444" stroke="#ffe0e0" strokeWidth="3" />
    <path d="M20 20 L25 9 L32 15 L39 9 L44 20 Z" fill="#fbbf24" stroke="#92400e" strokeWidth="1.5" strokeLinejoin="round" />
    <circle cx="26" cy="34.5" r="2.6" fill="#450a0a" />
    <circle cx="38" cy="34.5" r="2.6" fill="#450a0a" />
    <circle cx="25.2" cy="33.7" r="0.9" fill="#ffffff" />
    <circle cx="37.2" cy="33.7" r="0.9" fill="#ffffff" />
    <ellipse cx="22.5" cy="38.5" rx="2.6" ry="1.5" fill="#fca5a5" opacity="0.85" />
    <ellipse cx="41.5" cy="38.5" rx="2.6" ry="1.5" fill="#fca5a5" opacity="0.85" />
    <path d="M26 41.5 Q32 46.5 38 41.5" fill="none" stroke="#450a0a" strokeWidth="2.6" strokeLinecap="round" />
  </svg>
);

export const CrownIcon: React.FC<IconProps> = ({ size = 24, className }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path
      d="M4 23 L7 9 L16 16 L25 9 L28 23 Z"
      fill="#fbbf24"
      stroke="#78350f"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <rect x="5" y="24" width="22" height="3.5" rx="1.5" fill="#f59e0b" stroke="#78350f" strokeWidth="1.2" />
    <circle cx="7" cy="8.5" r="2" fill="#fef08a" stroke="#78350f" strokeWidth="1" />
    <circle cx="16" cy="7" r="2.2" fill="#fef08a" stroke="#78350f" strokeWidth="1" />
    <circle cx="25" cy="8.5" r="2" fill="#fef08a" stroke="#78350f" strokeWidth="1" />
  </svg>
);

export const UndoIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M9 14 4 9l5-5" />
    <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
  </svg>
);

export const RedoIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="m15 14 5-5-5-5" />
    <path d="M4 20v-7a4 4 0 0 1 4-4h12" />
  </svg>
);

export const HintIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
    <path d="M9 18h6" />
    <path d="M10 22h4" />
  </svg>
);

export const FlipIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
    <path d="M16 16h5v5" />
  </svg>
);

export const DrawIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="m11 17 2 2a1 1 0 1 0 3-3" />
    <path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4" />
    <path d="M3 4l2 1" />
  </svg>
);

export const FlagIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
    <line x1="4" x2="4" y1="22" y2="15" />
  </svg>
);

export const SettingsIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

export const SoundOnIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
  </svg>
);

export const SoundOffIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <line x1="22" x2="16" y1="9" y2="15" />
    <line x1="16" x2="22" y1="9" y2="15" />
  </svg>
);

export const HelpIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <circle cx="12" cy="12" r="10" />
    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
    <line x1="12" x2="12.01" y1="17" y2="17" />
  </svg>
);

export const NewGameIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
);

export const RestartIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

export const StatsIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <line x1="18" x2="18" y1="20" y2="10" />
    <line x1="12" x2="12" y1="20" y2="4" />
    <line x1="6" x2="6" y1="20" y2="14" />
  </svg>
);

export const TrainingIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
    <path d="M6 12v5c3 3 9 3 12 0v-5" />
  </svg>
);

export const PlayIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <polygon points="5 3 19 12 5 21 5 3" />
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <rect x="6" y="4" width="4" height="16" />
    <rect x="14" y="4" width="4" height="16" />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <line x1="18" x2="6" y1="6" y2="18" />
    <line x1="6" x2="18" y1="6" y2="18" />
  </svg>
);

export const AlertIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
    <line x1="12" x2="12" y1="9" y2="13" />
    <line x1="12" x2="12.01" y1="17" y2="17" />
  </svg>
);

export const ClockIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

export const CopyIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
  </svg>
);

export const ExportIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" x2="12" y1="3" y2="15" />
  </svg>
);

export const ImportIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" x2="12" y1="15" y2="3" />
  </svg>
);

export const StepBackIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <polygon points="19 20 9 12 19 4 19 20" />
    <line x1="5" x2="5" y1="19" y2="5" />
  </svg>
);

export const StepForwardIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <polygon points="5 4 15 12 5 20 5 4" />
    <line x1="19" x2="19" y1="5" y2="19" />
  </svg>
);

export const StopIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <rect width="14" height="14" x="5" y="5" rx="2" />
  </svg>
);

export const UserIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
  </svg>
);

export const GlobeIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <circle cx="12" cy="12" r="10" />
    <path d="M2 12h20" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </svg>
);

export const TrophyIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
    <path d="M4 22h16" />
    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
    <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
  </svg>
);

export const LinkIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
  </svg>
);

export const LogoutIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" x2="9" y1="12" y2="12" />
  </svg>
);

export const ChatIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
);

export const CheckIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const GamepadIcon: React.FC<IconProps> = ({ size = 18, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <line x1="6" x2="10" y1="11" y2="11" />
    <line x1="8" x2="8" y1="9" y2="13" />
    <line x1="15" x2="15.01" y1="12" y2="12" />
    <line x1="18" x2="18.01" y1="10" y2="10" />
    <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" />
  </svg>
);

export const CloudUploadIcon: React.FC<IconProps> = ({ size = 16, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
    <path d="M12 12v9" />
    <path d="m16 16-4-4-4 4" />
  </svg>
);

export const TrashIcon: React.FC<IconProps> = ({ size = 15, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M3 6h18" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

export const ExternalLinkIcon: React.FC<IconProps> = ({ size = 14, className, label }) => (
  <svg {...baseProps(size, className, label)}>
    <path d="M15 3h6v6" />
    <path d="M10 14 21 3" />
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
  </svg>
);

export const BrandLogo: React.FC<{ size?: number; className?: string }> = ({
  size = 40,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = React.useState(false);

  if (imgFailed) {
    return <LogoIcon size={size} className={className} />;
  }

  return (
    <img
      src="/src/assets/images/checkers_kids_logo_1797756952052.jpg"
      alt="Classic Checkers (Draughts) Logo"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`shrink-0 rounded-[12px] border-2 border-amber-500/60 object-cover shadow-sm ${className}`}
      style={{ width: size, height: size }}
    />
  );
};

