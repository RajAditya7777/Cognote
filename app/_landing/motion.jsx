'use client';

import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';

/** A section that rises out of the dark as it arrives and sinks back as it leaves. */
export function Scene({ last = false, className = '', children, ...props }) {
  const ref = useRef(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.95', 'start 0.5', 'end 0.42', 'end 0.05'] });
  const opacity = useTransform(scrollYProgress, [0, 1 / 3, 2 / 3, 1], [0, 1, 1, last ? 1 : 0]);
  const y = useTransform(scrollYProgress, [0, 1 / 3], [70, 0]);
  return (
    <section ref={ref} className={className} {...props}>
      <motion.div style={still ? { opacity: 1, y: 0 } : { opacity, y }}>{children}</motion.div>
    </section>
  );
}

/** Text or a card that appears from top to bottom, as if lit by a passing light. */
export function Rise({ delay = 0, className, children }) {
  const still = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={still ? false : { opacity: 0, y: 34, filter: 'brightness(0.3)' }}
      whileInView={{ opacity: 1, y: 0, filter: 'brightness(1)' }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{ duration: 0.9, delay, ease: [0.2, 0.7, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}
