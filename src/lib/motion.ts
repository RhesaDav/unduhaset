import type { Transition, Variants } from 'motion/react';

export const EASE = [0.2, 0, 0, 1] as const;

export const springSoft: Transition = {
  type: 'spring',
  stiffness: 260,
  damping: 30,
  mass: 0.9,
};

export const pageVariants: Variants = {
  // Enter-only transition. No transform/scale here: scaling the whole route
  // creates a new containing block and forces extra repaints on top of the
  // backdrop-filter / fixed backgrounds, which showed up as flicker.
  initial: { opacity: 0, y: 8 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: EASE },
  },
};

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.45, ease: EASE } },
};

export const staggerContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.055, delayChildren: 0.04 } },
};

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.42, ease: EASE } },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.35, ease: EASE } },
};

export const hoverLift = {
  whileHover: { y: -2 },
  whileTap: { y: 0, scale: 0.997 },
  transition: { duration: 0.18, ease: EASE },
} as const;
