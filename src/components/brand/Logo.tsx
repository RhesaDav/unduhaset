import { useId } from 'react';
import { Link } from 'react-router-dom';
import { appConfig } from '@/config/env';
import { cn } from '@/lib/utils';

/**
 * Lockup proportions follow public/logo.png: the mark is the dominant element
 * and the wordmark sits to its right at roughly 40% of the mark height.
 */
export const LOGO_SIZES = {
  sm: { mark: 'h-9 w-9', text: 'text-xs', gap: 'gap-2' },
  md: { mark: 'h-11 w-11', text: 'text-sm', gap: 'gap-2.5' },
  lg: { mark: 'h-16 w-16', text: 'text-xl', gap: 'gap-3' },
} as const;

export type LogoSize = keyof typeof LOGO_SIZES;

interface LogoMarkProps {
  className?: string;
  title?: string;
}

/**
 * Single source of truth for the brand mark. Rendered as inline SVG so it stays
 * sharp on every screen and keeps its transparent corners in dark mode (the old
 * JPG asset had a baked-in cream background).
 */
export function LogoMark({ className, title }: LogoMarkProps) {
  const gradientId = `logo-gradient-${useId().replace(/[:]/g, '')}`;

  return (
    <svg
      viewBox="0 0 1024 1024"
      role="img"
      aria-label={title ?? appConfig.appName}
      className={cn('h-10 w-10', className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0.08" y1="0.06" x2="0.92" y2="0.94">
          <stop offset="0%" stopColor="#8D5DF3" />
          <stop offset="26%" stopColor="#9F69E3" />
          <stop offset="47%" stopColor="#BE80CD" />
          <stop offset="67%" stopColor="#DB91B7" />
          <stop offset="88%" stopColor="#FDA3A2" />
          <stop offset="100%" stopColor="#FDA3A2" />
        </linearGradient>
      </defs>
      <rect x="204" y="198" width="616" height="624" rx="130" fill={`url(#${gradientId})`} />
      <circle cx="717.5" cy="298.5" r="30.5" fill="#6FE6B6" />
      <g fill="#FFFFFF">
        <path
          fillRule="evenodd"
          d="M481.5 305 Q483 300 488 300 L535 300 Q540 300 541.5 305 L630 531 Q632 537 626 537 L581 537 Q576 537 574.5 532 L557 488 L466 488 L448.5 532 Q447 537 442 537 L397 537 Q391 537 393 531 Z M512 360 L478 447 L546 447 Z"
        />
        <path d="M495 514 L528 514 Q533 514 533 519 L533 568 Q533 573 538 573 L556 573 Q563 573 561.5 579 L515 627 Q511.5 631 508 627 L461.5 579 Q460 573 467 573 L485 573 Q490 573 490 568 L490 519 Q490 514 495 514 Z" />
        <path d="M399 588 L424 588 C434 588 441 581 441 574 C441 567 438 563 431 563 L391 563 C379 563 373 570 370 581 L351 626 C348 634 349 645 350 649 C352 660 360 668 376 673 C381 675 387 675 396 675 L627 675 C636 675 642 675 647 673 C663 668 671 660 673 649 C674 645 675 634 672 626 L653 581 C650 570 644 563 632 563 L592 563 C585 563 582 567 582 574 C582 581 589 588 599 588 L624 588 L646 634 C650 641 649 650 640 650 L383 650 C374 650 373 641 377 634 Z" />
        <path d="M350 678 C356 690 380 695 512 695 C644 695 668 690 674 678 L674 690 C674 707 658 721 636 721 L388 721 C366 721 350 707 350 690 Z" />
      </g>
    </svg>
  );
}

interface LogoProps {
  className?: string;
  size?: LogoSize;
  /** Wrap the logo in a link to the landing page. */
  link?: boolean;
  linkTo?: string;
  /** Hide the "Unduh Aset" text and render the mark only. */
  markOnly?: boolean;
}

export function Logo({
  className,
  size = 'md',
  link = true,
  linkTo = '/',
  markOnly = false,
}: LogoProps) {
  const sizing = LOGO_SIZES[size];
  const [firstWord, ...restWords] = appConfig.appName.split(' ');
  const restWord = restWords.join(' ');

  const content = (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap font-extrabold leading-none tracking-tight',
        sizing.gap,
      )}
    >
      <LogoMark className={cn(sizing.mark, 'shrink-0')} />
      {!markOnly && (
        <span className={cn('text-foreground', sizing.text)}>
          {firstWord} {restWord && <span className="text-brand-violet">{restWord}</span>}
        </span>
      )}
    </span>
  );

  if (!link) return <span className={className}>{content}</span>;

  return (
    <Link
      to={linkTo}
      aria-label={appConfig.appName}
      className={cn('inline-flex transition-opacity hover:opacity-90', className)}
    >
      {content}
    </Link>
  );
}
