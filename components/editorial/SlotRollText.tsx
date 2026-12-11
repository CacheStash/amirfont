import React from 'react';

interface SlotRollTextProps {
  text: string;
  className?: string;
  hoverColorClass?: string;
}

/**
 * Fast vertical speedometer-style text roll on parent `.group:hover`.
 * Enforces single-line nowrap so multi-word titles never wrap and collide.
 */
export const SlotRollText: React.FC<SlotRollTextProps> = ({
  text,
  className = '',
  hoverColorClass = '',
}) => {
  return (
    <span className={`relative inline-block overflow-hidden h-[1.18em] leading-[1.18em] align-middle whitespace-nowrap ${className}`}>
      <span className="block transition-transform duration-300 ease-[cubic-bezier(0.83,0,0.17,1)] group-hover:-translate-y-1/2">
        <span className="block h-[1.18em] leading-[1.18em] whitespace-nowrap">{text}</span>
        <span
          className={`block h-[1.18em] leading-[1.18em] whitespace-nowrap ${hoverColorClass}`}
          aria-hidden="true"
        >
          {text}
        </span>
      </span>
    </span>
  );
};

export default SlotRollText;
