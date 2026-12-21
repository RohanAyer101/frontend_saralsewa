import {
  RiBookOpenLine,
  RiBrushLine,
  RiDropLine,
  RiFileTextLine,
  RiFlashlightLine,
  RiHammerLine,
  RiHeartLine,
  RiInformationLine,
  RiLeafLine,
  RiNotification3Line,
  RiPaintBrushLine,
  RiScissorsLine,
  RiSettings3Line,
  RiShieldCheckLine,
  RiSparklingLine,
  RiStarFill,
  RiStarLine,
  RiTempColdLine,
  RiToolsLine,
  RiTruckLine,
  RiUserLine,
  RiCheckboxCircleLine
} from 'react-icons/ri';

export const CATEGORY_ICON_OPTIONS = [
  { value: 'tools', label: 'General / Tools', Icon: RiToolsLine },
  { value: 'plumbing', label: 'Plumbing', Icon: RiDropLine },
  { value: 'electrical', label: 'Electrical', Icon: RiFlashlightLine },
  { value: 'appliance', label: 'Appliance / AC', Icon: RiTempColdLine },
  { value: 'carpentry', label: 'Carpentry', Icon: RiHammerLine },
  { value: 'painting', label: 'Painting', Icon: RiPaintBrushLine },
  { value: 'cleaning', label: 'Cleaning', Icon: RiSparklingLine },
  { value: 'gardening', label: 'Gardening', Icon: RiLeafLine },
  { value: 'moving', label: 'Moving / Delivery', Icon: RiTruckLine },
  { value: 'repair', label: 'Repair & Maintenance', Icon: RiSettings3Line },
  { value: 'beauty', label: 'Beauty & Wellness', Icon: RiScissorsLine },
  { value: 'tutoring', label: 'Tutoring', Icon: RiBookOpenLine },
  { value: 'care', label: 'Home Care', Icon: RiHeartLine },
  { value: 'security', label: 'Security', Icon: RiShieldCheckLine },
  { value: 'cleaning-brush', label: 'Deep Cleaning', Icon: RiBrushLine }
];

const CATEGORY_ICON_BY_KEY = Object.fromEntries(CATEGORY_ICON_OPTIONS.map((option) => [option.value, option.Icon]));

const CATEGORY_CODE_TO_KEY = {
  PLUMBING: 'plumbing',
  ELECTRICAL: 'electrical',
  APPLIANCE: 'appliance',
  CARPENTRY: 'carpentry',
  PAINTING: 'painting',
  CLEANING: 'cleaning',
  GARDENING: 'gardening',
  MOVING: 'moving',
  REPAIR: 'repair',
  BEAUTY: 'beauty',
  TUTORING: 'tutoring',
  CARE: 'care',
  SECURITY: 'security'
};

const CATEGORY_NAME_TO_KEY = {
  'plumbing services': 'plumbing',
  'electrical services': 'electrical',
  'ac & home appliances': 'appliance',
  'carpentry & maintenance': 'carpentry',
  'painting services': 'painting',
  'gardening services': 'gardening',
  'cleaning services': 'cleaning'
};

export function categoryIconKey(category) {
  if (category?.icon && CATEGORY_ICON_BY_KEY[category.icon]) return category.icon;
  if (CATEGORY_CODE_TO_KEY[category?.code]) return CATEGORY_CODE_TO_KEY[category.code];
  const byName = CATEGORY_NAME_TO_KEY[(category?.name || '').toLowerCase()];
  if (byName) return byName;
  return 'tools';
}

export function CategoryIcon({ category, icon, className = 'inline-icon' }) {
  const key = category ? categoryIconKey(category) : icon && CATEGORY_ICON_BY_KEY[icon] ? icon : 'tools';
  const Icon = CATEGORY_ICON_BY_KEY[key] || RiToolsLine;
  return <Icon className={className} aria-hidden="true" />;
}

export const NOTIFICATION_ICONS = {
  SYSTEM: RiInformationLine,
  BOOKING: RiFileTextLine,
  ACCOUNT: RiUserLine,
  APPROVAL: RiCheckboxCircleLine,
  DOCUMENT: RiFileTextLine
};

export function NotificationIcon({ type, className = 'h-5 w-5' }) {
  const Icon = NOTIFICATION_ICONS[type] || RiNotification3Line;
  return <Icon className={className} aria-hidden="true" />;
}

export function RatingStars({ rating = 0, max = 5, className = '', starClassName = 'h-4 w-4' }) {
  const filled = Math.max(0, Math.min(max, Math.round(Number(rating) || 0)));
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} aria-label={`${filled} out of ${max} stars`}>
      {Array.from({ length: max }, (_, index) =>
        index < filled ? (
          <RiStarFill key={index} className={`${starClassName} text-amber-400`} aria-hidden="true" />
        ) : (
          <RiStarLine key={index} className={`${starClassName} text-slate-300 dark:text-slate-600`} aria-hidden="true" />
        )
      )}
    </span>
  );
}
