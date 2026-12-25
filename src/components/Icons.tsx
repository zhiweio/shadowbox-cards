/**
 * Unified Animated Icon Set powered by `kubai-icons-react` (kubai087/kubai-icons)
 * Direct per-icon subpath imports guarantee minimal bundle size and instant builds.
 * - Toolbar & control icons use `kubai-icons-react/line` (`strokeWidth={1.65}`, `trigger="auto"`).
 * - Bottom dock navigation uses `kubai-icons-react/duotone` (`trigger="auto"`, `--kd-b` adaptive tone).
 */

import React from 'react';
import ArrowUpRight from 'kubai-icons-react/line/icons/arrow-up-right';
import Check from 'kubai-icons-react/line/icons/check';
import ChevronDown from 'kubai-icons-react/line/icons/chevron-down';
import ChevronLeft from 'kubai-icons-react/line/icons/chevron-left';
import ChevronRight from 'kubai-icons-react/line/icons/chevron-right';
import Compass from 'kubai-icons-react/line/icons/compass';
import Cube from 'kubai-icons-react/line/icons/cube';
import Expand from 'kubai-icons-react/line/icons/expand';
import EyeOff from 'kubai-icons-react/line/icons/eye-off';
import Focus from 'kubai-icons-react/line/icons/focus';
import Frame from 'kubai-icons-react/line/icons/frame';
import GalleryHorizontal from 'kubai-icons-react/line/icons/gallery-horizontal';
import Gem from 'kubai-icons-react/line/icons/gem';
import LayoutGrid from 'kubai-icons-react/line/icons/layout-grid';
import Library from 'kubai-icons-react/line/icons/library';
import Minus from 'kubai-icons-react/line/icons/minus';
import Moon from 'kubai-icons-react/line/icons/moon';
import MoreHorizontal from 'kubai-icons-react/line/icons/more-horizontal';
import Orbit from 'kubai-icons-react/line/icons/orbit';
import Package from 'kubai-icons-react/line/icons/package';
import PanelRight from 'kubai-icons-react/line/icons/panel-right';
import Play from 'kubai-icons-react/line/icons/play';
import Plus from 'kubai-icons-react/line/icons/plus';
import Rotate3d from 'kubai-icons-react/line/icons/rotate-3d';
import RotateCcw from 'kubai-icons-react/line/icons/rotate-ccw';
import RotateCw from 'kubai-icons-react/line/icons/rotate-cw';
import Scissors from 'kubai-icons-react/line/icons/scissors';
import Search from 'kubai-icons-react/line/icons/search';
import Sliders from 'kubai-icons-react/line/icons/sliders';
import Sparkle from 'kubai-icons-react/line/icons/sparkle';
import Stop from 'kubai-icons-react/line/icons/stop';
import Sun from 'kubai-icons-react/line/icons/sun';
import Type from 'kubai-icons-react/line/icons/type';
import Volume2 from 'kubai-icons-react/line/icons/volume-2';
import VolumeX from 'kubai-icons-react/line/icons/volume-x';
import X from 'kubai-icons-react/line/icons/x';
import Zap from 'kubai-icons-react/line/icons/zap';
import ZoomIn from 'kubai-icons-react/line/icons/zoom-in';
import ZoomOut from 'kubai-icons-react/line/icons/zoom-out';

import DuoLayoutGrid from 'kubai-icons-react/duotone/icons/layout-grid';
import DuoLibrary from 'kubai-icons-react/duotone/icons/library';
import DuoMoreHorizontal from 'kubai-icons-react/duotone/icons/more-horizontal';
import DuoPackage from 'kubai-icons-react/duotone/icons/package';
import DuoPlay from 'kubai-icons-react/duotone/icons/play';
import DuoStop from 'kubai-icons-react/duotone/icons/stop';

import type { RipVfxArchetype } from '@/lib/parallax-cards';

export interface IconProps {
  size?: number;
  className?: string;
}

const lineProps = (size: number, className?: string) => ({
  size,
  strokeWidth: 1.65,
  trigger: 'auto' as const,
  className: className ? `shrink-0 ${className}` : 'shrink-0',
});

const duoProps = (size: number, className?: string) => ({
  size,
  trigger: 'auto' as const,
  className: className ? `shrink-0 ${className}` : 'shrink-0',
});

/* Line Animated Icons (Toolbar, Header, Vault, Inspection, Atelier) */
export const IconGallery: React.FC<IconProps> = ({ size = 16, className }) => (
  <LayoutGrid {...lineProps(size, className)} />
);

export const IconSpotlight: React.FC<IconProps> = ({ size = 16, className }) => (
  <GalleryHorizontal {...lineProps(size, className)} />
);

export const IconPack: React.FC<IconProps> = ({ size = 16, className }) => (
  <Package {...lineProps(size, className)} />
);

export const IconVault: React.FC<IconProps> = ({ size = 16, className }) => (
  <Library {...lineProps(size, className)} />
);

export const IconPlay: React.FC<IconProps> = ({ size = 14, className }) => (
  <Play {...lineProps(size, className)} />
);

export const IconStop: React.FC<IconProps> = ({ size = 14, className }) => (
  <Stop {...lineProps(size, className)} />
);

export const IconSearch: React.FC<IconProps> = ({ size = 15, className }) => (
  <Search {...lineProps(size, className)} />
);

export const IconClose: React.FC<IconProps> = ({ size = 15, className }) => (
  <X {...lineProps(size, className)} />
);

export const IconChevronLeft: React.FC<IconProps> = ({ size = 16, className }) => (
  <ChevronLeft {...lineProps(size, className)} />
);

export const IconChevronRight: React.FC<IconProps> = ({ size = 16, className }) => (
  <ChevronRight {...lineProps(size, className)} />
);

export const IconChevronDown: React.FC<IconProps> = ({ size = 14, className }) => (
  <ChevronDown {...lineProps(size, className)} />
);

export const IconCheck: React.FC<IconProps> = ({ size = 14, className }) => (
  <Check {...lineProps(size, className)} />
);

export const IconMore: React.FC<IconProps> = ({ size = 16, className }) => (
  <MoreHorizontal {...lineProps(size, className)} />
);

export const IconSun: React.FC<IconProps> = ({ size = 16, className }) => (
  <Sun {...lineProps(size, className)} />
);

export const IconMoon: React.FC<IconProps> = ({ size = 16, className }) => (
  <Moon {...lineProps(size, className)} />
);

export const IconVolumeOn: React.FC<IconProps> = ({ size = 16, className }) => (
  <Volume2 {...lineProps(size, className)} />
);

export const IconVolumeOff: React.FC<IconProps> = ({ size = 16, className }) => (
  <VolumeX {...lineProps(size, className)} />
);

export const IconLoupe: React.FC<IconProps> = ({ size = 16, className }) => (
  <ZoomIn {...lineProps(size, className)} />
);

export const IconZoomIn: React.FC<IconProps> = ({ size = 16, className }) => (
  <Plus {...lineProps(size, className)} />
);

export const IconZoomOut: React.FC<IconProps> = ({ size = 16, className }) => (
  <Minus {...lineProps(size, className)} />
);

export const IconZoomOutGlass: React.FC<IconProps> = ({ size = 16, className }) => (
  <ZoomOut {...lineProps(size, className)} />
);

export const IconResetView: React.FC<IconProps> = ({ size = 15, className }) => (
  <RotateCcw {...lineProps(size, className)} />
);

export const IconFocus: React.FC<IconProps> = ({ size = 15, className }) => (
  <Focus {...lineProps(size, className)} />
);

export const IconSlab: React.FC<IconProps> = ({ size = 16, className }) => (
  <Frame {...lineProps(size, className)} />
);

export const IconFlip: React.FC<IconProps> = ({ size = 16, className }) => (
  <Rotate3d {...lineProps(size, className)} />
);

export const IconTypography: React.FC<IconProps> = ({ size = 16, className }) => (
  <Type {...lineProps(size, className)} />
);

export const IconEyeOff: React.FC<IconProps> = ({ size = 16, className }) => (
  <EyeOff {...lineProps(size, className)} />
);

export const IconSliders: React.FC<IconProps> = ({ size = 16, className }) => (
  <Sliders {...lineProps(size, className)} />
);

export const IconCompass: React.FC<IconProps> = ({ size = 16, className }) => (
  <Compass {...lineProps(size, className)} />
);

export const IconArrowUpRight: React.FC<IconProps> = ({ size = 15, className }) => (
  <ArrowUpRight {...lineProps(size, className)} />
);

export const IconRefresh: React.FC<IconProps> = ({ size = 15, className }) => (
  <RotateCw {...lineProps(size, className)} />
);

export const IconExpand: React.FC<IconProps> = ({ size = 15, className }) => (
  <Expand {...lineProps(size, className)} />
);

export const IconPanelRight: React.FC<IconProps> = ({ size = 16, className }) => (
  <PanelRight {...lineProps(size, className)} />
);

export const IconSparkle: React.FC<IconProps> = ({ size = 15, className }) => (
  <Sparkle {...lineProps(size, className)} />
);

/* Duotone Animated Icons for the Floating Bottom Capsule Dock (Kubai 023 sec 3b) */
export const DockIconGallery: React.FC<IconProps> = ({ size = 17, className }) => (
  <DuoLayoutGrid {...duoProps(size, className)} />
);

export const DockIconPack: React.FC<IconProps> = ({ size = 17, className }) => (
  <DuoPackage {...duoProps(size, className)} />
);

export const DockIconVault: React.FC<IconProps> = ({ size = 17, className }) => (
  <DuoLibrary {...duoProps(size, className)} />
);

export const DockIconPlay: React.FC<IconProps> = ({ size = 14, className }) => (
  <DuoPlay {...duoProps(size, className)} />
);

export const DockIconStop: React.FC<IconProps> = ({ size = 14, className }) => (
  <DuoStop {...duoProps(size, className)} />
);

export const DockIconMore: React.FC<IconProps> = ({ size = 17, className }) => (
  <DuoMoreHorizontal {...duoProps(size, className)} />
);

/* 6 Pluggable Rip VFX Animated Icons (kubai-icons-react/line) */
export const VfxIcon: React.FC<{ archetype: RipVfxArchetype; size?: number; className?: string }> = ({
  archetype,
  size = 15,
  className,
}) => {
  switch (archetype) {
    case 'slash':
      return <Scissors {...lineProps(size, className)} />;
    case 'lightning':
      return <Zap {...lineProps(size, className)} />;
    case 'voxel':
      return <Cube {...lineProps(size, className)} />;
    case 'crystal':
      return <Gem {...lineProps(size, className)} />;
    case 'vortex':
      return <Orbit {...lineProps(size, className)} />;
    case 'classic':
    default:
      return <Package {...lineProps(size, className)} />;
  }
};
