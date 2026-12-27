import { WeaponId } from '../game/types';

export function WeaponSilhouette({ id, className = 'w-12 h-6' }: { id: WeaponId; className?: string }) {
  switch (id) {
    case 'ak47':
      return (
        <svg viewBox="0 0 80 30" fill="none" className={className} aria-hidden="true">
          <path d="M6 16H19L23 11H49L53 13H74V16H52L49 18H40L37 26H31L33 18H26L21 24H16L19 18H6V16Z" fill="currentColor" />
          <path d="M40 18L44 26L48 25L45 18H40Z" fill="#d97706" />
          <path d="M6 15H17V19H6V15Z" fill="#92400e" />
        </svg>
      );
    case 'm4a1':
      return (
        <svg viewBox="0 0 80 30" fill="none" className={className} aria-hidden="true">
          <path d="M6 14H18V12H36V9H43V12H54L56 14H75V16H55L53 18H42L40 25H35L36 18H28L25 25H20L22 18H18V20H6V14Z" fill="currentColor" />
          <rect x="42" y="18" width="5" height="8" rx="1" fill="#f59e0b" />
        </svg>
      );
    case 'mp40':
      return (
        <svg viewBox="0 0 80 30" fill="none" className={className} aria-hidden="true">
          <path d="M12 13H26V11H52V13H70V16H52V18H43V27H38V18H31L27 25H22L25 18H12V13Z" fill="currentColor" />
          <rect x="38" y="18" width="4" height="10" fill="#ef4444" />
        </svg>
      );
    case 'm1014':
      return (
        <svg viewBox="0 0 80 30" fill="none" className={className} aria-hidden="true">
          <path d="M5 17L19 14H74V17H53L51 19H27L22 24H16L19 18L5 20V17Z" fill="currentColor" />
          <rect x="42" y="16" width="16" height="4" rx="1" fill="#9ca3af" />
        </svg>
      );
    case 'awm':
      return (
        <svg viewBox="0 0 80 30" fill="none" className={className} aria-hidden="true">
          <path d="M4 16H21V13H47L49 14H77V16H49L47 18H37L34 25H29L31 18H21L18 22H4V16Z" fill="currentColor" />
          <rect x="27" y="7" width="18" height="4" rx="1.5" fill="#fbbf24" />
          <rect x="32" y="11" width="2" height="3" fill="currentColor" />
          <rect x="40" y="11" width="2" height="3" fill="currentColor" />
        </svg>
      );
    case 'woodpecker':
      return (
        <svg viewBox="0 0 80 30" fill="none" className={className} aria-hidden="true">
          <path d="M5 17L19 14H48L51 15H76V17H50L47 19H38L36 25H31L33 19H24L20 23H15L18 18L5 20V17Z" fill="currentColor" />
          <path d="M5 17L19 14V18L5 20V17Z" fill="#b45309" />
          <rect x="29" y="9" width="14" height="3.5" rx="1" fill="#f59e0b" />
          <rect x="38" y="19" width="4" height="6" fill="#d97706" />
        </svg>
      );
    case 'deagle':
      return (
        <svg viewBox="0 0 80 30" fill="none" className={className} aria-hidden="true">
          <path d="M22 9H58V16H36L31 27H23L27 16H22V9Z" fill="currentColor" />
          <rect x="30" y="11" width="24" height="2" fill="#9ca3af" />
        </svg>
      );
  }
}

export function GlooWallIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <path d="M4 9L14 4L24 9V21L14 25L4 21V9Z" fill="#0ea5e9" fillOpacity="0.85" stroke="#bae6fd" strokeWidth="1.5" />
      <path d="M14 4V25M4 9L14 14L24 9M9 11.5V23M19 11.5V23" stroke="#e0f2fe" strokeOpacity="0.7" strokeWidth="1.1" />
    </svg>
  );
}

export function MedkitIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="7" width="20" height="16" rx="3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
      <path d="M10 7V5C10 4.4 10.4 4 11 4H17C17.6 4 18 4.4 18 5V7" stroke="#f8fafc" strokeWidth="2" />
      <rect x="12.2" y="10.5" width="3.6" height="9" rx="0.8" fill="#16a34a" />
      <rect x="9.5" y="13.2" width="9" height="3.6" rx="0.8" fill="#16a34a" />
    </svg>
  );
}
