/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useAdmin } from '../../context/AdminContext';
import { Edit3, ExternalLink, ChevronLeft, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const InContextAdminBar: React.FC = () => {
  const { isAdmin, isLiveEditMode, toggleLiveEditMode } = useAdmin();
  const [isCollapsed, setIsCollapsed] = useState(() => {
    return localStorage.getItem('subqi_admin_bar_collapsed') === 'true';
  });

  const handleToggleCollapse = (collapsed: boolean) => {
    setIsCollapsed(collapsed);
    localStorage.setItem('subqi_admin_bar_collapsed', String(collapsed));
  };

  if (!isAdmin) return null;

  // Collapsed Minimalist State (icon > button matching BackToTop height)
  if (isCollapsed) {
    return (
      <button
        onClick={() => handleToggleCollapse(false)}
        className="fixed bottom-20 left-4 md:bottom-24 md:left-8 z-[850] h-12 w-12 flex items-center justify-center bg-[#0d0d0c] text-white border border-white/20 hover:bg-[var(--accent)] hover:text-[var(--on-accent)] transition-all cursor-pointer shadow-lg group animate-in fade-in zoom-in-90 duration-200"
        title="Expand Admin Controls"
        aria-label="Expand Admin Controls"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] group-hover:bg-[var(--on-accent)] absolute top-2 right-2 animate-pulse" />
        <ChevronRight size={20} className="group-hover:translate-x-0.5 transition-transform" />
      </button>
    );
  }

  // Expanded In-Context Admin Bar
  return (
    <div className="fixed bottom-20 left-4 md:bottom-24 md:left-8 z-[850] h-12 flex items-center gap-3 bg-[#0d0d0c]/95 backdrop-blur-md text-white border border-white/15 px-4 text-xs font-mono-tech uppercase shadow-lg animate-in fade-in slide-in-from-left-3 duration-300">
      <div className="flex items-center gap-2 pr-3 border-r border-white/20 h-5">
        <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-pulse" />
        <span className="font-semibold tracking-widest text-[10px] text-[var(--accent)]">
          ADMIN ACTIVE
        </span>
      </div>

      <button
        onClick={toggleLiveEditMode}
        className={`flex items-center gap-1.5 px-3 py-1.5 font-semibold tracking-wider text-[10px] transition-all cursor-pointer ${
          isLiveEditMode
            ? 'bg-[var(--accent)] text-[var(--on-accent)] shadow-sm'
            : 'bg-white/10 text-white hover:bg-white/20'
        }`}
      >
        <Edit3 size={12} />
        {isLiveEditMode ? 'LIVE EDITOR: ON' : 'EDIT PAGE CONTENT'}
      </button>

      <Link
        to="/backstage"
        className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-white/70 hover:text-white transition-colors pl-1"
        title="Open Backstage Admin Panel"
      >
        BACKSTAGE <ExternalLink size={11} />
      </Link>

      {/* Collapse < button */}
      <button
        onClick={() => handleToggleCollapse(true)}
        className="ml-2 pl-2 border-l border-white/20 h-5 flex items-center text-white/50 hover:text-[var(--accent)] transition-colors cursor-pointer"
        title="Minimize Admin Bar to Left"
        aria-label="Minimize Admin Bar to Left"
      >
        <ChevronLeft size={16} />
      </button>
    </div>
  );
};
