import { motion, useReducedMotion } from 'motion/react';
import { useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { pageVariants } from '@/lib/motion';

export function PageTransition({ children }: { children: ReactNode }) {
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  if (reduceMotion) return <>{children}</>;

  // Intentionally no AnimatePresence / `mode="wait"`: waiting for the old page
  // to fade out before mounting the new one caused a blank frame and a scroll
  // jump on every navigation. Re-keying the wrapper remounts the new page
  // immediately and simply fades it in.
  return (
    <motion.div key={location.pathname} variants={pageVariants} initial="initial" animate="animate">
      {children}
    </motion.div>
  );
}
