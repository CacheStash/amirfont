import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Layers, Sparkles, Sliders, PenTool, ShieldCheck, Download, Move, Smartphone } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { InContextCardWrapper, InContextAddSectionButton } from '../components/admin/InContextCardWrapper';

interface ContentItem {
  id?: string;
  title: string;
  content: string;
  section_id: string;
  category: string;
  sort_order: number;
  type?: string;
}

const CanvasLanding: React.FC = () => {
  const CANVAS_APP_URL = "https://canvas.subqi.com";
  const [canvasItems, setCanvasItems] = useState<ContentItem[]>([]);

  const fetchCanvasContent = async () => {
    try {
      const { data } = await supabase
        .from('site_content')
        .select('*')
        .eq('category', 'canvas')
        .order('sort_order', { ascending: true });
      if (data && data.length > 0) {
        setCanvasItems(data);
      }
    } catch (err) {
      console.error('Failed to load canvas site content:', err);
    }
  };

  useEffect(() => {
    fetchCanvasContent();
  }, []);

  const getItem = (secId: string, fallbackTitle: string, fallbackContent: string) => {
    const found = canvasItems.find(i => i.section_id === secId || i.section_id === secId.replace('CV', ''));
    if (found) {
      return {
        id: found.id,
        title: found.title || fallbackTitle,
        content: found.content || fallbackContent,
        section_id: found.section_id || secId,
        category: 'canvas',
        sort_order: found.sort_order ?? 0,
        type: found.type || 'page'
      };
    }
    return {
      title: fallbackTitle,
      content: fallbackContent,
      section_id: secId,
      category: 'canvas',
      sort_order: parseInt(secId.replace('CV', '')) - 1 || 0,
      type: 'page'
    };
  };

  return (
    <div className="min-h-screen bg-transparent text-[var(--ink)] font-sans selection:bg-black selection:text-white pb-24 relative overflow-x-hidden">
      {/* Background Orbs agar selaras dengan Home & Fonts */}

      {/* 1. HEADER ORB (Atas Kanan) */}
      <div className="absolute top-[-100px] right-[-100px] w-[800px] h-[600px] pointer-events-none z-0 hidden md:block opacity-60">
        <div
          className="w-full h-full mix-blend-multiply blur-[80px]" 
          style={{ background: 'none' }}
        />
      </div>

      {/* 2. MIDDLE ORB (Tengah Kiri) */}
      <div className="absolute top-[40%] left-[-200px] w-[800px] h-[800px] pointer-events-none z-0 hidden md:block opacity-35">
        <div
          className="w-full h-full mix-blend-multiply blur-[100px]" 
          style={{ background: 'none' }}
        />
      </div>

      {/* 3. BOTTOM ORB (Bawah Kanan) */}
      <div className="absolute bottom-[10%] right-[-200px] w-[800px] h-[800px] pointer-events-none z-0 hidden md:block opacity-45">
        <div
          className="w-full h-full mix-blend-multiply blur-[100px]" 
          style={{ background: 'none' }}
        />
      </div>

      {/* 1. HERO HEADER */}
      <header className="relative z-10 py-14 md:py-20 border-b border-[var(--rule)] bg-[var(--surface)]/30 backdrop-blur-xs">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <span className="bg-black text-[var(--accent)] px-3 py-1 text-xs font-black uppercase tracking-widest">
              NEW RELEASE
            </span>
            <span className="text-xs uppercase tracking-widest text-[var(--ink)]/60 font-semibold">
              IN-BROWSER VECTOR TYPOGRAPHY ENGINE
            </span>
          </div>

          <h1 className="text-5xl sm:text-7xl lg:text-9xl font-normal uppercase tracking-tighter leading-[0.85] mb-8 font-sans">
            FONTCANVAS <br className="hidden sm:block" />
            <span className="italic font-serif">STUDIO LAB.</span>
          </h1>

          <p className="text-base md:text-xl font-normal max-w-3xl leading-relaxed text-[var(--ink)]/80 mb-10 normal-case">
            An in-browser vector laboratory designed to test, distort, stack, and sculpt Subqi Studio fonts with mathematical precision before buying or downloading.
          </p>

          <div className="flex flex-wrap items-center gap-4">
            <a
              href={CANVAS_APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="bg-black text-white hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)] transition-colors px-8 py-4 font-bold text-sm uppercase tracking-widest flex items-center gap-3 border border-[var(--rule)] group"
            >
              <span>Launch FontCanvas Editor</span>
              <ArrowUpRight size={18} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </a>
            <Link
              to="/fonts"
              className="canvas-explore-btn px-8 py-4 font-bold text-sm uppercase tracking-widest cursor-pointer"
            >
              Explore Fonts
            </Link>
          </div>
        </div>
      </header>

      {/* 2. INTERACTIVE DEMO / PREVIEW SHOWCASE */}
      <section className="relative z-10 py-12 border-b border-[var(--rule)] bg-[var(--surface)]/40 backdrop-blur-xs">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="border border-[var(--rule)] bg-[var(--canvas)] p-4 md:p-8 relative overflow-hidden backdrop-blur-xs">
            {/* Top Bar Simulator */}
            <div className="flex items-center justify-between border-b border-[var(--rule)] pb-4 mb-6">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-black inline-block"></span>
                <span className="w-3 h-3 rounded-full bg-black/40 inline-block"></span>
                <span className="w-3 h-3 rounded-full bg-black/20 inline-block"></span>
                <span className="text-xs uppercase font-bold tracking-widest ml-2 hidden sm:inline">
                  CANVAS_STUDIO_VIEWPORT
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="bg-[var(--surface-subtle)] text-[var(--ink)] px-2 py-0.5 text-[10px] font-black uppercase">
                  LINKED FAMILY SYNC
                </span>
                <span className="border border-[var(--rule)] px-2 py-0.5 text-[10px] font-bold uppercase bg-[#f8f7f2]/[0.95] dark:bg-[#121211]/[0.95] backdrop-blur-sm">
                  ZOOM: 100%
                </span>
              </div>
            </div>

            {/* Canvas Artwork Mockup */}
            <div className="min-h-[320px] md:min-h-[460px] bg-[#f8f7f2]/[0.95] dark:bg-[#121211]/[0.95] backdrop-blur-sm border border-[var(--rule)] flex flex-col items-center justify-center p-6 md:p-12 relative text-center group cursor-pointer">
              {/* Grid dots background */}
              <div 
                className="absolute inset-0 opacity-15 pointer-events-none"
                style={{
                  backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)',
                  backgroundSize: '20px 20px'
                }}
              />

              {/* Bézier cage mockup guides */}
              <div className="absolute inset-8 border border-dashed border-[var(--rule)] pointer-events-none flex items-center justify-center">
                <div className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-black border border-white"></div>
                <div className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-black border border-white"></div>
                <div className="absolute -bottom-1.5 -left-1.5 w-3 h-3 bg-black border border-white"></div>
                <div className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-black border border-white"></div>
                <div className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-3 h-3 bg-[var(--surface-subtle)] border border-white"></div>
                <div className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-3 h-3 bg-[var(--surface-subtle)] border border-white"></div>
              </div>

              {/* Typography Preview */}
              <div className="relative z-10">
                <div className="text-6xl sm:text-8xl md:text-9xl font-black uppercase tracking-tighter text-[var(--ink)] select-none font-sans drop-shadow-sm">
                  SUBQI
                </div>
                <div className="text-2xl sm:text-4xl md:text-5xl font-black uppercase tracking-widest text-[var(--accent)] -mt-2 md:-mt-4 select-none font-sans">
                  FONTCANVAS
                </div>
                <p className="text-xs uppercase tracking-widest text-[var(--ink)]/50 mt-4">
                  [ 4-POINT BEZIER ENVELOPE + CHROMATIC LAYER STACKING ]
                </p>
              </div>

              {/* Hover Launch Overlay */}
              <a
                href={CANVAS_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute inset-0 bg-black/80 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-20 p-4"
              >
                <span className="text-2xl md:text-3xl font-black uppercase tracking-tight mb-2">
                  Launch Live Editor
                </span>
                <span className="text-xs uppercase tracking-widest text-[var(--accent)] font-bold">
                  Open canvas.subqi.com in new tab ↗
                </span>
              </a>
            </div>

            {/* Bottom feature badges */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 pt-4 text-[10px] uppercase font-bold tracking-wider">
              <div className="flex items-center gap-1.5 border border-[var(--rule)] bg-[#f8f7f2]/[0.95] dark:bg-[#121211]/[0.95] backdrop-blur-sm p-2">
                <span className="text-[var(--accent)]">■</span> 4-Point Envelope Warping
              </div>
              <div className="flex items-center gap-1.5 border border-[var(--rule)] bg-[#f8f7f2]/[0.95] dark:bg-[#121211]/[0.95] backdrop-blur-sm p-2">
                <span className="text-[var(--accent)]">■</span> Linked Layered Families
              </div>
              <div className="flex items-center gap-1.5 border border-[var(--rule)] bg-[#f8f7f2]/[0.95] dark:bg-[#121211]/[0.95] backdrop-blur-sm p-2">
                <span className="text-[var(--accent)]">■</span> Text on Curved Path
              </div>
              <div className="flex items-center gap-1.5 border border-[var(--rule)] bg-[#f8f7f2]/[0.95] dark:bg-[#121211]/[0.95] backdrop-blur-sm p-2">
                <span className="text-[var(--accent)]">■</span> Clean SVG Outline Export
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. CAPABILITIES GRID (BRUTALIST CARDS) */}
      <section className="relative z-10 py-16 md:py-24 border-b border-[var(--rule)] bg-[var(--surface)]/20 backdrop-blur-xs">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="mb-12">
            <span className="text-xs uppercase tracking-widest text-[var(--accent)] font-bold">
              LAB CAPABILITIES
            </span>
            <h2 className="text-3xl md:text-6xl font-normal uppercase tracking-tight mt-2 font-sans">
              BEYOND STANDARD TYPE TESTING
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Card 1 */}
            {(() => {
              const p1 = getItem('CV01', 'Bezier Envelope Warping', 'Warp and deform live fonts into custom shapes, arches, waves, banners, and asymmetric envelopes with real-time 4-point Bézier cages and interactive tangent handles.');
              return (
                <InContextCardWrapper item={p1} category="canvas" pagePath="/canvas" onRefresh={fetchCanvasContent}>
                  <div className="border border-[var(--rule)] bg-[#f8f7f2]/[0.95] dark:bg-[#121211]/[0.95] backdrop-blur-sm p-8 flex flex-col justify-between hover:border-[var(--accent)] transition-colors h-full">
                    <div>
                      <div className="flex items-center justify-between mb-6">
                        <span className="text-2xl font-black">01</span>
                        <Sliders size={24} className="text-[var(--accent)]" />
                      </div>
                      <h3 className="text-xl font-bold uppercase tracking-tight mb-3">
                        {p1.title}
                      </h3>
                      <div className="text-xs leading-relaxed text-[var(--ink)]/70 normal-case" dangerouslySetInnerHTML={{ __html: p1.content }} />
                    </div>
                    <div className="pt-6 mt-6 border-t border-[var(--rule)] text-[10px] uppercase font-bold tracking-widest text-[var(--ink)]/50">
                      15+ CURVE & WARP PRESETS
                    </div>
                  </div>
                </InContextCardWrapper>
              );
            })()}

            {/* Card 2 */}
            {(() => {
              const p2 = getItem('CV02', 'Linked Layered System', 'Work with chromatic and layered font families seamlessly. Linked layers synchronize font metrics, alternate glyph replacements, and transformations without vertical shifts or misalignment.');
              return (
                <InContextCardWrapper item={p2} category="canvas" pagePath="/canvas" onRefresh={fetchCanvasContent}>
                  <div className="border border-[var(--rule)] bg-[#f8f7f2]/[0.95] dark:bg-[#121211]/[0.95] backdrop-blur-sm p-8 flex flex-col justify-between hover:border-[var(--accent)] transition-colors h-full">
                    <div>
                      <div className="flex items-center justify-between mb-6">
                        <span className="text-2xl font-black">02</span>
                        <Layers size={24} className="text-[var(--accent)]" />
                      </div>
                      <h3 className="text-xl font-bold uppercase tracking-tight mb-3">
                        {p2.title}
                      </h3>
                      <div className="text-xs leading-relaxed text-[var(--ink)]/70 normal-case" dangerouslySetInnerHTML={{ __html: p2.content }} />
                    </div>
                    <div className="pt-6 mt-6 border-t border-[var(--rule)] text-[10px] uppercase font-bold tracking-widest text-[var(--ink)]/50">
                      SYNCHRONIZED METRICS & ALTS
                    </div>
                  </div>
                </InContextCardWrapper>
              );
            })()}

            {/* Card 3 */}
            {(() => {
              const p3 = getItem('CV03', 'Text On Path & Vector Pen', 'Attach typography to arbitrary Bézier paths or shapes. Drag text interactively along curved perimeters with smooth baseline alignment, or draw custom vector paths directly on the artboard.');
              return (
                <InContextCardWrapper item={p3} category="canvas" pagePath="/canvas" onRefresh={fetchCanvasContent}>
                  <div className="border border-[var(--rule)] bg-[#f8f7f2]/[0.95] dark:bg-[#121211]/[0.95] backdrop-blur-sm p-8 flex flex-col justify-between hover:border-[var(--accent)] transition-colors h-full">
                    <div>
                      <div className="flex items-center justify-between mb-6">
                        <span className="text-2xl font-black">03</span>
                        <PenTool size={24} className="text-[var(--accent)]" />
                      </div>
                      <h3 className="text-xl font-bold uppercase tracking-tight mb-3">
                        {p3.title}
                      </h3>
                      <div className="text-xs leading-relaxed text-[var(--ink)]/70 normal-case" dangerouslySetInnerHTML={{ __html: p3.content }} />
                    </div>
                    <div className="pt-6 mt-6 border-t border-[var(--rule)] text-[10px] uppercase font-bold tracking-widest text-[var(--ink)]/50">
                      COREL-STYLE PERIMETER SLIDING
                    </div>
                  </div>
                </InContextCardWrapper>
              );
            })()}

            {/* Card 4 */}
            {(() => {
              const p4 = getItem('CV04', 'Alternate Glyph Access', 'Click any character on canvas to reveal and apply contextual alternates, swashes, stylistic sets, and discretionary ligatures without digging through complex OpenType menus.');
              return (
                <InContextCardWrapper item={p4} category="canvas" pagePath="/canvas" onRefresh={fetchCanvasContent}>
                  <div className="border border-[var(--rule)] bg-[#f8f7f2]/[0.95] dark:bg-[#121211]/[0.95] backdrop-blur-sm p-8 flex flex-col justify-between hover:border-[var(--accent)] transition-colors h-full">
                    <div>
                      <div className="flex items-center justify-between mb-6">
                        <span className="text-2xl font-black">04</span>
                        <Layers size={20} strokeWidth={1.5} className="text-[var(--accent)]" />
                      </div>
                      <h3 className="text-xl font-bold uppercase tracking-tight mb-3">
                        {p4.title}
                      </h3>
                      <div className="text-xs leading-relaxed text-[var(--ink)]/70 normal-case" dangerouslySetInnerHTML={{ __html: p4.content }} />
                    </div>
                    <div className="pt-6 mt-6 border-t border-[var(--rule)] text-[10px] uppercase font-bold tracking-widest text-[var(--ink)]/50">
                      ONE-CLICK GLYPH SWAP
                    </div>
                  </div>
                </InContextCardWrapper>
              );
            })()}

            {/* Card 5 */}
            {(() => {
              const p5 = getItem('CV05', 'Touch & iPad Gestures', '<p class="mb-2">Full multi-touch interaction support for iPad and tablet browsers. Smooth 2-finger pinch zoom, fluid single-finger canvas panning, and tap-and-hold marquee multi-selection.</p><p class="text-[11px] leading-relaxed text-[var(--ink)]/90 font-medium normal-case bg-black/5 p-2 border-l border-[var(--rule)]">Desktop Recommended: While touch devices are supported, using a desktop computer with a larger screen and mouse/trackpad precision is strongly recommended for the most optimal design workflow.</p>');
              return (
                <InContextCardWrapper item={p5} category="canvas" pagePath="/canvas" onRefresh={fetchCanvasContent}>
                  <div className="border border-[var(--rule)] bg-[#f8f7f2]/[0.95] dark:bg-[#121211]/[0.95] backdrop-blur-sm p-8 flex flex-col justify-between hover:border-[var(--accent)] transition-colors h-full">
                    <div>
                      <div className="flex items-center justify-between mb-6">
                        <span className="text-2xl font-black">05</span>
                        <Smartphone size={24} className="text-[var(--accent)]" />
                      </div>
                      <h3 className="text-xl font-bold uppercase tracking-tight mb-3">
                        {p5.title}
                      </h3>
                      <div className="text-xs leading-relaxed text-[var(--ink)]/70 normal-case" dangerouslySetInnerHTML={{ __html: p5.content }} />
                    </div>
                    <div className="pt-6 mt-6 border-t border-[var(--rule)] text-[10px] uppercase font-bold tracking-widest text-[var(--ink)]/50">
                      DESKTOP OPTIMAL • TOUCH READY
                    </div>
                  </div>
                </InContextCardWrapper>
              );
            })()}

            {/* Card 6 */}
            {(() => {
              const p6 = getItem('CV06', 'Vector SVG & PNG Export', 'Export your typographic layouts, outlines, and warped wordmarks as production-ready clean SVGs or high-resolution PNGs ready for Illustrator, Figma, or print production.');
              return (
                <InContextCardWrapper item={p6} category="canvas" pagePath="/canvas" onRefresh={fetchCanvasContent}>
                  <div className="border border-[var(--rule)] bg-[#f8f7f2]/[0.95] dark:bg-[#121211]/[0.95] backdrop-blur-sm p-8 flex flex-col justify-between hover:border-[var(--accent)] transition-colors h-full">
                    <div>
                      <div className="flex items-center justify-between mb-6">
                        <span className="text-2xl font-black">06</span>
                        <Download size={24} className="text-[var(--accent)]" />
                      </div>
                      <h3 className="text-xl font-bold uppercase tracking-tight mb-3">
                        {p6.title}
                      </h3>
                      <div className="text-xs leading-relaxed text-[var(--ink)]/70 normal-case" dangerouslySetInnerHTML={{ __html: p6.content }} />
                    </div>
                    <div className="pt-6 mt-6 border-t border-[var(--rule)] text-[10px] uppercase font-bold tracking-widest text-[var(--ink)]/50">
                      PRODUCTION-GRADE OUTLINES
                    </div>
                  </div>
                </InContextCardWrapper>
              );
            })()}
          </div>
        </div>
      </section>

      {/* 4. LICENSING & COMMERCIAL POLICY */}
      <section className="relative z-10 py-16 md:py-20 border-b border-[var(--rule)] bg-[var(--surface)]/40 backdrop-blur-xs">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
          {/* Card 7 (Policy) */}
          {(() => {
            const p7 = getItem('CV07', 'Free In-Browser Access & Crucial Pro Workflows', '<p class="mb-3">FontCanvas Studio is free for anyone to use and experiment without restriction. Designers and typographers can freely draft custom lettering layouts, explore stylistic alternates, test warping envelopes, and preview typography directly in their browser.</p><p>To unlock crucial production capabilities—including clean unwatermarked vector SVG & high-res PNG exports, chromatic layer stacking, and full access to all accompanying ornament fonts and SVG assets—simply purchase at least one paid font from our collection. Please note that FontCanvas specifically unlocks and loads your purchased fonts.</p>');
            return (
              <InContextCardWrapper item={p7} category="canvas" pagePath="/canvas" onRefresh={fetchCanvasContent}>
                <div className="border border-[var(--rule)] bg-[var(--surface)]/90 backdrop-blur-xs p-8 md:p-12 relative mb-6">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
                    <div className="max-w-2xl">
                      <div className="flex items-center gap-2 mb-4">
                        <ShieldCheck size={20} className="text-[var(--accent)]" />
                        <span className="text-xs uppercase font-bold tracking-widest text-[var(--accent)]">
                          LAB POLICY & LICENSING
                        </span>
                      </div>
                      <h2 className="text-2xl sm:text-4xl font-normal uppercase tracking-tight mb-4 font-sans">
                        {p7.title}
                      </h2>
                      <div className="text-xs sm:text-sm leading-relaxed text-[var(--ink)]/80 normal-case space-y-3" dangerouslySetInnerHTML={{ __html: p7.content }} />
                    </div>

                    <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
                      <a
                        href={CANVAS_APP_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="canvas-editor-btn px-7 py-4 text-xs font-bold uppercase tracking-widest text-center flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <span>Launch FontCanvas Editor</span>
                        <ArrowUpRight size={16} />
                      </a>
                      <Link
                        to="/fonts"
                        className="canvas-buynow-btn px-7 py-4 text-xs font-bold uppercase tracking-widest text-center cursor-pointer"
                      >
                        Buy Now
                      </Link>
                    </div>
                  </div>
                </div>
              </InContextCardWrapper>
            );
          })()}

          {/* Supplementary Notices: Direct Store Exclusive Facility & Continuous Development */}
          <div className="space-y-4">
            {/* Card 8: Direct Store Exclusive Facility */}
            {(() => {
              const p8 = getItem('CV08', 'Direct Store Exclusive Facility', '<p><strong>Please note:</strong> FontCanvas VIP access, full font family unlocking, and creator perks are exclusively reserved for orders placed directly on <strong>subqi.com</strong>. We sincerely apologize, but purchases made through third-party marketplaces (such as Creative Market, Envato, MyFonts, etc.) are not eligible for this facility, as it is an exclusive benefit created solely for our direct website patrons.</p>');
              return (
                <InContextCardWrapper item={p8} category="canvas" pagePath="/canvas" onRefresh={fetchCanvasContent}>
                  <div className="p-5 border border-[var(--rule)] bg-[var(--surface)]/70 text-xs leading-relaxed text-[var(--ink)]/80 normal-case">
                    <div className="font-bold uppercase tracking-wider text-[var(--accent)] text-[11px] mb-1.5 flex items-center gap-1.5">
                      <span>{p8.title}</span>
                    </div>
                    <div dangerouslySetInnerHTML={{ __html: p8.content }} />
                  </div>
                </InContextCardWrapper>
              );
            })()}

            {/* Card 9: Continuous Development & In-Browser Simplicity */}
            {(() => {
              const p9 = getItem('CV09', 'Continuous Development & In-Browser Simplicity', '<p><strong>* Continuous Development & In-Browser Simplicity:</strong> We actively maintain and update FontCanvas regularly to resolve critical bugs and introduce refined tools. FontCanvas is intentionally engineered to stay clean, fast, and focused on essential typographic design workflows—allowing our buyers to compose, customize, and export production-ready vector artwork directly in-browser without requiring complex 3rd-party graphic software.</p>');
              return (
                <InContextCardWrapper item={p9} category="canvas" pagePath="/canvas" onRefresh={fetchCanvasContent}>
                  <div className="p-4 border-l-2 border-[var(--accent)] bg-[var(--surface)]/40 text-[11px] leading-relaxed text-[var(--ink)]/60 italic normal-case">
                    <div dangerouslySetInnerHTML={{ __html: p9.content }} />
                  </div>
                </InContextCardWrapper>
              );
            })()}
          </div>

          <InContextAddSectionButton category="canvas" pagePath="/canvas" onRefresh={fetchCanvasContent} />
        </div>
      </section>

      {/* 5. BOTTOM CTA BANNER */}
      <section className="relative z-10 pt-16 md:pt-24">
        <div className="w-full max-w-[1680px] mx-auto px-5 sm:px-8 lg:px-12">
          <div className="border border-[var(--rule)] bg-black text-white p-10 md:p-20 text-center relative overflow-hidden">
            <div className="relative z-10 max-w-3xl mx-auto">
              <div className="bg-[#0044ff] text-white border border-[#0044ff] p-10 sm:p-16 text-center">
              <span className="font-mono-tech text-xs uppercase tracking-widest text-white/80 font-medium block mb-4">
                READY TO SCULPT TYPE?
              </span>
              <h2 className="text-4xl sm:text-6xl md:text-7xl font-medium tracking-[-0.035em] leading-[1.02] mb-8 font-sans text-white">
                Start creating in{' '}
                <span className="font-serif-display italic font-normal text-white/95">FontCanvas</span> now.
              </h2>
              <a
                href={CANVAS_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-3 bg-white text-[#0044ff] hover:bg-white/90 transition-colors px-10 py-4 font-mono-tech font-semibold text-xs uppercase tracking-widest"
              >
                <span>Launch FontCanvas Studio</span>
                <ArrowUpRight size={18} />
              </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default CanvasLanding;
