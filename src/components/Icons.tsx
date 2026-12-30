import { useContext, useEffect, useState } from 'react';
import { ReducedMotion } from './SkySurface';
import type { KubaiIconComponent, KubaiIconProps } from 'kubai-icons-react';
import KubaiArrowLeft from 'kubai-icons-react/line/icons/arrow-left';
import KubaiArrowLeftRight from 'kubai-icons-react/line/icons/arrow-left-right';
import KubaiArrowUpRight from 'kubai-icons-react/line/icons/arrow-up-right';
import KubaiAudioLines from 'kubai-icons-react/line/icons/audio-lines';
import KubaiBlocks from 'kubai-icons-react/line/icons/blocks';
import KubaiBookOpen from 'kubai-icons-react/line/icons/book-open';
import KubaiCalendarDays from 'kubai-icons-react/line/icons/calendar-days';
import KubaiCheck from 'kubai-icons-react/line/icons/check';
import KubaiChevronDown from 'kubai-icons-react/line/icons/chevron-down';
import KubaiChevronLeft from 'kubai-icons-react/line/icons/chevron-left';
import KubaiChevronRight from 'kubai-icons-react/line/icons/chevron-right';
import KubaiCompass from 'kubai-icons-react/line/icons/compass';
import KubaiCopy from 'kubai-icons-react/line/icons/copy';
import KubaiDot from 'kubai-icons-react/line/icons/dot';
import KubaiExpand from 'kubai-icons-react/line/icons/expand';
import KubaiEye from 'kubai-icons-react/line/icons/eye';
import KubaiEyeOff from 'kubai-icons-react/line/icons/eye-off';
import KubaiFlame from 'kubai-icons-react/line/icons/flame';
import KubaiGalleryHorizontal from 'kubai-icons-react/line/icons/gallery-horizontal';
import KubaiGalleryHorizontalEnd from 'kubai-icons-react/line/icons/gallery-horizontal-end';
import KubaiGamepad from 'kubai-icons-react/line/icons/gamepad';
import KubaiGem from 'kubai-icons-react/line/icons/gem';
import KubaiGift from 'kubai-icons-react/line/icons/gift';
import KubaiHeart from 'kubai-icons-react/line/icons/heart';
import KubaiImageOff from 'kubai-icons-react/line/icons/image-off';
import KubaiLayers from 'kubai-icons-react/line/icons/layers';
import KubaiLayoutGrid from 'kubai-icons-react/line/icons/layout-grid';
import KubaiLoaderCircle from 'kubai-icons-react/line/icons/loader-circle';
import KubaiMinus from 'kubai-icons-react/line/icons/minus';
import KubaiMoon from 'kubai-icons-react/line/icons/moon';
import KubaiOrbit from 'kubai-icons-react/line/icons/orbit';
import KubaiPackage from 'kubai-icons-react/line/icons/package';
import KubaiPlay from 'kubai-icons-react/line/icons/play';
import KubaiPlus from 'kubai-icons-react/line/icons/plus';
import KubaiRotate3d from 'kubai-icons-react/line/icons/rotate-3d';
import KubaiRotateCcw from 'kubai-icons-react/line/icons/rotate-ccw';
import KubaiRotateCw from 'kubai-icons-react/line/icons/rotate-cw';
import KubaiScalpel from 'kubai-icons-react/line/icons/scalpel';
import KubaiScan from 'kubai-icons-react/line/icons/scan';
import KubaiScanSearch from 'kubai-icons-react/line/icons/scan-search';
import KubaiScissors from 'kubai-icons-react/line/icons/scissors';
import KubaiSearch from 'kubai-icons-react/line/icons/search';
import KubaiSettings from 'kubai-icons-react/line/icons/settings';
import KubaiShieldCheck from 'kubai-icons-react/line/icons/shield-check';
import KubaiShuffle from 'kubai-icons-react/line/icons/shuffle';
import KubaiSliders from 'kubai-icons-react/line/icons/sliders';
import KubaiSparkle from 'kubai-icons-react/line/icons/sparkle';
import KubaiSparkles from 'kubai-icons-react/line/icons/sparkles';
import KubaiStop from 'kubai-icons-react/line/icons/stop';
import KubaiSun from 'kubai-icons-react/line/icons/sun';
import KubaiTrophy from 'kubai-icons-react/line/icons/trophy';
import KubaiType from 'kubai-icons-react/line/icons/type';
import KubaiVolume2 from 'kubai-icons-react/line/icons/volume-2';
import KubaiVolumeX from 'kubai-icons-react/line/icons/volume-x';
import KubaiX from 'kubai-icons-react/line/icons/x';
import KubaiZap from 'kubai-icons-react/line/icons/zap';

import DuoGallery from 'kubai-icons-react/duotone/icons/layout-grid';
import DuoMore from 'kubai-icons-react/duotone/icons/more-horizontal';
import DuoPack from 'kubai-icons-react/duotone/icons/package';
import DuoPlay from 'kubai-icons-react/duotone/icons/play';
import DuoStop from 'kubai-icons-react/duotone/icons/stop';
import DuoVault from 'kubai-icons-react/duotone/icons/library';
import type { RipVfxArchetype } from '@/lib/parallax-cards/types';

type IconProps = Pick<KubaiIconProps, 'size' | 'className' | 'strokeWidth' | 'variant' | 'hover' | 'title'> & {
  trigger?: 'auto' | 'parent' | 'none';
};

// Kubai's auto trigger skips dots, checks and chevrons. Bind those and field icons to their parent.
function animated(Glyph: KubaiIconComponent, trigger: IconProps['trigger'] = 'auto') {
  return function AnimatedIcon({ trigger: source = trigger, hover, ...props }: IconProps) {
    const reduced = useContext(ReducedMotion);
    return (
      <Glyph strokeWidth={1.75} {...props}
        trigger={reduced ? 'none' : source}
        hover={reduced ? undefined : hover}
      />
    );
  };
}

export const ArrowLeft = animated(KubaiArrowLeft);
export const ArrowLeftRight = animated(KubaiArrowLeftRight);
export const ArrowUpRight = animated(KubaiArrowUpRight);
export const AudioLines = animated(KubaiAudioLines);
export const Blocks = animated(KubaiBlocks);
export const BookOpen = animated(KubaiBookOpen);
export const CalendarDays = animated(KubaiCalendarDays);
export const Check = animated(KubaiCheck, 'parent');
export const ChevronDown = animated(KubaiChevronDown, 'parent');
export const ChevronLeft = animated(KubaiChevronLeft, 'parent');
export const ChevronRight = animated(KubaiChevronRight, 'parent');
export const Compass = animated(KubaiCompass);
export const Copy = animated(KubaiCopy);
export const Dot = animated(KubaiDot, 'parent');
export const Expand = animated(KubaiExpand);
export const Eye = animated(KubaiEye);
export const EyeOff = animated(KubaiEyeOff);
export const Flame = animated(KubaiFlame);
export const GalleryHorizontal = animated(KubaiGalleryHorizontal);
export const GalleryHorizontalEnd = animated(KubaiGalleryHorizontalEnd);
export const Gamepad = animated(KubaiGamepad);
export const Gem = animated(KubaiGem);
export const Gift = animated(KubaiGift);
export const Heart = animated(KubaiHeart);
export const ImageOff = animated(KubaiImageOff);
export const Layers = animated(KubaiLayers);
export const LayoutGrid = animated(KubaiLayoutGrid);
export const LoaderCircle = animated(KubaiLoaderCircle, 'parent');
export const Minus = animated(KubaiMinus);
export const Moon = animated(KubaiMoon);
export const Orbit = animated(KubaiOrbit);
export const Package = animated(KubaiPackage);
export const Play = animated(KubaiPlay);
export const Plus = animated(KubaiPlus);
export const Rotate3d = animated(KubaiRotate3d);
export const RotateCcw = animated(KubaiRotateCcw);
export const RotateCw = animated(KubaiRotateCw);
export const Scalpel = animated(KubaiScalpel);
export const Scan = animated(KubaiScan);
export const ScanSearch = animated(KubaiScanSearch);
export const Scissors = animated(KubaiScissors);
export const Search = animated(KubaiSearch, 'parent');
export const Settings = animated(KubaiSettings);
export const ShieldCheck = animated(KubaiShieldCheck);
export const Shuffle = animated(KubaiShuffle);
export const Sliders = animated(KubaiSliders);
export const Sparkle = animated(KubaiSparkle);
export const Sparkles = animated(KubaiSparkles);
export const Stop = animated(KubaiStop);
export const Sun = animated(KubaiSun);
export const Trophy = animated(KubaiTrophy);
export const Type = animated(KubaiType);
export const Volume2 = animated(KubaiVolume2);
export const VolumeX = animated(KubaiVolumeX);
export const X = animated(KubaiX);
export const Zap = animated(KubaiZap);

export const DockIconGallery = animated(DuoGallery);
export const DockIconMore = animated(DuoMore);
export const DockIconPack = animated(DuoPack);
export const DockIconPlay = animated(DuoPlay);
export const DockIconStop = animated(DuoStop);
export const DockIconVault = animated(DuoVault);

type IconComponent = ReturnType<typeof animated>;

type ToggleIconProps = Omit<IconProps, 'hover'> & {
  active: boolean;
  on: IconComponent;
  off: IconComponent;
};

// A tap starts motion on the outgoing icon. Pulse the incoming glyph, then release it for hover.
export function ToggleIcon({ active, on, off, ...props }: ToggleIconProps) {
  const [previous, setPrevious] = useState(active);
  useEffect(() => setPrevious(active), [active]);
  const Icon = active ? on : off;
  return <Icon {...props} hover={active !== previous} />;
}

const effectIcons = {
  slash: Scalpel,
  lightning: Zap,
  voxel: Blocks,
  crystal: Gem,
  vortex: Orbit,
  classic: Scissors,
} satisfies Record<RipVfxArchetype, IconComponent>;

export function VfxIcon({ archetype, ...props }: IconProps & { archetype: RipVfxArchetype }) {
  const Icon = effectIcons[archetype];
  return <Icon {...props} />;
}
