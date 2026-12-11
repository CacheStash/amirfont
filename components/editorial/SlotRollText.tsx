import React from 'react';

interface SlotRollTextProps {
  text: string;
  className?: string;
  hoverColorClass?: string;
}

/**
 * Fast vertical speedometer-style text roll on parent `.group:hover`.
 * Works inside any <button>, <a>, or <Link> with className="group".
 */
export const SlotRollText: React.FC<SlotRollTextProps> = ({
  text,
  className = '',
  hoverColorClass = '',
}) => {
  return (
    <span className={`relative inline-block overflow-hidden h-[1.2em] leading-[1.2em] align-middle ${className}`}>
      <span className="block transition-transform duration-300 ease-[cubic-bezier(0.83,0,0.17,1)] group-hover:-translate-y-1/2">
        <span className="block h-[1.2em] leading-[1.2em]">{text}</span>
        <span
          className={`block h-[1.2em] leading-[1.2em] ${hoverColorClass}`}
          aria-hidden="true"
        >
          {text}
        </span>
      </span>
    </span>
  );
};

export default SlotRollText;
