import { motion } from "framer-motion";

const EASE = [0.16, 1, 0.3, 1];

/** Sections rise into place. Nothing animates the page as a whole. */
export function Rise({ children, delay = 0, className }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

export default Rise;
