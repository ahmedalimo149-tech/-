import React from 'react';

export interface IconProps {
  className?: string;
}

/** Brand mark: Precision industrial warehouse crate + check seal */
export const BrandWarehouseMark: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M3 8.5L12 3.5L21 8.5V17.5L12 22L3 17.5V8.5Z"
      fill="currentColor"
      fillOpacity="0.14"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M3 8.5L12 13.2L21 8.5"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M12 13.2V22" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path
      d="M8.5 6.2L15.5 10"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeOpacity="0.65"
    />
  </svg>
);

/** لوحة اليوم — Executive grid overview for active client */
export const ClientOverviewIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect
      x="3.5"
      y="3.5"
      width="7.5"
      height="7.5"
      rx="1.8"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <rect
      x="13"
      y="3.5"
      width="7.5"
      height="5"
      rx="1.5"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <rect
      x="3.5"
      y="13"
      width="7.5"
      height="7.5"
      rx="1.8"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <rect
      x="13"
      y="10.5"
      width="7.5"
      height="10"
      rx="1.8"
      fill="currentColor"
      fillOpacity="0.14"
      stroke="currentColor"
      strokeWidth="1.8"
    />
  </svg>
);

/** نصف مصنع — Precision molded stacked semi-finished layers */
export const SemiFinishedIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 3L21 7.5L12 12L3 7.5L12 3Z"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M3 12.2L12 16.7L21 12.2"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M3 16.8L12 21.3L21 16.8"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** مستلزمات — Industrial hardware & assembly components */
export const SuppliesIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle
      cx="12"
      cy="12"
      r="3.2"
      fill="currentColor"
      fillOpacity="0.18"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M12 2.75V5.2M12 18.8V21.25M4.75 12H2.75M21.25 12H18.8M5.9 5.9L7.6 7.6M16.4 16.4L18.1 18.1M18.1 5.9L16.4 7.6M7.6 16.4L5.9 18.1"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle cx="12" cy="12" r="6.8" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.45" />
  </svg>
);

/** تعبئة وتغليف — Sealed packaging box with tape strip */
export const PackagingRawIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect
      x="3.5"
      y="4.5"
      width="17"
      height="15"
      rx="2.5"
      fill="currentColor"
      fillOpacity="0.14"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path d="M3.5 9.5H20.5" stroke="currentColor" strokeWidth="1.8" />
    <path
      d="M10 4.5V12.5L12 11.3L14 12.5V4.5"
      fill="currentColor"
      fillOpacity="0.22"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
  </svg>
);

/** مخزن التعبئة — Factory warehouse bay with finished stock */
export const FinishedWarehouseIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M3 9.2L12 3.5L21 9.2V20H3V9.2Z"
      fill="currentColor"
      fillOpacity="0.12"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M7.5 20V12.5H16.5V20" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M7.5 16.2H16.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="M12 12.5V20" stroke="currentColor" strokeWidth="1.6" />
  </svg>
);

/** كشف حساب اليوم — Structured daily ledger sheet */
export const DailyStatementIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect
      x="4.5"
      y="3"
      width="15"
      height="18"
      rx="2.5"
      fill="currentColor"
      fillOpacity="0.13"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path d="M8 8H16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M8 12H16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M8 16H12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="15.5" cy="16" r="1.2" fill="currentColor" />
  </svg>
);

/** سجل الحركات — Chronological audit ledger */
export const MovementsLedgerIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle
      cx="12"
      cy="12"
      r="8.5"
      fill="currentColor"
      fillOpacity="0.12"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <path
      d="M12 7.5V12.2L15.2 14"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M3.5 12H5.5M18.5 12H20.5"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeOpacity="0.55"
    />
  </svg>
);

/** الشركة والعملاء — Factory & client workspace accounts */
export const ClientsSettingsIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M4 20V7.5L10.5 4.5V20H4Z"
      fill="currentColor"
      fillOpacity="0.15"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M10.5 20V9.5L20 6.5V20H10.5Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path d="M6.8 10.5H7.8M6.8 14H7.8M14 12.5H16.5M14 16H16.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);

/** وارد / استلام — Crisp inbound arrow into tray */
export const InboundIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 4V15M12 15L7.5 10.5M12 15L16.5 10.5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M4 16.5V18.5C4 19.6 4.9 20.5 6 20.5H18C19.1 20.5 20 19.6 20 18.5V16.5"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
  </svg>
);

/** صرف — Crisp outbound arrow from tray */
export const OutboundIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M12 15V4M12 4L7.5 8.5M12 4L16.5 8.5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M4 16.5V18.5C4 19.6 4.9 20.5 6 20.5H18C19.1 20.5 20 19.6 20 18.5V16.5"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
  </svg>
);

/** تم تحميله — Freight truck dispatch icon */
export const DispatchTruckIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path
      d="M2.5 6.5H14.5V16.5H2.5V6.5Z"
      fill="currentColor"
      fillOpacity="0.14"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M14.5 9.5H18.8L21.5 12.8V16.5H14.5V9.5Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <circle cx="7" cy="17.8" r="2" fill="white" stroke="currentColor" strokeWidth="1.8" />
    <circle cx="17.5" cy="17.8" r="2" fill="white" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

/** أيقونة العميل — Client account emblem */
export const ClientBadgeIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect
      x="3"
      y="4"
      width="18"
      height="16"
      rx="3"
      fill="currentColor"
      fillOpacity="0.12"
      stroke="currentColor"
      strokeWidth="1.8"
    />
    <circle cx="12" cy="10.2" r="2.6" stroke="currentColor" strokeWidth="1.7" />
    <path
      d="M7.5 17C8.4 14.9 10.1 14 12 14C13.9 14 15.6 14.9 16.5 17"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
  </svg>
);

/** Uniform framed icon box for Section Headers & Panel Titles */
export const SectionIconBox: React.FC<{
  children: React.ReactNode;
  tone?: 'primary' | 'amber' | 'neutral';
  size?: 'sm' | 'md';
}> = ({ children, tone = 'primary', size = 'md' }) => {
  const toneClasses =
    tone === 'primary'
      ? 'bg-[#e8f3ed] border-[#c6dfd1] text-[#0f5132]'
      : tone === 'amber'
        ? 'bg-amber-50 border-amber-200 text-amber-800'
        : 'bg-neutral-100 border-neutral-200 text-neutral-700';

  const sizeClasses = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';

  return (
    <div
      className={`${sizeClasses} ${toneClasses} border inline-flex items-center justify-center shrink-0`}
    >
      {children}
    </div>
  );
};
