import React from 'react';
import type { RipVfxArchetype } from '@/lib/parallax-cards';

interface IconProps {
  size?: number;
  className?: string;
}

const baseProps = (size: number, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 16 16',
  fill: 'none',
  'aria-hidden': true as const,
  className: className ? `shrink-0 ${className}` : 'shrink-0',
});

export const IconGallery: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="2" y="2" width="5" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.45" />
    <rect x="9" y="2" width="5" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.45" />
    <rect x="2" y="9" width="5" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.45" />
    <rect x="9" y="9" width="5" height="5" rx="1.2" stroke="currentColor" strokeWidth="1.45" />
  </svg>
);

export const IconPack: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="3.25" y="1.75" width="9.5" height="12.5" rx="1.5" stroke="currentColor" strokeWidth="1.45" />
    <path d="M3.25 4.75h9.5" stroke="currentColor" strokeWidth="1.35" />
    <path d="M5.75 8.25h4.5M5.75 10.75h2.75" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
  </svg>
);

export const IconVault: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <path
      d="M2.25 4.25A1.5 1.5 0 0 1 3.75 2.75h8.5a1.5 1.5 0 0 1 1.5 1.5v7.5a1.5 1.5 0 0 1-1.5 1.5h-8.5a1.5 1.5 0 0 1-1.5-1.5v-7.5Z"
      stroke="currentColor"
      strokeWidth="1.45"
    />
    <path d="M2.25 6.25h11.5M6.25 9.5h3.5" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
  </svg>
);

export const IconPlay: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 2.75 13 8l-9 5.25V2.75Z" fill="currentColor" />
  </svg>
);

export const IconStop: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="3.25" y="3.25" width="9.5" height="9.5" rx="1.75" fill="currentColor" />
  </svg>
);

export const IconSearch: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="7.2" cy="7.2" r="4.8" stroke="currentColor" strokeWidth="1.5" />
    <path d="m11 11 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

export const IconClose: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" />
  </svg>
);

export const IconChevronLeft: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M10 3.25 5.25 8 10 12.75" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconChevronRight: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M6 3.25 10.75 8 6 12.75" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconChevronDown: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3.75 6 8 10.25 12.25 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconCheck: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3.25 8.25 6.5 11.5 12.75 4.75" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconMore: React.FC<IconProps> = ({ size = 16, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="3.5" cy="8" r="1.2" fill="currentColor" />
    <circle cx="8" cy="8" r="1.2" fill="currentColor" />
    <circle cx="12.5" cy="8" r="1.2" fill="currentColor" />
  </svg>
);

export const IconSun: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="8" cy="8" r="3" stroke="currentColor" strokeWidth="1.45" />
    <path
      d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.58 3.58l1.06 1.06M11.36 11.36l1.06 1.06M12.42 3.58l-1.06 1.06M4.64 11.36l-1.06 1.06"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

export const IconMoon: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path
      d="M12.8 9.9A5.4 5.4 0 0 1 6.1 3.2a5.4 5.4 0 1 0 6.7 6.7Z"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinejoin="round"
    />
  </svg>
);

export const IconVolumeOn: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M2.5 6.25h2.4l3.1-2.5v8.5l-3.1-2.5H2.5V6.25Z" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" />
    <path d="M10.75 5.6a3.4 3.4 0 0 1 0 4.8M12.6 3.8a5.8 5.8 0 0 1 0 8.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const IconVolumeOff: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M2.5 6.25h2.4l3.1-2.5v8.5l-3.1-2.5H2.5V6.25Z" stroke="currentColor" strokeWidth="1.45" strokeLinejoin="round" />
    <path d="m10.75 6 3 4M13.75 6l-3 4" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
  </svg>
);

export const IconLoupe: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="7" cy="7" r="4.6" stroke="currentColor" strokeWidth="1.45" />
    <path d="M7 5v4M5 7h4M10.5 10.5l3.25 3.25" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
  </svg>
);

export const IconSlab: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <rect x="2.75" y="1.5" width="10.5" height="13" rx="1.8" stroke="currentColor" strokeWidth="1.45" />
    <rect x="4.5" y="5.25" width="7" height="7.5" rx="0.9" stroke="currentColor" strokeWidth="1.25" />
    <path d="M5 3.4h6" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
  </svg>
);

export const IconFlip: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M13 8a5 5 0 1 0-1.46 3.54" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
    <path d="M13 4.25V8h-3.75" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconTypography: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M3 3.25h10M8 3.25v9.5M5.5 12.75h5" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
  </svg>
);

export const IconEyeOff: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M2.25 8s2.25-3.75 5.75-3.75c1.1 0 2.08.37 2.9.92M13.75 8s-2.25 3.75-5.75 3.75c-1.15 0-2.16-.4-3-.98" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <path d="m2.75 2.75 10.5 10.5" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
  </svg>
);

export const IconSliders: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" />
    <circle cx="5.5" cy="4.5" r="1.4" fill="currentColor" />
    <circle cx="10.5" cy="8" r="1.4" fill="currentColor" />
    <circle cx="6.5" cy="11.5" r="1.4" fill="currentColor" />
  </svg>
);

export const IconCompass: React.FC<IconProps> = ({ size = 15, className }) => (
  <svg {...baseProps(size, className)}>
    <circle cx="8" cy="8" r="5.75" stroke="currentColor" strokeWidth="1.4" />
    <path d="m10.6 5.4-1.5 3.7-3.7 1.5 1.5-3.7 3.7-1.5Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
  </svg>
);

export const IconArrowUpRight: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4.5 11.5 11.5 4.5M6 4.5h5.5V10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const IconRefresh: React.FC<IconProps> = ({ size = 14, className }) => (
  <svg {...baseProps(size, className)}>
    <path d="M13 8a5 5 0 1 1-1.35-3.42" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" />
    <path d="M13 2.75v2.75h-2.75" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* 6 Bespoke Geometric Rip VFX Icons (zero decorative emojis) */
export const VfxIcon: React.FC<{ archetype: RipVfxArchetype; size?: number; className?: string }> = ({
  archetype,
  size = 14,
  className,
}) => {
  switch (archetype) {
    case 'slash':
      return (
        <svg {...baseProps(size, className)}>
          <path d="M2.5 13.5 13.5 2.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
          <path d="M5.5 2.75 7.25 4.5M11.5 8.75l1.75 1.75" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'lightning':
      return (
        <svg {...baseProps(size, className)}>
          <path d="M9 1.75 4 8.5h3.75L7 14.25l5-6.75H8.25L9 1.75Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case 'voxel':
      return (
        <svg {...baseProps(size, className)}>
          <path d="M8 2 13 4.8v6.4L8 14l-5-2.8V4.8L8 2Z" stroke="currentColor" strokeWidth="1.35" strokeLinejoin="round" />
          <path d="M8 8v6M8 8l5-3.2M8 8 3 4.8" stroke="currentColor" strokeWidth="1.25" />
        </svg>
      );
    case 'crystal':
      return (
        <svg {...baseProps(size, className)}>
          <path d="M8 1.75 13.25 8 8 14.25 2.75 8 8 1.75Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M8 4.75 10.5 8 8 11.25 5.5 8 8 4.75Z" fill="currentColor" fillOpacity="0.28" />
        </svg>
      );
    case 'vortex':
      return (
        <svg {...baseProps(size, className)}>
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.35" strokeDasharray="3.2 2.2" />
          <circle cx="8" cy="8" r="2.25" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'classic':
    default:
      return (
        <svg {...baseProps(size, className)}>
          <rect x="3.5" y="2" width="9" height="12" rx="1.3" stroke="currentColor" strokeWidth="1.4" />
          <path d="M3.5 5h9" stroke="currentColor" strokeWidth="1.35" strokeDasharray="1.8 1.2" />
        </svg>
      );
  }
};
