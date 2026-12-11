import type { ComponentType, SVGProps } from 'react';

// Small inline icons: no icon font, no extra request, inherit the text colour.
type IconProps = SVGProps<SVGSVGElement>;
type Icon = ComponentType<IconProps>;

function icon(paths: React.ReactNode): Icon {
  function Svg(props: IconProps) {
    return (
      <svg
        width={18}
        height={18}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        {...props}
      >
        {paths}
      </svg>
    );
  }
  return Svg;
}

export const PhoneIcon = icon(<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />);
export const ChatIcon = icon(<path d="M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 21l2-5.8A8.4 8.4 0 1 1 21 11.5z" />);
export const DirectionsIcon = icon(<path d="m3 11 18-8-8 18-2-8z" />);
export const GlobeIcon = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </>,
);
export const MailIcon = icon(
  <>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </>,
);
export const CheckCircleIcon = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="m8 12.5 2.8 2.8L16 10" />
  </>,
);
export const SearchIcon = icon(
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </>,
);
export const LocateIcon = icon(
  <>
    <circle cx="12" cy="12" r="7" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
  </>,
);
export const MapPinIcon = icon(
  <>
    <path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </>,
);
export const ClockIcon = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </>,
);
export const ChevronRightIcon = icon(<path d="m9 6 6 6-6 6" />);
export const ChevronLeftIcon = icon(<path d="m15 6-6 6 6 6" />);
export const ShieldIcon = icon(<path d="M12 3 4 6v6c0 5 3.4 8 8 9 4.6-1 8-4 8-9V6z" />);

const SchoolIcon = icon(<path d="M3 21h18M5 21V10l7-4 7 4v11M9 21v-5h6v5M12 6V3h3" />);
const BlocksIcon = icon(
  <>
    <rect x="3" y="13" width="8" height="8" rx="1" />
    <rect x="13" y="13" width="8" height="8" rx="1" />
    <rect x="8" y="3" width="8" height="8" rx="1" />
  </>,
);
const CapIcon = icon(
  <>
    <path d="m2 9 10-5 10 5-10 5z" />
    <path d="M6 11v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22 9v6" />
  </>,
);
const TargetIcon = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="1.5" />
  </>,
);
const PencilIcon = icon(<path d="M4 20l4-1 11-11-3-3L5 16zM14 6l3 3" />);
const LanguageIcon = icon(
  <path d="M4 5h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM20 9h.5A1.5 1.5 0 0 1 22 10.5v5a1.5 1.5 0 0 1-1.5 1.5H20v3l-3-3h-4" />,
);
const LaptopIcon = icon(
  <>
    <rect x="4" y="5" width="16" height="11" rx="1.5" />
    <path d="M2 19h20" />
  </>,
);
const BedIcon = icon(
  <>
    <path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5" />
    <circle cx="7" cy="11" r="1.6" />
  </>,
);
const BookIcon = icon(<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21a2 2 0 0 1 2-2h13" />);

export function categoryIcon(slug: string): Icon {
  if (slug === 'schools') return SchoolIcon;
  if (slug === 'preschools') return BlocksIcon;
  if (slug.includes('coaching')) return TargetIcon;
  if (slug.includes('tuition')) return PencilIcon;
  if (slug.includes('language')) return LanguageIcon;
  if (slug.includes('computer')) return LaptopIcon;
  if (slug.includes('hostel')) return BedIcon;
  if (slug.includes('book')) return BookIcon;
  return CapIcon;
}

/** Brand mark: an open book under a rising sun. Deliberately not a letter, while the name is undecided. */
export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="10" fill="#ff9b7a" />
      <circle cx="16" cy="10.2" r="3.3" fill="#3730a3" />
      <path d="M15.3 16.1c-2.5-1.5-5.3-1.9-8.3-1.4v9.2c3-.5 5.8-.1 8.3 1.4z" fill="#1a1033" />
      <path d="M16.7 16.1c2.5-1.5 5.3-1.9 8.3-1.4v9.2c-3-.5-5.8-.1-8.3 1.4z" fill="#1a1033" />
    </svg>
  );
}
