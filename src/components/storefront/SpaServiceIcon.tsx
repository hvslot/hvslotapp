import type { BrandServiceItem, SpaIconKey } from '../../types/hvslot';

export interface SpaIconMeta {
  key: SpaIconKey;
  label: string;
  shortLabel: string;
  description: string;
}

export const SPA_ICON_OPTIONS: SpaIconMeta[] = [
  {
    key: 'signature_package',
    label: 'Signature Package',
    shortLabel: 'Signature',
    description: 'Full-body ritual & multi-step sanctuary packages',
  },
  {
    key: 'hot_stone_body',
    label: 'Hot Stone & Body Massage',
    shortLabel: 'Body & Stone',
    description: 'Hot stone, aroma oil, Thai & focus bodywork',
  },
  {
    key: 'head_spa_scalp',
    label: 'Head Spa & Scalp',
    shortLabel: 'Head Spa',
    description: 'Herbal shampoo, scalp steam & neck acupressure',
  },
  {
    key: 'facial_skin_care',
    label: 'Facial & Skin Care',
    shortLabel: 'Facial & Scrub',
    description: 'Botanical facials, exfoliation & radiant scrubs',
  },
  {
    key: 'foot_reflexology',
    label: 'Foot Reflexology',
    shortLabel: 'Foot Care',
    description: 'Herbal foot soak, reflexology & basalt stone',
  },
  {
    key: 'nails_beauty',
    label: 'Nails & Beauty',
    shortLabel: 'Beauty & Care',
    description: 'Ear cleaning, grooming, manicure & finishing care',
  },
];

export function resolveServiceIconKey(
  srv: Pick<BrandServiceItem, 'iconKey' | 'category' | 'name'>
): SpaIconKey {
  if (srv.iconKey) return srv.iconKey;
  const hay = `${srv.category || ''} ${srv.name || ''}`.toLowerCase();
  if (/package|signature|pampering|four hands|combo/i.test(hay)) return 'signature_package';
  if (/head|shampoo|scalp|hair/i.test(hay)) return 'head_spa_scalp';
  if (/foot|reflexology|leg/i.test(hay)) return 'foot_reflexology';
  if (/facial|face|scrub|skin|mask/i.test(hay)) return 'facial_skin_care';
  if (/nail|ear|manicure|pedicure|lash|brow|beauty/i.test(hay)) return 'nails_beauty';
  return 'hot_stone_body';
}

interface SpaServiceIconProps {
  iconKey: SpaIconKey;
  className?: string;
}

/**
 * 0 KB crisp architectural vector SVG icons tailored to Spa & Wellness menus.
 */
export function SpaServiceIcon({ iconKey, className = 'w-6 h-6' }: SpaServiceIconProps) {
  switch (iconKey) {
    case 'signature_package':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M12 3c2.2 3.1 3.3 5.7 3.3 8.1a3.3 3.3 0 0 1-6.6 0C8.7 8.7 9.8 6.1 12 3Z" />
          <path d="M12 14.4c-3.3 0-6.2-1.8-7.8-4.7-.6 3.7 1.3 7.5 4.8 8.9 1 .4 2 .6 3 .6s2-.2 3-.6c3.5-1.4 5.4-5.2 4.8-8.9-1.6 2.9-4.5 4.7-7.8 4.7Z" />
          <path d="M7 20.5h10" />
        </svg>
      );
    case 'hot_stone_body':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <ellipse cx="12" cy="18.2" rx="7.5" ry="2.6" />
          <ellipse cx="12" cy="13.2" rx="5.5" ry="2.2" />
          <ellipse cx="12" cy="8.6" rx="3.4" ry="1.8" />
          <path d="M9.5 4.3c0-1 .8-1.4 1.2-2.1" />
          <path d="M14.2 4.5c0-1 .8-1.4 1.2-2.1" />
        </svg>
      );
    case 'head_spa_scalp':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M12 3.5c-2.8 3.2-4.5 5.4-4.5 7.5a4.5 4.5 0 0 0 9 0c0-2.1-1.7-4.3-4.5-7.5Z" />
          <path d="M5.5 18.2c1.8 1.5 4 2.3 6.5 2.3s4.7-.8 6.5-2.3" />
          <path d="M8.5 15.8c1 .7 2.2 1.1 3.5 1.1s2.5-.4 3.5-1.1" />
        </svg>
      );
    case 'facial_skin_care':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M12 3.5a7 7 0 0 0-7 7c0 4.8 3.2 8.8 7 10 3.8-1.2 7-5.2 7-10a7 7 0 0 0-7-7Z" />
          <path d="M8.5 10.5c.8-.7 1.8-.7 2.6 0" />
          <path d="M12.9 10.5c.8-.7 1.8-.7 2.6 0" />
          <path d="M10 14.8c.6.6 1.3.9 2 .9s1.4-.3 2-.9" />
        </svg>
      );
    case 'foot_reflexology':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M4.5 13.5h15l-1.5 5.2a2 2 0 0 1-1.9 1.5H7.9a2 2 0 0 1-1.9-1.5l-1.5-5.2Z" />
          <path d="M7.5 10.2c1.1-1.2 2.2-1.2 3.3 0s2.2 1.2 3.3 0 2.2-1.2 3.3 0" />
          <path d="M9.5 6.8c0-1 .7-1.5 1-2.3" />
          <path d="M14 6.8c0-1 .7-1.5 1-2.3" />
        </svg>
      );
    case 'nails_beauty':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M12 3.5 13.9 8.6 19 10.5 13.9 12.4 12 17.5 10.1 12.4 5 10.5 10.1 8.6 12 3.5Z" />
          <path d="M18.5 16.5 19.3 18.7 21.5 19.5 19.3 20.3 18.5 22.5 17.7 20.3 15.5 19.5 17.7 18.7 18.5 16.5Z" />
        </svg>
      );
  }
}
