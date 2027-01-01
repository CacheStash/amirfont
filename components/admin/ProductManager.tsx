import { responseMessage } from '../../lib/adminResponses';
import React, { useState, useEffect } from 'react';
import { 
  Plus, Edit2, Trash2, Copy, Download, DollarSign, 
  CheckSquare, Square, X, Check, RefreshCw, Star, ArrowLeft 
} from 'lucide-react';
import FontUploadForm from './FontUploadForm';
import { supabase } from '../../lib/supabase';

const ProductManager = () => {
  const [showForm, setShowForm] = useState(false);
  const [editingFont, setEditingFont] = useState<any>(null);
  const [fonts, setFonts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  
  // LOGIK SEARCH, FILTER (LAYERED / VARIABLE) & PAGINATION
  const [searchTerm, setSearchTerm] = useState('');
  const [filterLayered, setFilterLayered] = useState(false);
  const [filterVariable, setFilterVariable] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  // BATCH SELECTION & PRICE ADJUSTMENT STATE
  const [selectedFontIds, setSelectedFontIds] = useState<string[]>([]);
  const [showBatchPriceModal, setShowBatchPriceModal] = useState(false);
  const [batchScope, setBatchScope] = useState<'all' | 'selected'>('all');
  const [adjustmentSign, setAdjustmentSign] = useState<'+' | '-'>('+');
  const [adjustmentAmount, setAdjustmentAmount] = useState<string>('3.00');
  const [isUpdatingPrices, setIsUpdatingPrices] = useState(false);

  // Filter data berdasarkan input search + checkbox Layered / Variable
  const VAR_FILE_RE = /(\bvar\b|\bvariable\b|\bvf\b|-var\b|_var\b)/i;
  const filteredFonts = fonts.filter(f => {
    const matchesSearch = f.name.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;
    if (!filterLayered && !filterVariable) return true;
    const isLayeredFont = Boolean(f.metadata?.is_layered);
    const isVariableFont =
      Boolean(f.metadata?.is_variable) ||
      (Array.isArray(f.tags) && f.tags.some((t: string) => /variable/i.test(String(t)))) ||
      (Array.isArray(f.font_files) && f.font_files.some((ff: string) => VAR_FILE_RE.test(String(ff))));
    return (filterLayered && isLayeredFont) || (filterVariable && isVariableFont);
  });

  // Potong data untuk pagination
  const totalPages = Math.ceil(filteredFonts.length / itemsPerPage);
  const paginatedFonts = filteredFonts.slice(
    (currentPage - 1) * itemsPerPage, 
    currentPage * itemsPerPage
  );

  const isAllCurrentPageSelected = paginatedFonts.length > 0 && paginatedFonts.every(f => selectedFontIds.includes(f.id));

  useEffect(() => { fetchFonts(); }, []);

  // Scroll Lock saat Modal Aktif
  useEffect(() => {
    document.body.style.overflow = showBatchPriceModal ? 'hidden' : 'unset';
    return () => { document.body.style.overflow = 'unset'; };
  }, [showBatchPriceModal]);

  const fetchFonts = async () => {
    setLoading(true);
    const { data } = await supabase.from('fonts').select('*').order('display_order', { ascending: true });
    if (data) setFonts(data);
    setLoading(false);
  };

  const handleDragStart = (idx: number) => setDraggedIdx(idx);
  const handleDragOver = (e: React.DragEvent) => e.preventDefault();

  const handleDrop = async (idx: number) => {
    if (draggedIdx === null || draggedIdx === idx) return;
    const newFonts = [...fonts];
    const draggedItem = newFonts[draggedIdx];
    newFonts.splice(draggedIdx, 1);
    newFonts.splice(idx, 0, draggedItem);
    
    const updatedFonts = newFonts.map((f, i) => ({ ...f, display_order: i }));
    setFonts(updatedFonts);
    setDraggedIdx(null);

    const updates = updatedFonts.map(f => 
      supabase.from('fonts').update({ display_order: f.display_order }).eq('id', f.id)
    );
    await Promise.all(updates);
  };

  const handleEdit = (font: any) => {
    setEditingFont(font);
    setShowForm(true);
    window.scrollTo({ top: 0 });
  };

  const handleToggleHandpicked = async (font: any) => {
    const nextVal = !Boolean(font.metadata?.is_handpicked);
    const nextMeta = { ...(font.metadata || {}), is_handpicked: nextVal };
    setFonts((prev) => prev.map((x) => (x.id === font.id ? { ...x, metadata: nextMeta } : x)));
    await supabase.from('fonts').update({ metadata: nextMeta }).eq('id', font.id);
  };

  const handleUpdateBadge = async (font: any, badgeValue: string) => {
    const nextMeta = { ...(font.metadata || {}), badge: badgeValue === 'NONE' ? null : badgeValue };
    setFonts((prev) => prev.map((x) => (x.id === font.id ? { ...x, metadata: nextMeta } : x)));
    await supabase.from('fonts').update({ metadata: nextMeta }).eq('id', font.id);
  };

  const handleToggleDraft = async (font: any) => {
    const nextDraft = !Boolean(font.metadata?.is_draft);
    const nextMeta = { ...(font.metadata || {}), is_draft: nextDraft };
    setFonts((prev) => prev.map((x) => (x.id === font.id ? { ...x, metadata: nextMeta } : x)));
    await supabase.from('fonts').update({ metadata: nextMeta }).eq('id', font.id);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus font ini selamanya?")) return;
    try {
      const targetFont = fonts.find(f => f.id === id);

      if (targetFont) {
        const filesToDelete: string[] = [
          ...(Array.isArray(targetFont.font_files) ? targetFont.font_files : []),
          ...(Array.isArray(targetFont.preview_images) ? targetFont.preview_images : []),
          ...(targetFont.trial_file_url ? [targetFont.trial_file_url] : [])
        ].filter(f => f && !/^[a-zA-Z0-9_-]{25,}$/.test(f)); // Hanya file R2

        if (filesToDelete.length > 0) {
          const { data: { session } } = await supabase.auth.getSession();
          if (!session) {
            throw new Error("Sesi admin habis, silakan login ulang sebelum menghapus font.");
          }
          const r2Res = await fetch('/api/admin/delete-batch', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${session.access_token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ fileNames: filesToDelete })
          });
          if (!r2Res.ok) {
            const errBody = await r2Res.json().catch(() => ({} as any));
            throw new Error(responseMessage(errBody, `Gagal menghapus file dari R2 (HTTP ${r2Res.status}).`));
          }
        }
      }

      const { data: deletedRows, error } = await supabase
        .from('fonts')
        .delete()
        .eq('id', id)
        .select('id');
      if (error) throw error;
      if (!deletedRows || deletedRows.length === 0) {
        throw new Error("Font tidak terhapus dari Supabase (0 baris terpengaruh — cek sesi atau izin admin).");
      }

      setFonts(prev => prev.filter(f => f.id !== id));
      setSelectedFontIds(prev => prev.filter(x => x !== id));
      alert("Font berhasil dihapus dari Supabase beserta aset R2-nya.");
    } catch (err: any) { alert("Error: " + err.message); }
  };

  const handleDuplicate = async (font: any) => {
    if (!confirm(`Duplicate "${font.name}"?`)) return;
    try {
      const { id, created_at, ...duplicateData } = font;
      const { error } = await supabase
        .from('fonts')
        .insert([{ ...duplicateData, name: `${font.name} COPY`, created_at: new Date().toISOString() }]);
      if (error) throw error;
      fetchFonts();
      alert("Berhasil diduplikasi.");
    } catch (err: any) { alert("Error: " + err.message); }
  };

  const handleDownloadZip = async (font: any) => {
    try {
      setDownloadingId(font.id);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        alert("Session expired, please re-login.");
        return;
      }

      const res = await fetch(`/api/admin/download-font-zip?id=${encodeURIComponent(font.id)}`, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(responseMessage(errJson, `Download failed (${res.status})`));
      }

      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;

      const disposition = res.headers.get('Content-Disposition');
      let filename = `SQ_${font.name.replace(/\s+/g, '_')}.zip`;
      if (disposition && disposition.includes('filename=')) {
        const match = disposition.match(/filename="?([^";]+)"?/);
        if (match && match[1]) filename = match[1];
      }
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err: any) {
      alert("Download error: " + err.message);
    } finally {
      setDownloadingId(null);
    }
  };

  // --- SELECTION HELPERS ---
  const handleToggleSelectFont = (id: string) => {
    setSelectedFontIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSelectAllCurrentPage = () => {
    const pageIds = paginatedFonts.map(f => f.id);
    const allSelected = pageIds.every(id => selectedFontIds.includes(id));
    if (allSelected) {
      setSelectedFontIds(prev => prev.filter(id => !pageIds.includes(id)));
    } else {
      setSelectedFontIds(prev => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleSelectAllArchive = () => {
    if (selectedFontIds.length === fonts.length) {
      setSelectedFontIds([]);
    } else {
      setSelectedFontIds(fonts.map(f => f.id));
    }
  };

  // --- BATCH PRICE ADJUSTMENT LOGIC ---
  const deltaNum = parseFloat(adjustmentAmount) || 0;
  const signedDelta = adjustmentSign === '+' ? deltaNum : -deltaNum;

  const targetFontsForPriceUpdate = batchScope === 'selected' 
    ? fonts.filter(f => selectedFontIds.includes(f.id))
    : fonts;

  const handleExecuteBatchPriceAdjustment = async () => {
    if (targetFontsForPriceUpdate.length === 0) {
      alert("No fonts selected for price adjustment.");
      return;
    }

    if (deltaNum < 0) {
      alert("Please provide an adjustment amount of 0 or greater.");
      return;
    }

    const actionText = adjustmentSign === '+' ? `add +$${deltaNum.toFixed(2)}` : `subtract -$${deltaNum.toFixed(2)}`;
    const confirmMsg = deltaNum === 0
      ? `Are you sure you want to recalculate the commercial license matrix for ${targetFontsForPriceUpdate.length} font(s) while keeping their current base prices unchanged?`
      : `Are you sure you want to ${actionText} to the base valuation of ${targetFontsForPriceUpdate.length} font(s)?\n\nCommercial license matrix will be automatically scaled proportionally.`;
    if (!confirm(confirmMsg)) return;

    setIsUpdatingPrices(true);
    try {
      const updates = targetFontsForPriceUpdate.map(font => {
        const oldPrice = Number(font.price || 0);
        const newBase = Math.max(1, Number((oldPrice + signedDelta).toFixed(2)));
        
        // Recalculate proportional license matrix
        const calc = (m: number) => m > 0 ? (m === 1 ? newBase : Math.floor(newBase * m)) : 0;
        const updatedLicensePrices = {
          desktop: { solo: calc(1), team: calc(3), studio: calc(7), enterprise: calc(12) },
          social_web: { small_50k: calc(1), medium_500k: calc(3), large_5m: calc(7), enterprise_unlimited: calc(12) },
          logo_branding: { personal: calc(2.5), solo: calc(5), team: calc(10), studio: calc(18), enterprise: calc(30) },
          app: { solo: calc(5), team: calc(10), studio: calc(22), enterprise: calc(42) },
          server: { solo: calc(5), team: 0, studio: calc(20), enterprise: calc(38) },
          broadcast: { solo: calc(5), team: 0, studio: calc(20), enterprise: calc(38) },
          corporate_full_suite: newBase > 0 ? Math.round((newBase * 114.3) / 50) * 50 : 0
        };

        return supabase
          .from('fonts')
          .update({
            price: newBase,
            price_web: newBase,
            price_app: calc(5),
            license_prices: updatedLicensePrices
          })
          .eq('id', font.id);
      });

      await Promise.all(updates);
      await fetchFonts();
      setShowBatchPriceModal(false);
      alert(`Success! Updated prices for ${targetFontsForPriceUpdate.length} font(s).`);
    } catch (err: any) {
      alert("Batch price adjustment error: " + err.message);
    } finally {
      setIsUpdatingPrices(false);
    }
  };

  if (showForm) {
    return (
      <div className="space-y-8 font-sans">
        {/* INLINE FORM HEADER (REPLACES INVENTORY HEADER) */}
        <div className="flex items-end gap-5 border-b border-[var(--rule)] pb-6">
          <button
            type="button"
            onClick={() => setShowForm(false)}
            aria-label="Back to inventory"
            title="Back to Inventory"
            className="bg-[var(--surface)] text-[var(--ink)] border border-[var(--rule)] w-11 h-11 shrink-0 flex items-center justify-center hover:bg-[var(--accent)] hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h2 className="text-4xl font-normal uppercase tracking-tight">
              {editingFont ? 'Edit Font' : 'Add New Font'}
            </h2>
            <span className="text-xs font-bold text-[var(--ink-muted)] uppercase tracking-wider">
              {editingFont ? editingFont.name : 'Upload new typeface'}
            </span>
          </div>
        </div>

        {/* INLINE FORM BODY (PAGE-SCROLLABLE) */}
        <div className="bg-[var(--surface)] border border-[var(--rule)] p-6 md:p-8 w-full max-w-4xl">
          <FontUploadForm
            key={editingFont?.id ?? 'new'}
            initialData={editingFont}
            onSuccess={(savedFont?: any) => {
              if (savedFont) setEditingFont(savedFont);
              setShowForm(true);
              fetchFonts();
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 font-sans">
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 border-b border-[var(--rule)] pb-6">
        <div>
          <h2 className="text-4xl font-normal uppercase tracking-tight">Inventory</h2>
          <div className="flex items-center gap-3 mt-1">
            <span className="text-xs font-bold text-[var(--ink-muted)] uppercase tracking-wider">
              {fonts.length} Typefaces
            </span>
            {selectedFontIds.length > 0 && (
              <span className="text-xs font-bold bg-[var(--ink)] text-[var(--canvas)] px-2 py-0.5 uppercase tracking-wider">
                {selectedFontIds.length} Selected
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* SEARCH BAR */}
          <input 
            type="text"
            placeholder="Search fonts..."
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            className="bg-[var(--surface)] border border-[var(--rule)] px-4 py-2.5 text-xs font-bold uppercase outline-none focus:bg-[var(--surface-subtle)] w-40 sm:w-56"
          />

          {/* FILTER CHECKBOXES: LAYERED & VARIABLE */}
          <div className="flex items-center gap-3 px-3 py-2 border border-[var(--rule)] bg-[var(--surface)]">
            <label className="flex items-center gap-1.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider text-[var(--ink)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={filterLayered}
                onChange={(e) => { setFilterLayered(e.target.checked); setCurrentPage(1); }}
                className="accent-[var(--accent)] w-3.5 h-3.5 cursor-pointer"
              />
              Layered
            </label>
            <label className="flex items-center gap-1.5 text-[10px] font-mono-tech font-bold uppercase tracking-wider text-[var(--ink)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={filterVariable}
                onChange={(e) => { setFilterVariable(e.target.checked); setCurrentPage(1); }}
                className="accent-[var(--accent)] w-3.5 h-3.5 cursor-pointer"
              />
              Variable
            </label>
          </div>

          {/* BATCH PRICE ADJUST TRIGGER BUTTON */}
          <button
            type="button"
            onClick={() => {
              if (selectedFontIds.length > 0) {
                setBatchScope('selected');
              } else {
                setBatchScope('all');
              }
              setShowBatchPriceModal(true);
            }}
            className="bg-[var(--surface-subtle)] text-[var(--ink)] border border-[var(--rule)] hover:border-[var(--accent)] hover:text-[var(--accent)] px-4 py-2.5 font-bold uppercase text-xs flex items-center gap-2 transition-colors cursor-pointer"
            title="Batch adjust base prices across all or selected fonts"
          >
            <DollarSign size={14} />
            <span>Batch Price Adjust</span>
            {selectedFontIds.length > 0 && (
              <span className="bg-[var(--ink)] text-[var(--canvas)] px-1.5 py-0.2 text-[9px] rounded-full font-mono">
                {selectedFontIds.length}
              </span>
            )}
          </button>

          {/* ADD NEW FONT BUTTON */}
          <button 
            onClick={() => { setEditingFont(null); setShowForm(true); window.scrollTo({ top: 0 }); }}
            className="bg-[var(--ink)] text-[var(--canvas)] px-5 py-2.5 font-bold uppercase text-xs flex items-center gap-2 hover:bg-[var(--accent)] transition-all cursor-pointer"
          >
            <Plus size={16} /> Add New Font
          </button>
        </div>
      </div>

      {/* QUICK SELECTION CONTROLS BAR */}
      <div className="flex items-center justify-between text-xs py-2 px-1 border-b border-[var(--rule)]">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleSelectAllCurrentPage}
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider hover:underline cursor-pointer"
          >
            {isAllCurrentPageSelected ? <CheckSquare size={14} /> : <Square size={14} />}
            <span>Select Page ({paginatedFonts.length})</span>
          </button>

          <button
            type="button"
            onClick={handleSelectAllArchive}
            className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)] hover:text-[var(--ink)] underline cursor-pointer"
          >
            {selectedFontIds.length === fonts.length ? 'Deselect All' : `Select All Archive (${fonts.length})`}
          </button>
        </div>

        {selectedFontIds.length > 0 && (
          <button
            type="button"
            onClick={() => setSelectedFontIds([])}
            className="text-xs uppercase font-bold text-red-600 hover:underline cursor-pointer"
          >
            Clear Selection
          </button>
        )}
      </div>

      {/* TABLE SECTION */}
      <div className="border border-[var(--rule)] bg-[var(--surface)] overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--rule)] bg-[var(--surface-subtle)] text-xs uppercase font-bold tracking-widest text-[var(--ink-muted)]">
              <th className="p-3 w-10 text-center">
                <input 
                  type="checkbox" 
                  checked={isAllCurrentPageSelected} 
                  onChange={handleSelectAllCurrentPage} 
                  className="cursor-pointer accent-black" 
                />
              </th>
              <th className="p-3">Typeface Name</th>
              <th className="p-3 text-right w-32">Base Price</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="p-16 text-center italic text-[var(--ink-muted)] font-serif">Consulting Archive Ledger...</td>
              </tr>
            ) : paginatedFonts.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-16 text-center italic text-[var(--ink-muted)] font-serif">No typefaces found matching the query.</td>
              </tr>
            ) : (
              paginatedFonts.map((f, i) => {
                const globalIdx = (currentPage - 1) * itemsPerPage + i;
                const isSelected = selectedFontIds.includes(f.id);

                return (
                  <tr 
                    key={f.id} 
                    draggable
                    onDragStart={() => handleDragStart(globalIdx)}
                    onDragOver={handleDragOver}
                    onDrop={() => handleDrop(globalIdx)}
                    className={`border-b border-[var(--rule)] hover:bg-[var(--accent-tint)] transition-colors cursor-move ${ draggedIdx === globalIdx ? 'opacity-20' : '' } ${isSelected ? 'bg-[var(--accent-tint)]' : ''}`}
                  >
                    <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <input 
                        type="checkbox" 
                        checked={isSelected} 
                        onChange={() => handleToggleSelectFont(f.id)} 
                        className="cursor-pointer accent-black" 
                      />
                    </td>
                    <td className="p-3 font-bold uppercase font-sans text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleHandpicked(f);
                          }}
                          title={f.metadata?.is_handpicked ? 'Remove from Handpicked Fonts' : 'Feature in Handpicked Fonts'}
                          className={`p-1 border transition-colors cursor-pointer ${
                            f.metadata?.is_handpicked
                              ? 'border-amber-500 bg-amber-500/10 text-amber-600'
                              : 'border-[var(--rule)] text-gray-300 hover:text-amber-500'
                          }`}
                        >
                          <Star size={12} fill={f.metadata?.is_handpicked ? 'currentColor' : 'none'} />
                        </button>
                        <span>{f.name}</span>
                        {f.metadata?.is_draft && (
                          <span className="px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase bg-amber-500/15 text-amber-500 border border-amber-500/40">
                            DRAFT
                          </span>
                        )}
                        <select
                          aria-label={`Status badge for ${f.name}`}
                          value={f.metadata?.badge || 'NONE'}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => handleUpdateBadge(f, e.target.value)}
                          className="ml-1 px-1.5 py-0.5 text-[10px] font-mono font-bold uppercase border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] cursor-pointer"
                        >
                          <option value="NONE">No Tag</option>
                          <option value="NEW">NEW</option>
                          <option value="UPDATED">UPDATED</option>
                          <option value="HOT">HOT</option>
                          <option value="LAYERED">LAYERED</option>
                          <option value="VARIABLE">VARIABLE</option>
                        </select>
                      </div>
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-sm">
                      ${Number(f.price || 0).toFixed(2)}
                    </td>
                    <td className="p-3 text-right space-x-3 whitespace-nowrap">
                      <a
                        href={`/font/${String(f.name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[var(--ink-secondary)] font-bold uppercase text-xs hover:underline inline-flex items-center gap-1"
                        title="Open font page (Admin preview works even for drafts)"
                      >
                        View ↗
                      </a>
                      <button
                        type="button"
                        onClick={() => handleToggleDraft(f)}
                        className={`font-bold uppercase text-xs hover:underline inline-flex items-center gap-1 cursor-pointer ${f.metadata?.is_draft ? 'text-emerald-500' : 'text-amber-500'}`}
                        title={f.metadata?.is_draft ? 'Publish this font live to public catalog' : 'Move this font to draft (hide from public)'}
                      >
                        {f.metadata?.is_draft ? 'Publish' : 'Draft'}
                      </button>
                      <button 
                        type="button" 
                        disabled={downloadingId === f.id} 
                        onClick={() => handleDownloadZip(f)} 
                        className="text-[var(--ink)] font-bold uppercase text-xs hover:underline inline-flex items-center gap-1 disabled:opacity-30 cursor-pointer"
                        title="Download font files as .zip"
                      >
                        <Download size={12} className={downloadingId === f.id ? 'animate-bounce' : ''} /> 
                        {downloadingId === f.id ? 'Zipping...' : 'Zip'}
                      </button>
                      <button onClick={() => handleEdit(f)} className="text-[var(--accent)] font-bold uppercase text-xs hover:underline inline-flex items-center gap-1 cursor-pointer"><Edit2 size={12} /> Edit</button>
                      <button onClick={() => handleDuplicate(f)} className="text-green-600 font-bold uppercase text-xs hover:underline inline-flex items-center gap-1 cursor-pointer"><Copy size={12} /> Duplicate</button>
                      <button onClick={() => handleDelete(f.id)} className="text-red-500 font-bold uppercase text-xs hover:underline inline-flex items-center gap-1 cursor-pointer"><Trash2 size={12} /> Delete</button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINATION CONTROLS */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-4 mt-6">
          <button disabled={currentPage === 1} onClick={() => setCurrentPage(prev => prev - 1)} className="border border-[var(--rule)] px-4 py-2 font-bold uppercase text-[10px] disabled:opacity-30 hover:bg-[var(--accent)] hover:text-white transition-colors cursor-pointer">Prev</button>
          <span className="font-bold text-xs uppercase tracking-widest">Page {currentPage} / {totalPages}</span>
          <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(prev => prev + 1)} className="border border-[var(--rule)] px-4 py-2 font-bold uppercase text-[10px] disabled:opacity-30 hover:bg-[var(--accent)] hover:text-white transition-all cursor-pointer">Next</button>
        </div>
      )}

      {/* BATCH PRICE ADJUSTMENT MODAL */}
      {showBatchPriceModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[var(--surface)] border border-[var(--rule)] p-6 sm:p-8 max-w-xl w-full space-y-6 my-8">
            
            {/* Header */}
            <div className="flex items-start justify-between border-b border-[var(--rule)] pb-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink-muted)] block">
                  Bulk Pricing Manager
                </span>
                <h3 className="text-2xl font-bold uppercase tracking-tight">
                  Batch Price Adjust
                </h3>
                <p className="text-xs text-[var(--ink-secondary)] mt-1">
                  Adjust base valuation before discounts for multiple fonts in a single update.
                </p>
              </div>
              <button 
                onClick={() => setShowBatchPriceModal(false)}
                className="p-1 hover:bg-[var(--surface-subtle)] border border-[var(--rule)] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Scope Selection */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider block">
                1. Target Selection Scope
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setBatchScope('all')}
                  className={`p-3 text-left border border-[var(--rule)] transition-all cursor-pointer ${ batchScope === 'all' ? 'bg-[var(--ink)] text-[var(--canvas)] font-bold' : 'bg-[var(--surface-subtle)] hover:bg-[var(--accent-tint)] text-[var(--ink)]' }`}
                >
                  <span className="block text-xs uppercase tracking-wider font-bold">All Products</span>
                  <span className="text-[10px] font-mono opacity-80">Affects all {fonts.length} fonts in catalog</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (selectedFontIds.length === 0) {
                      alert("Please checklist at least one font in the inventory table first.");
                      return;
                    }
                    setBatchScope('selected');
                  }}
                  className={`p-3 text-left border border-[var(--rule)] transition-all cursor-pointer ${ batchScope === 'selected' ? 'bg-[var(--ink)] text-[var(--canvas)] font-bold' : 'bg-[var(--surface-subtle)] hover:bg-[var(--accent-tint)] text-[var(--ink)]' } ${selectedFontIds.length === 0 ? 'opacity-50' : ''}`}
                >
                  <span className="block text-xs uppercase tracking-wider font-bold">Selected Only</span>
                  <span className="text-[10px] font-mono opacity-80">
                    {selectedFontIds.length} font(s) currently checked
                  </span>
                </button>
              </div>
            </div>

            {/* Adjustment Form */}
            <div className="space-y-3 p-4 border border-[var(--rule)] bg-[var(--surface-subtle)]">
              <label className="text-xs font-bold uppercase tracking-wider block">
                2. Price Change Amount ($ USD)
              </label>

              <div className="flex items-center gap-3">
                {/* Sign Selector (+ or -) */}
                <div className="flex border border-[var(--rule)] bg-[var(--surface)]">
                  <button
                    type="button"
                    onClick={() => setAdjustmentSign('+')}
                    className={`px-4 py-2 text-sm font-bold uppercase transition-colors cursor-pointer ${ adjustmentSign === '+' ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'hover:bg-[var(--surface-subtle)]' }`}
                  >
                    + Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdjustmentSign('-')}
                    className={`px-4 py-2 text-sm font-bold uppercase transition-colors cursor-pointer ${ adjustmentSign === '-' ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'hover:bg-[var(--surface-subtle)]' }`}
                  >
                    - Deduct
                  </button>
                </div>

                {/* Amount Input */}
                <div className="relative grow">
                  <span className="absolute left-3 top-2.5 font-bold text-[var(--ink-muted)]">$</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0.1"
                    value={adjustmentAmount}
                    onChange={e => setAdjustmentAmount(e.target.value)}
                    className="border border-[var(--rule)] pl-7 pr-3 py-2 font-mono text-base font-bold w-full bg-[var(--surface)] outline-none focus:bg-[var(--accent-tint)]"
                    placeholder="3.00"
                  />
                </div>
              </div>

              {/* Quick Preset Pills */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] font-bold uppercase text-[var(--ink-secondary)] mr-1">Presets:</span>
                {['1.00', '2.00', '2.50', '3.00', '5.00', '10.00'].map(val => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAdjustmentAmount(val)}
                    className={`px-2 py-0.5 text-xs font-mono border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-white transition-colors cursor-pointer ${ adjustmentAmount === val ? 'font-bold bg-[var(--ink)] text-[var(--canvas)]' : '' }`}
                  >
                    {adjustmentSign}${val}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Impact Preview */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider block">
                  3. Live Impact Preview ({targetFontsForPriceUpdate.length} Typefaces)
                </label>
                <span className="text-[10px] text-[var(--ink-muted)] font-mono">
                  Floor: Min $1.00 USD
                </span>
              </div>

              <div className="border border-[var(--rule)] max-h-48 overflow-y-auto bg-[var(--surface)]">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="border-b border-[var(--rule)] bg-[var(--surface-subtle)] text-[10px] font-bold uppercase">
                      <th className="p-2 border-r border-[var(--rule)]">Typeface</th>
                      <th className="p-2 border-r border-[var(--rule)] text-right">Current Base</th>
                      <th className="p-2 border-r border-[var(--rule)] text-right">Adjustment</th>
                      <th className="p-2 text-right font-bold">New Valuation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/20 text-xs">
                    {targetFontsForPriceUpdate.map(font => {
                      const oldP = Number(font.price || 0);
                      const newP = Math.max(1, Number((oldP + signedDelta).toFixed(2)));
                      return (
                        <tr key={font.id} className="hover:bg-[var(--accent-tint)]">
                          <td className="p-2 border-r border-[var(--rule)] font-sans font-bold uppercase">{font.name}</td>
                          <td className="p-2 border-r border-[var(--rule)] text-right">${oldP.toFixed(2)}</td>
                          <td className={`p-2 border-r border-[var(--rule)] text-right font-bold ${ adjustmentSign === '+' ? 'text-emerald-500' : 'text-red-500' }`}>
                            {adjustmentSign}${deltaNum.toFixed(2)}
                          </td>
                          <td className="p-2 text-right font-bold">
                            ${newP.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] italic text-[var(--ink-muted)]">
                Notice: All extended commercial licenses (Desktop Team/Studio, Web, App, Logo, Broadcast, Corporate) will be automatically scaled proportionally with the new base valuation.
              </p>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--rule)]">
              <button
                type="button"
                onClick={() => setShowBatchPriceModal(false)}
                disabled={isUpdatingPrices}
                className="border border-[var(--rule)] px-4 py-2.5 text-xs font-bold uppercase hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteBatchPriceAdjustment}
                disabled={isUpdatingPrices || targetFontsForPriceUpdate.length === 0}
                className="bg-[var(--ink)] text-[var(--canvas)] border border-[var(--rule)] px-6 py-2.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2 hover:bg-[var(--accent)] transition-all cursor-pointer"
              >
                {isUpdatingPrices ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" /> APPLYING...
                  </>
                ) : (
                  <>
                    <Check size={14} /> APPLY TO {targetFontsForPriceUpdate.length} FONTS
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
};

export default ProductManager;
