import type { Transition, Variants } from 'framer-motion';

/** Đường cong chuẩn nhanh mượt (150ms–250ms), không nảy quá đà */
export const EASE_SMOOTH = [0.22, 1, 0.36, 1] as const;

/** Spring nhẹ cho nền trượt layoutId của Tab / Segmented Control */
export const SPRING_TAB: Transition = {
  type: 'spring',
  stiffness: 480,
  damping: 38,
  mass: 0.8,
};

/** Spring nhẹ cho sắp xếp danh sách / lưới thẻ */
export const LAYOUT_TRANSITION: Transition = {
  duration: 0.2,
  ease: EASE_SMOOTH,
};

export const BACKDROP_VARIANTS: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.16, ease: 'easeOut' } },
  exit: { opacity: 0, transition: { duration: 0.14, ease: 'easeIn' } },
};

export const MODAL_VARIANTS: Variants = {
  initial: { opacity: 0, scale: 0.96, y: 8 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.2, ease: EASE_SMOOTH },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 6,
    transition: { duration: 0.15, ease: 'easeIn' },
  },
};

export const POPOVER_VARIANTS: Variants = {
  initial: { opacity: 0, scale: 0.96, y: -4 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.15, ease: EASE_SMOOTH },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: -4,
    transition: { duration: 0.12, ease: 'easeIn' },
  },
};

export const POPOVER_UP_VARIANTS: Variants = {
  initial: { opacity: 0, scale: 0.96, y: 6 },
  animate: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.16, ease: EASE_SMOOTH },
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 6,
    transition: { duration: 0.12, ease: 'easeIn' },
  },
};

export const NOTE_SWITCH_VARIANTS: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.18, ease: EASE_SMOOTH },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.09, ease: 'easeIn' },
  },
};

export const DRAWER_VARIANTS: Variants = {
  initial: { x: '-100%' },
  animate: {
    x: 0,
    transition: { duration: 0.24, ease: EASE_SMOOTH },
  },
  exit: {
    x: '-100%',
    transition: { duration: 0.19, ease: [0.4, 0, 1, 1] },
  },
};

export const TOAST_VARIANTS: Variants = {
  initial: { opacity: 0, y: 12, scale: 0.96 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.2, ease: EASE_SMOOTH },
  },
  exit: {
    opacity: 0,
    y: 8,
    scale: 0.96,
    transition: { duration: 0.15, ease: 'easeIn' },
  },
};
