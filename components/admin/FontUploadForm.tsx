import { useOperation } from '../../lib/useOperation';
import { appendMetricProjectionParam, loadProtectedFontFace, projectDisplayText } from '../../utils/secureFontLoader';
import React, { useState, useReducer, useEffect } from 'react';
import { Plus, Loader2, GripVertical } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { uploadMachineReducer, initialUploadMachineState } from '../../lib/machines/uploadMachine';
import { GeminiSeoAssistant } from './GeminiSeoAssistant';

// Definisi tipe untuk hasil API agar TypeScript tidak error
interface UploadResponse {
  success: boolean;
  fileName: string;
  url: string;
  error?: string;
}

// Menambahkan props initialData & onSuccess untuk fitur EDIT
const FontUploadForm = ({ initialData, onSuccess }: { initialData?: any, onSuccess?: () => void }) => {
  // 1. State untuk Form (Diambil dari initialData jika sedang mode EDIT)
  const [fontName, setFontName] = useState(initialData?.name || '');
  const FONT_TAGS_LIBRARY = [
    // 1. Klasifikasi Utama & Teknis
    "Blackletter", "Calligraphy", "Dingbats", "Display", "Experimental", "Fraktur", "Handwritten",
    "Layered", "Monospace", "OpenType Features", "Pixel", "Rough", "Rustic", "Sans Serif", "Script",
    "Serif", "Signature", "Slab Serif", "Stencil", "Text", "Variable Font",

    // 2. Sub-Klasifikasi Serif & Sans
    "Didone", "Didot", "Garalde", "Geometric Sans", "Glyphic", "Grotesk", "Grotesque", "Humanist Sans",
    "Humanist Serif", "Modern Serif", "Neo-Grotesque", "Old Style", "Rustic Serif", "Square Sans",
    "Transitional", "Tuscan", "Wedge Serif",

    // 3. Sistem Layered, Chromatic & 3D
    "Bevel", "Chromatic", "Color Font", "Drop Shadow", "Embossed", "Extrude", "Fill Layer", "Gradient",
    "Hatch", "Inline", "Layered System", "Multilayer", "Offset", "Ornamental Layer", "Outline", "Ribbon",
    "Shadow", "Staggered", "Volume",

    // 4. Era, Historis & Vintage Heritage
    "1800s", "1900s", "1920s", "1930s", "1950s", "1960s", "1970s", "1980s", "1990s", "50s", "60s",
    "70s", "80s", "90s", "Americana", "Antique", "Art Deco", "Art Nouveau", "Baroque", "Bauhaus",
    "Circus", "Colonial", "Cyberpunk", "Early American", "Edwardian", "Futuristic", "Gilded Age",
    "Industrial", "Medieval", "Mid-Century", "Mid-Century Modern", "Nostalgic", "Old West", "Psychedelic",
    "Renaissance", "Retro", "Steampunk", "Victorian", "Vintage", "Western", "Wild West", "Y2K",

    // 5. Karakteristik Fisik, Geometri & Outline
    "Clean", "Condensed", "Distressed", "Expanded", "Extra Bold", "Heavy", "High Contrast", "Inktraps",
    "Light", "Low Contrast", "Medium", "Narrow", "Oblique", "Pencil Stroke", "Reverse Contrast", "Ribbon Cut",
    "Rounded", "Rough Edges", "Semi Bold", "Sharp", "Soft Edges", "Spurred", "Stamp Effect", "Swash",
    "Tall", "Textured", "Thin", "Tight Kerning", "Wide",

    // 6. Tema Khusus & Vibe (Horror, Halloween, Holiday, Holiday Festive)
    "Christmas", "Creepy", "Dark", "Decorative", "Festive", "Gothic", "Grunge", "Halloween", "Holiday",
    "Horror", "Macabre", "Old English", "Ornament", "Ornamental", "Scary", "Seasonal", "Spooky", "Winter",
    "Witchy", "Zombie",

    // 7. Penggunaan, Vibe & Mood Industri
    "Acid", "Advertising", "Apparel", "Archival", "Authoritative", "Badges", "Beer Label", "Beverage",
    "Bold Header", "Book Cover", "Bootleg", "Branding", "Brutalism", "Cafe Menu", "Casual", "Chicano",
    "Chiseled", "Classic", "Coffee Shop", "Commercial", "Corporate", "Craft", "Cyber", "Editorial",
    "Elegant", "Emblem", "Esoteric", "Exclusive", "Fairground", "Fashion", "Film Poster",
    "Hardcore", "Header", "Heritage", "Hero Title", "High End", "Label Design", "Letterpress",
    "Logotype", "Luxury", "Magazine", "Masculine", "Minimalist", "Monogram", "Motorcycle", "Music Poster",
    "Mystical", "Neoclassical", "Packaging", "Period Piece", "Playful", "Postage Stamp", "Poster",
    "Premium", "Prohibition", "Pub Sign", "Saloon", "Signage", "Sign Painting", "Streetwear", "Subcultural",
    "Tattoo", "Theater", "Tiki", "Timeless", "Title", "Typography", "Urban", "Whiskey Label", "Woodcut", "Wood Type"
  ].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

  // Curated Theme Preset Bundles for 1-Click Fast Tagging
  const THEME_TAG_PRESETS = [
    {
      name: "Horror / Halloween",
      key: "horror",
      tags: ["Horror", "Halloween", "Creepy", "Scary", "Spooky", "Display", "Grunge", "Dark"]
    },
    {
      name: "Vintage / Victorian",
      key: "vintage",
      tags: ["Vintage", "Victorian", "Ornament", "Retro", "Classic", "Display", "Serif", "Heritage"]
    },
    {
      name: "Holiday / Festive",
      key: "holiday",
      tags: ["Holiday", "Christmas", "Festive", "Winter", "Celebration", "Decorative", "Seasonal"]
    },
    {
      name: "Blackletter / Gothic",
      key: "blackletter",
      tags: ["Blackletter", "Gothic", "Medieval", "Fraktur", "Tattoo", "Calligraphy", "Old English"]
    },
    {
      name: "Western / Saloon",
      key: "western",
      tags: ["Western", "Cowboy", "Saloon", "Rustic", "Wood Type", "Slab Serif", "Whiskey Label"]
    },
    {
      name: "Signage / Lettering",
      key: "signage",
      tags: ["Signage", "Sign Painting", "Hand Lettering", "Bold", "Headline", "Logotype", "Poster"]
    },
    {
      name: "Modern / Minimalist",
      key: "modern",
      tags: ["Modern", "Minimalist", "Clean", "Geometric", "Branding", "Editorial", "Sans Serif"]
    },
    {
      name: "Script / Signature",
      key: "script",
      tags: ["Script", "Calligraphy", "Handwritten", "Signature", "Cursive", "Elegant", "Flowing"]
    },
    {
      name: "Cyber / Y2K",
      key: "cyber",
      tags: ["Futuristic", "Cyberpunk", "Techno", "Y2K", "Sci-Fi", "Hi-Tech", "Bold"]
    }
  ];
  
  const [description, setDescription] = useState(initialData?.description || '');
  const [seoTagline, setSeoTagline] = useState<string>(initialData?.metadata?.seo_tagline || '');
  const [tags, setTags] = useState<string>(initialData?.tags?.join(', ') || '');
  
  // Matriks Harga sesuai EULA 2026 (User Seats, Traffic Tiers, & Corporate)
  const [licensePrices, setLicensePrices] = useState(initialData?.license_prices || {
    desktop: { solo: 0, team: 0, studio: 0, enterprise: 0 },
    logo_branding: { personal: 0, solo: 0, team: 0, studio: 0, enterprise: 0 },
    social_web: { small_50k: 0, medium_500k: 0, large_5m: 0, enterprise_unlimited: 0 },
    app: { solo: 0, team: 0, studio: 0, enterprise: 0 },
    broadcast: { solo: 0, team: 0, studio: 0, enterprise: 0 },
    server: { solo: 0, team: 0, studio: 0, enterprise: 0 },
    corporate_full_suite: 0
  });

  const [price, setPrice] = useState(initialData?.price?.toString() || ''); 

  // Handler untuk update harga
  const updatePrice = (category: string, subKey: string | null, value: string) => {
    const numValue = parseFloat(value) || 0;
    setLicensePrices((prev: any) => {
      if (category === 'corporate_full_suite') {
        return { ...prev, corporate_full_suite: numValue };
      }
      return {
        ...prev,
        [category]: { 
          ...(prev[category as keyof typeof prev] as object), 
          [subKey!]: numValue 
        }
      };
    });
  };

  const [fontFiles, setFontFiles] = useState<File[]>([]);
  const [trialFiles, setTrialFiles] = useState<File[]>([]);
  const [previewImages, setPreviewImages] = useState<File[]>([]);
  const [existingFontFiles, setExistingFontFiles] = useState<string[]>(initialData?.font_files || []);
  const [existingPreviewImages, setExistingPreviewImages] = useState<string[]>(initialData?.preview_images || []);
  const [existingTrialFiles, setExistingTrialFiles] = useState<string[]>(() => {
    if (Array.isArray(initialData?.metadata?.trial_files) && initialData.metadata.trial_files.length > 0) {
      return initialData.metadata.trial_files.filter(Boolean);
    }
    return initialData?.trial_file_url ? [initialData.trial_file_url] : [];
  });
  const [trialDriveZipInput, setTrialDriveZipInput] = useState<string>(initialData?.metadata?.trial_drive_zip_id || '');
  const [isDraft, setIsDraft] = useState<boolean>(Boolean(initialData?.metadata?.is_draft));

  const extractDriveFileId = (raw: string): string => {
    const v = String(raw || '').trim();
    if (!v) return '';
    const fileMatch = v.match(/\/file\/d\/([a-zA-Z0-9_-]{20,60})/);
    if (fileMatch) return fileMatch[1];
    const idParam = v.match(/[?&]id=([a-zA-Z0-9_-]{20,60})/);
    if (idParam) return idParam[1];
    if (/^[a-zA-Z0-9_-]{20,60}$/.test(v)) return v;
    return '';
  };
  const extractedTrialDriveZipId = extractDriveFileId(trialDriveZipInput);
  const previewSlug = String(fontName || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

  // --- DETERMINISTIC STATE MACHINE ---
  const [uploadMachine, dispatchUpload] = useReducer(uploadMachineReducer, initialUploadMachineState);
  const ingestion = useOperation();
  const isUploading = uploadMachine.phase === 'uploading_r2' || uploadMachine.phase === 'saving_database';
  const isSearchingDrive = uploadMachine.phase === 'searching_drive';

  const [driveResults, setDriveResults] = useState<{images: any[], fonts: any[], trial: any[]} | null>(null);
  const [previewCacheBust, setPreviewCacheBust] = useState<number>(() =>
    Number(initialData?.metadata?.preview_version) || 0
  );
  const [driveSyncStatus, setDriveSyncStatus] = useState<string | null>(null);

  const isDriveFileId = (val: string) =>
    /^[a-zA-Z0-9_-]{25,45}$/.test(String(val || '')) && !String(val || '').includes('.');
  
  // Layer & Primary States
  const [primaryFontIndex, setPrimaryFontIndex] = useState<number>(initialData?.metadata?.primary_font_index || 0);
  const [isLayered, setIsLayered] = useState<boolean>(initialData?.metadata?.is_layered || false);
  const [layerFontIndices, setLayerFontIndices] = useState<number[]>(initialData?.metadata?.layer_font_indices || []);
  const [defaultLayerStack, setDefaultLayerStack] = useState<Array<{ fontIndex: number; color: string; lightColor?: string }>>(
    Array.isArray(initialData?.metadata?.default_layer_stack) ? initialData.metadata.default_layer_stack : []
  );
  const [adminPreviewTheme, setAdminPreviewTheme] = useState<'dark' | 'light'>('dark');
  const [adminPreviewText, setAdminPreviewText] = useState<string>('');
  const [adminLoadedFaces, setAdminLoadedFaces] = useState<Record<number, string>>({});

  // Load real font faces for the Admin Live Layer Stacking Preview (supports both existing DB & newly dropped files)
  useEffect(() => {
    if (!isLayered || defaultLayerStack.length === 0) return;
    let cancelled = false;
    const objectUrls: string[] = [];

    defaultLayerStack.forEach((item) => {
      const idx = item.fontIndex;
      const fam = `admin-lay-prev-${idx}`;
      if (idx < existingFontFiles.length) {
        const file = existingFontFiles[idx];
        if (!file) return;
        const baseUrl = file.startsWith('http') || file.startsWith('/') ? file : `/api/fonts/${file}?v=adm_prev`;
        const url = appendMetricProjectionParam(baseUrl, file);
        loadProtectedFontFace(fam, url)
          .then(() => {
            if (!cancelled) setAdminLoadedFaces((prev) => ({ ...prev, [idx]: fam }));
          })
          .catch(() => {});
      } else {
        const localFile = fontFiles[idx - existingFontFiles.length];
        if (!localFile) return;
        const blobUrl = URL.createObjectURL(localFile);
        objectUrls.push(blobUrl);
        const face = new FontFace(fam, `url(${blobUrl})`);
        face
          .load()
          .then((loaded) => {
            document.fonts.add(loaded);
            if (!cancelled) setAdminLoadedFaces((prev) => ({ ...prev, [idx]: fam }));
          })
          .catch(() => {});
      }
    });

    return () => {
      cancelled = true;
      objectUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [isLayered, defaultLayerStack, existingFontFiles, fontFiles]);

  const [draggedImgIndex, setDraggedImgIndex] = useState<number | null>(null);
  const [draggedStackIndex, setDraggedStackIndex] = useState<number | null>(null);
  const [singleStylePrices, setSingleStylePrices] = useState<Record<string, string>>(() => {
    const raw = initialData?.metadata?.single_style_prices;
    if (!raw || typeof raw !== 'object') return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (v !== null && v !== undefined && String(v).trim() !== '') out[k] = String(v);
    }
    return out;
  });

  // Helper Autocomplete untuk Classification Tags (Root Scope)
  const currentTagQuery = tags.split(',').pop()?.trimStart() || '';
  
  const activeSuggestion = currentTagQuery.length >= 1
    ? FONT_TAGS_LIBRARY.find(tag => tag.toLowerCase().startsWith(currentTagQuery.toLowerCase())) || ''
    : '';

  const ghostSuffix = (activeSuggestion && activeSuggestion.toLowerCase().startsWith(currentTagQuery.toLowerCase()))
    ? activeSuggestion.slice(currentTagQuery.length)
    : '';

  // Up to 6 interactive matching tag pills for the currently typed tag
  const matchingSuggestions = currentTagQuery.length >= 1
    ? FONT_TAGS_LIBRARY.filter(tag => tag.toLowerCase().includes(currentTagQuery.toLowerCase())).slice(0, 6)
    : [];

  const activeTagList = tags
    .split(',')
    .map(t => t.trim())
    .filter(Boolean);

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === 'Tab' || e.key === 'Enter') && activeSuggestion) {
      e.preventDefault();
      const parts = tags.split(',');
      parts[parts.length - 1] = (parts[parts.length - 1].startsWith(' ') ? ' ' : '') + activeSuggestion;
      setTags(parts.join(',') + ', ');
    }
  };

  const handleApplyThemePreset = (presetTags: string[]) => {
    const existingLower = new Set(activeTagList.map(t => t.toLowerCase()));
    const toAdd = presetTags.filter(t => !existingLower.has(t.toLowerCase()));
    if (toAdd.length > 0) {
      const merged = [...activeTagList, ...toAdd];
      setTags(merged.join(', ') + ', ');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    const updated = activeTagList.filter(t => t.toLowerCase() !== tagToRemove.toLowerCase());
    setTags(updated.length > 0 ? updated.join(', ') + ', ' : '');
  };

  const handleAddSingleTag = (tagToAdd: string) => {
    const existingLower = new Set(activeTagList.map(t => t.toLowerCase()));
    if (!existingLower.has(tagToAdd.toLowerCase())) {
      setTags([...activeTagList, tagToAdd].join(', ') + ', ');
    }
  };

  const handleDragStart = (index: number) => setDraggedImgIndex(index);
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const handleDrop = (index: number) => {
    if (draggedImgIndex === null) return;
    const newArray = [...existingPreviewImages];
    const draggedItem = newArray[draggedImgIndex];
    newArray.splice(draggedImgIndex, 1);
    newArray.splice(index, 0, draggedItem);
    setExistingPreviewImages(newArray);
    setDraggedImgIndex(null);
  };

  const handleSelectAllDrive = (type: 'fonts' | 'previews') => {
    if (!driveResults) return;
    if (type === 'fonts') {
      const unselected = driveResults.fonts.filter(f => !existingFontFiles.includes(f.id));
      setExistingFontFiles(prev => [...prev, ...unselected.map(f => f.id)]);
    } else {
      const unselected = driveResults.images.filter(img => !existingPreviewImages.includes(img.id));
      if (existingPreviewImages.length + previewImages.length + unselected.length > 20) return alert("Maksimal 20 gambar!");
      setExistingPreviewImages(prev => [...prev, ...unselected.map(img => img.id)]);
    }
  };

  const fetchFromDrive = async () => {
    if (!fontName) return alert("Isi nama font dulu!");
    const op = ingestion.start();
    if (!op) return;
    dispatchUpload({ type: 'START_DRIVE_SEARCH' });
    try {
      const { data: { session } } = await op.wait(supabase.auth.getSession());
      const res = await op.wait(fetch(`/api/admin/drive-search?q=${encodeURIComponent(fontName)}`, {
        signal: op.signal,
        headers: { 'Authorization': `Bearer ${session?.access_token}` }
      }));
      const data = (await op.wait(res.json())) as { images: any[]; fonts: any[]; trial: any[]; error?: string };
      
      if (!op.current()) return;
      if (!res.ok || data.error) {
        setDriveResults({ images: [], fonts: [], trial: [] });
        throw new Error(data.error || 'Drive search failed');
      } else {
        // Natural Sort Client-side Safety
        const sortedImages = (data.images || []).sort((a, b) => 
          (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' })
        );
        const sortedFonts = (data.fonts || []).sort((a, b) => 
          (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' })
        );
        const sortedTrial = (data.trial || []).sort((a, b) => 
          (a.name || '').localeCompare(b.name || '', undefined, { numeric: true, sensitivity: 'base' })
        );

        setDriveResults({
          images: sortedImages,
          fonts: sortedFonts,
          trial: sortedTrial
        });

        // Auto-sync preview images from Drive to existing font + purge Cloudflare edge cache
        if (initialData?.id && sortedImages.length > 0) {
          const syncedDriveIds = sortedImages.map((img) => img.id).filter(Boolean);
          const prevDriveIds = existingPreviewImages.filter((id) => isDriveFileId(id));
          const r2Previews = existingPreviewImages.filter((id) => !isDriveFileId(id));
          const nextPreviews = [...syncedDriveIds, ...r2Previews].slice(0, 20);
          const idsChanged =
            nextPreviews.length !== existingPreviewImages.length ||
            nextPreviews.some((id, idx) => id !== existingPreviewImages[idx]);

          const nextVersion = Date.now();
          setExistingPreviewImages(nextPreviews);
          setPreviewCacheBust(nextVersion);

          const nextMetadata = {
            ...(initialData.metadata || {}),
            preview_version: nextVersion,
          };

          const { error: syncDbErr } = await op.wait(
            supabase
              .from('fonts')
              .update({ preview_images: nextPreviews, metadata: nextMetadata })
              .eq('id', initialData.id)
              .select('id')
          );

          let cachePurgedCount = 0;
          try {
            const purgeTargets = Array.from(new Set([...syncedDriveIds, ...prevDriveIds]));
            const purgeRes = await fetch('/api/admin/purge-image-cache', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session?.access_token}`
              },
              body: JSON.stringify({ ids: purgeTargets })
            });
            if (purgeRes.ok) {
              const purgeData = (await purgeRes.json()) as { purged?: number };
              cachePurgedCount = purgeData.purged || 0;
            }
          } catch (_) {}

          if (syncDbErr) {
            setDriveSyncStatus(`Synced ${syncedDriveIds.length} preview(s) from Drive locally — click Update to save (${syncDbErr.message}).`);
          } else {
            const changeLabel = idsChanged ? 'font previews updated' : 'previews refreshed';
            setDriveSyncStatus(`Synced ${syncedDriveIds.length} preview(s) from Drive · ${changeLabel} · ${cachePurgedCount} edge cache entry purged.`);
          }
        } else if (sortedImages.length === 0) {
          setDriveSyncStatus('No preview images found in Drive for this font name. Existing previews kept.');
        } else {
          setDriveSyncStatus(`Found ${sortedImages.length} preview(s) in Drive. Click Select All to attach.`);
        }
      }
      dispatchUpload({ type: 'DRIVE_SEARCH_DONE' });
    } catch (err) {
      if (!op.current()) return;
      const message = err instanceof Error ? err.message : 'Drive search failed';
      dispatchUpload({ type: 'SAVE_ERROR', error: message, failure: {
        operation: 'searching_drive', message, uploadedAssets: [], retryable: true
      } });
      alert(message);
    } finally { op.finish(); }
  };

  React.useEffect(() => {
    if (initialData) {
      setFontName(initialData.name || '');
      setDescription(initialData.description || '');
      setSeoTagline(initialData?.metadata?.seo_tagline || '');
      setPrice(initialData.price?.toString() || '');
      setLicensePrices(initialData.license_prices || licensePrices);
      setTags(initialData.tags?.join(', ') || '');
      setExistingFontFiles(initialData.font_files || []);
      setExistingPreviewImages(initialData.preview_images || []);
      setPreviewCacheBust(Number(initialData?.metadata?.preview_version) || 0);
      setExistingTrialFiles(
        Array.isArray(initialData?.metadata?.trial_files) && initialData.metadata.trial_files.length > 0
          ? initialData.metadata.trial_files.filter(Boolean)
          : (initialData.trial_file_url ? [initialData.trial_file_url] : [])
      );
      setTrialFiles([]);
      setTrialDriveZipInput(initialData?.metadata?.trial_drive_zip_id || '');
      setIsDraft(Boolean(initialData?.metadata?.is_draft));
      setPrimaryFontIndex(initialData?.metadata?.primary_font_index || 0);
      setIsLayered(initialData?.metadata?.is_layered || false);
      setLayerFontIndices(
        initialData?.metadata?.layer_font_indices || 
        (initialData?.font_files ? initialData.font_files.map((_: any, i: number) => i) : [])
      );
      setDefaultLayerStack(
        Array.isArray(initialData?.metadata?.default_layer_stack) ? initialData.metadata.default_layer_stack : []
      );
    }
  }, [initialData]);

  const deleteFromR2 = async (fileName: string): Promise<boolean> => {
    if (!fileName || (/^[a-zA-Z0-9_-]{25,}$/.test(fileName) && !fileName.includes('.'))) return true;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        alert("Sesi admin habis, silakan login ulang sebelum menghapus file font.");
        return false;
      }
      const res = await fetch(`/api/admin/delete/${encodeURIComponent(fileName)}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({} as any));
        alert(errBody?.error || `Gagal menghapus file dari R2 (HTTP ${res.status}).`);
        return false;
      }
      return true;
    } catch (err: any) {
      console.error("Gagal menghapus file dari R2:", err);
      alert("Gagal menghapus file dari R2: " + (err?.message || "Unknown error"));
      return false;
    }
  };

  const removeExistingFont = async (index: number) => {
    const fileToRemove = existingFontFiles[index];
    if (!fileToRemove) return;

    const deleted = await deleteFromR2(fileToRemove);
    if (!deleted) return;

    const nextFiles = existingFontFiles.filter((_, i) => i !== index);
    if (initialData?.id) {
      const { data: updatedRows, error: dbError } = await supabase
        .from('fonts')
        .update({ font_files: nextFiles })
        .eq('id', initialData.id)
        .select('id');
      if (dbError || !updatedRows || updatedRows.length === 0) {
        alert("File terhapus dari R2, tetapi gagal memperbarui database Supabase: " + (dbError?.message || "0 baris terpengaruh."));
      }
    }
    setExistingFontFiles(nextFiles);
  };

  const toggleLayerIndex = (idx: number) => {
    setLayerFontIndices(prev => {
      if (prev.includes(idx)) {
        return prev.filter(i => i !== idx);
      } else {
        return [...prev, idx].sort((a, b) => a - b);
      }
    });
  };

  const removeExistingPreview = (index: number) => {
    setExistingPreviewImages(prev => prev.filter((_, i) => i !== index));
  };
 
  const handleDropFiles = (e: React.DragEvent, type: 'fonts' | 'previews') => {
    e.preventDefault();
    e.stopPropagation();
    const files = Array.from(e.dataTransfer.files);
    
    if (type === 'fonts') {
      const filtered = files.filter(f => f.name.endsWith('.ttf') || f.name.endsWith('.otf') || f.name.endsWith('.woff2'));
      setFontFiles(prev => [...prev, ...filtered]);
    } else {
      if (previewImages.length + files.length > 20) return alert("Maksimal 20 gambar!");
      setPreviewImages(prev => [...prev, ...files]);
    }
  };

  // Fungsi upload helper ke R2
  const uploadToR2 = async (files: File[], op: NonNullable<ReturnType<typeof ingestion.start>>, uploaded: string[]) => {
    const uploadedUrls: string[] = [];
    if (!files.length) return uploadedUrls;
    const { data: { session } } = await op.wait(supabase.auth.getSession());
    if (!session) throw new Error("Akses ditolak. Silakan login kembali.");

    for (const file of files) {
      try {
        const timestamp = 'ingest-' + crypto.randomUUID();
        const cleanFileName = file.name.replace(/\s+/g, '_');
        const uniqueFileName = `${timestamp}-${cleanFileName}`;

        const res = await op.wait(fetch('/api/admin/upload/' + encodeURIComponent(uniqueFileName), {
          signal: op.signal,
          method: 'PUT', 
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': file.type
          },
          body: file
        }), 120000);

        if (!res.ok) {
          const errorData = (await op.wait(res.json())) as { error?: string };
          throw new Error(errorData.error || `Server Error: ${res.status}`);
        }

        const data = (await op.wait(res.json())) as UploadResponse;
        if (data.success && data.fileName) {
          uploaded.push(data.fileName);
          uploadedUrls.push(data.fileName);
        } else {
          throw new Error('Upload gagal tanpa alasan');
        }

      } catch (err: any) {
        console.error("Upload error detail:", err);
        throw new Error(`Gagal mengunggah ${file.name}: ${err.message}`);
      }
    }
    return uploadedUrls;
  };

  // Handler Upload & Save
  const handleSaveProduct = async (e: React.FormEvent, draftOverride?: boolean) => {
    e.preventDefault();
    const targetDraft = typeof draftOverride === 'boolean' ? draftOverride : isDraft;
    if (!initialData && fontFiles.length === 0 && existingFontFiles.length === 0) {
      return alert("Upload file font dulu (Local atau Drive)!");
    }
    if (!fontName || !price) return alert("Lengkapi data!");

    if (isUploading) return;
    const op = ingestion.start();
    if (!op) return;
    const uploaded: string[] = [];
    let saving = false;
    let committed = false;
    let rejected = false;
    dispatchUpload({ type: 'START_SAVE' });
    try {
      const uploadedFontUrls = await uploadToR2(fontFiles, op, uploaded);
      const uploadedPreviewUrls = await uploadToR2(previewImages, op, uploaded);

      let uploadedTrialUrls: string[] = [];
      if (trialFiles.length > 0) {
        uploadedTrialUrls = await uploadToR2(trialFiles, op, uploaded);
      }
      const mergedTrialFiles = [...existingTrialFiles, ...uploadedTrialUrls];
      const uploadedTrialUrl = mergedTrialFiles[0] || '';

      const totalFontCount = existingFontFiles.length + uploadedFontUrls.length;

      const payload = {
        name: fontName,
        price: parseFloat(price),
        price_web: licensePrices.social_web.small_50k,
        price_app: licensePrices.app.solo,
        license_prices: licensePrices,
        description: description,
        tags: tags.split(',').map((t: string) => t.trim()).filter((t: string) => t !== ""),
        font_files: [...existingFontFiles, ...uploadedFontUrls],
        preview_images: [...existingPreviewImages, ...uploadedPreviewUrls],
        trial_file_url: uploadedTrialUrl,
        has_trial: mergedTrialFiles.length > 0 || Boolean(extractedTrialDriveZipId),
        metadata: {
          ...initialData?.metadata,
          seo_tagline: seoTagline.trim() || null,
          is_draft: targetDraft,
          preview_version: previewCacheBust || Number(initialData?.metadata?.preview_version) || 0,
          trial_drive_zip_id: extractedTrialDriveZipId || null,
          trial_files: mergedTrialFiles,
          single_style_prices: Object.fromEntries(
            Object.entries(singleStylePrices)
              .map(([k, v]) => [k, Math.round(Number(v))])
              .filter(([, n]) => Number.isFinite(n as number) && (n as number) > 0)
          ),
          primary_font_index: primaryFontIndex,
          is_layered: isLayered,
          layer_font_indices: isLayered 
            ? (layerFontIndices.length > 0 ? layerFontIndices : Array.from({ length: totalFontCount }, (_, i) => i))
            : [],
          default_layer_stack: isLayered
            ? defaultLayerStack.filter((item) => item.fontIndex >= 0 && item.fontIndex < totalFontCount)
            : []
        }
      };

      if (!op.current()) throw new Error('Cancelled');
      saving = true;
      dispatchUpload({ type: 'SAVE_DATABASE' });
      const query = initialData?.id
        ? supabase.from('fonts').update(payload).eq('id', initialData.id).select('*')
        : supabase.from('fonts').insert([payload]).select('*');
      const { data: savedRows, error, status } = await op.wait(query.abortSignal(op.signal), 30000);
      if (error) {
        rejected = status >= 400 && status < 500 && status !== 408;
        throw error;
      }
      if (!savedRows || savedRows.length === 0) {
        rejected = true;
        throw new Error('Font tidak tersimpan di Supabase (0 baris terpengaruh — cek sesi atau izin admin).');
      }
      committed = true;
      if (!op.current()) return;
      dispatchUpload({ type: 'SAVE_SUCCESS' });
      alert(
        targetDraft
          ? (initialData?.id ? 'Font saved as Draft (admin preview only).' : 'Font saved as Draft (hidden from public).')
          : (initialData?.id ? 'Font updated & live.' : 'Font published live.')
      );
      onSuccess?.(savedRows[0]);
    } catch (err: any) {
      if (committed) { console.error('After font save', err); return; }
      // Never remove assets if the database write may have committed.
      const retryable = !saving || rejected;
      if (retryable && uploaded.length) {
        const { data: { session } } = await supabase.auth.getSession().catch(error => {
          console.warn('Rollback session', error);
          return { data: { session: null } };
        });
        const results = await Promise.allSettled(uploaded.map(async key => {
          if (!session) throw new Error('Session expired');
          const res = await fetch('/api/admin/rollback-upload/' + encodeURIComponent(key), {
            method: 'DELETE', signal: AbortSignal.timeout(15000),
            headers: { Authorization: 'Bearer ' + session.access_token }
          });
          if (!res.ok) throw new Error('Rollback failed: ' + res.status);
        }));
        results.forEach((result, i) => {
          if (result.status === 'rejected') console.error('Review uploaded asset', uploaded[i], result.reason);
        });
      }
      if (!op.current()) return;
      const message = (saving ? 'Database: ' : 'Upload: ') + err.message +
        (retryable ? '' : ' Verify the saved product before retrying.');
      dispatchUpload({ type: 'SAVE_ERROR', error: message, failure: {
        operation: saving ? 'saving_database' : 'uploading_r2', message, uploadedAssets: uploaded, retryable
      } });
      alert(message);
    } finally { op.finish(); }
  };

  return (
    <form className="space-y-6" onSubmit={handleSaveProduct}>
      <div className="grid grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="block font-bold text-xs uppercase tracking-wider text-[var(--ink-muted)]">Font Name</label>
          <input 
            type="text" 
            value={fontName}
            onChange={(e) => setFontName(e.target.value.toUpperCase())}
            className="w-full border border-[var(--rule)] p-3 outline-none font-normal uppercase text-xl focus:border-[var(--accent)] transition-colors" 
            placeholder="E.G. ROYAL GRANDE"
            required
          />
          <button 
            type="button" 
            onClick={fetchFromDrive}
            disabled={isSearchingDrive}
            className="text-[9px] bg-blue-600 text-white px-3 py-1 font-bold uppercase hover:bg-blue-700 disabled:bg-gray-400"
          >
            {isSearchingDrive ? "Searching..." : "⚡ Sync Drive"}
          </button>
        </div>
        <div className="space-y-2">
          <label className="block font-bold text-xs uppercase tracking-wider text-[var(--ink-muted)]">Basic Price ($)</label>
          <input 
            type="number" 
            required
            value={price}
            onChange={(e) => {
              const val = e.target.value;
              setPrice(val);
              const base = parseFloat(val) || 0;
              const calc = (m: number) => m > 0 ? (m === 1 ? base : Math.floor(base * m)) : 0;
              
              setLicensePrices({
                desktop: { solo: calc(1), team: calc(3), studio: calc(7), enterprise: calc(12) },
                social_web: { small_50k: calc(1), medium_500k: calc(3), large_5m: calc(7), enterprise_unlimited: calc(12) },
                logo_branding: { personal: calc(2.5), solo: calc(5), team: calc(10), studio: calc(18), enterprise: calc(30) },
                app: { solo: calc(5), team: calc(10), studio: calc(22), enterprise: calc(42) },
                server: { solo: calc(5), team: 0, studio: calc(20), enterprise: calc(38) },
                broadcast: { solo: calc(5), team: 0, studio: calc(20), enterprise: calc(38) },
                corporate_full_suite: base > 0 ? Math.round((base * 114.3) / 50) * 50 : 0
              });
            }}
            className="w-full border border-[var(--rule)] p-3 outline-none focus:border-[var(--accent)]" 
            placeholder="25" 
          />
        </div>
      </div>

      {/* SEO TAGLINE / SUBTITLE (does not alter URL slug) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="block font-bold text-xs uppercase tracking-wider text-[var(--ink-muted)]">
            SEO Tagline / Subtitle <span className="font-normal normal-case text-[var(--ink-muted)]">(Optional)</span>
          </label>
          <span className="text-[10px] font-mono-tech text-[var(--ink-muted)]">
            {seoTagline.length}/70 · URL stays <code className="text-[var(--ink)]">/font/{previewSlug || 'font-name'}</code>
          </span>
        </div>
        <input
          type="text"
          maxLength={70}
          value={seoTagline}
          onChange={(e) => setSeoTagline(e.target.value)}
          className="w-full border border-[var(--rule)] p-3 outline-none text-sm focus:border-[var(--accent)] transition-colors bg-[var(--surface)]"
          placeholder="e.g. Bold Vintage Serif Font for Branding & Packaging"
        />
        <p className="text-[10px] text-[var(--ink-muted)] leading-snug">
          Appears as the subtitle under the font name and in Google search titles. Does not change your existing font/trial URL.
        </p>
        <GeminiSeoAssistant
          fontName={fontName}
          tags={tags}
          styleCount={existingFontFiles.length + fontFiles.length}
          styleNames={[...existingFontFiles, ...fontFiles.map((f: File) => f.name)]}
          localFontFiles={fontFiles}
          existingFontFiles={existingFontFiles}
          previewSource={previewImages[0] || existingPreviewImages[0] || null}
          onApply={({ tagline, description: nextDesc, tags: nextTags }) => {
            if (tagline) setSeoTagline(tagline);
            if (nextDesc) setDescription(nextDesc);
            if (nextTags) setTags(nextTags);
          }}
        />
      </div>

      {/* PRICING PREVIEW & TAGS INPUT */}
      <div className="grid grid-cols-2 gap-6">
        <div className="p-4 bg-[var(--surface-subtle)] border border-[var(--rule)] text-[10px] space-y-1 leading-tight">
          <p className="font-bold uppercase border-b border-[var(--rule)] mb-2 text-[var(--ink)] tracking-widest">License Preview (Solo/Base)</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-bold uppercase text-[var(--ink-secondary)]">
            <div className="flex items-center gap-1">
              <span>Desktop: $</span>
              <input 
                type="number" 
                value={licensePrices.desktop.solo} 
                onChange={(e) => updatePrice('desktop', 'solo', e.target.value)}
                className="bg-transparent border-none p-0 w-full font-bold focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1">
              <span>Social/Web: $</span>
              <input 
                type="number" 
                value={licensePrices.social_web.small_50k} 
                onChange={(e) => updatePrice('social_web', 'small_50k', e.target.value)}
                className="bg-transparent border-none p-0 w-full font-bold focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1">
              <span>Logo: $</span>
              <input 
                type="number" 
                value={licensePrices.logo_branding.solo} 
                onChange={(e) => updatePrice('logo_branding', 'solo', e.target.value)}
                className="bg-transparent border-none p-0 w-full font-bold focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1">
              <span>App: $</span>
              <input 
                type="number" 
                value={licensePrices.app.solo} 
                onChange={(e) => updatePrice('app', 'solo', e.target.value)}
                className="bg-transparent border-none p-0 w-full font-bold focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1">
              <span>Broadcast: $</span>
              <input 
                type="number" 
                value={licensePrices.broadcast.solo} 
                onChange={(e) => updatePrice('broadcast', 'solo', e.target.value)}
                className="bg-transparent border-none p-0 w-full font-bold focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-1">
              <span>Server: $</span>
              <input 
                type="number" 
                value={licensePrices.server.solo} 
                onChange={(e) => updatePrice('server', 'solo', e.target.value)}
                className="bg-transparent border-none p-0 w-full font-bold focus:outline-none"
              />
            </div>
          </div>
          <div className="mt-1 pt-1 border-t border-[var(--rule)] border-dotted flex items-center gap-1">
            <span>Corporate (All-in): $</span>
            <input 
              type="number" 
              value={licensePrices.corporate_full_suite} 
              onChange={(e) => updatePrice('corporate_full_suite', null, e.target.value)}
              className="bg-transparent border-none p-0 w-full font-bold focus:outline-none"
            />
          </div>
        </div>

        {/* INPUT CLASSIFICATION TAGS DENGAN THEME PRESETS & SMART AUTOCOMPLETE */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <div>
              <label className="block font-bold text-xs uppercase tracking-wider text-[var(--ink)]">
                Tags (Separated by Comma)
              </label>
              <p className="text-[11px] text-[var(--ink-muted)] italic">
                Type individual tags with auto-suggest, or click a Theme Preset below to auto-generate tag bundles.
              </p>
            </div>
            {activeSuggestion && (
              <span className="text-[9px] uppercase font-mono font-bold !text-[var(--on-accent)] bg-[var(--accent)] !text-[var(--on-accent)] px-1.5 py-0.5 border border-[var(--rule)] animate-pulse">
                [TAB]/[ENTER]: "{activeSuggestion}"
              </span>
            )}
          </div>

          {/* Quick Theme Presets Bar (1-Click Tag Generator) */}
          <div className="p-3 border border-[var(--rule)] bg-neutral-100">
            <span className="block text-[9px] font-mono uppercase tracking-widest text-[var(--ink-muted)] mb-2 font-bold">
              ⚡ 1-Click Theme Preset Bundles:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {THEME_TAG_PRESETS.map(preset => {
                const isFullyApplied = preset.tags.every(t => activeTagList.some(at => at.toLowerCase() === t.toLowerCase()));
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => handleApplyThemePreset(preset.tags)}
                    className={`text-[10px] font-mono uppercase tracking-wider px-2.5 py-1 border transition-all cursor-pointer flex items-center gap-1 ${
                      isFullyApplied
                        ? 'border-[var(--rule)] bg-[var(--ink)] text-[var(--canvas)]'
                        : 'border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] text-white text-[var(--ink)]'
                    }`}
                    title={`Click to add tags: ${preset.tags.join(', ')}`}
                  >
                    <span>{isFullyApplied ? '✓' : '+'}</span>
                    <span>{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Tag Chips (Removable with 1-click) */}
          {activeTagList.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {activeTagList.map(tag => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider px-2.5 py-1 border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)]"
                >
                  <span>#{tag}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    className="hover:text-red-600 transition-colors cursor-pointer ml-1 font-bold text-xs"
                    title={`Remove #${tag}`}
                  >
                    ×
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={() => setTags('')}
                className="text-[9px] font-mono uppercase tracking-widest text-red-600 hover:underline px-1 py-1 cursor-pointer font-bold"
              >
                Clear All
              </button>
            </div>
          )}

          <div className="relative w-full border border-[var(--rule)] focus-within:bg-[var(--surface-subtle)] transition-colors bg-[var(--surface)]">
            {/* Ghost text background overlay */}
            <div 
              className="absolute inset-0 p-3 font-normal text-base pointer-events-none select-none overflow-hidden whitespace-pre flex items-center"
              aria-hidden="true"
            >
              <span className="opacity-0">{tags}</span>
              <span className="opacity-30 italic">{ghostSuffix}</span>
            </div>

            {/* Main Interactive Input */}
            <input 
              type="text" 
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              onKeyDown={handleTagKeyDown}
              className="relative z-10 w-full p-3 bg-transparent outline-none font-normal text-base placeholder:text-[var(--ink-muted)] text-[var(--ink)]" 
              placeholder="Type tag (e.g. Victorian, Horror, Display, Holiday)..." 
            />
          </div>

          {/* Interactive Suggestions Matching Currently Typed Query */}
          {matchingSuggestions.length > 0 && currentTagQuery.length >= 1 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <span className="text-[9px] font-mono uppercase tracking-widest text-[var(--ink-muted)]">Suggestions:</span>
              {matchingSuggestions.map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleAddSingleTag(s)}
                  className="text-[10px] font-mono px-2 py-0.5 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] text-white text-[var(--ink)] cursor-pointer transition-colors"
                >
                  +{s}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* LAYERED FONT SYSTEM CHECKBOX */}
      <div className="p-4 border border-[var(--rule)] bg-[var(--surface-subtle)] flex items-center justify-between">
        <div>
          <label className="font-bold text-xs uppercase tracking-wider text-[var(--ink)] block cursor-pointer" htmlFor="isLayeredCheckboxSubqi">
            Layered Font System
          </label>
          <p className="text-[10px] text-[var(--ink-muted)] mt-0.5">
            Enable chromatic/multi-layer artifact composite stacking in TypeTester.
          </p>
        </div>
        <input 
          id="isLayeredCheckboxSubqi"
          type="checkbox" 
          checked={isLayered} 
          onChange={(e) => setIsLayered(e.target.checked)} 
          className="w-5 h-5 accent-black cursor-pointer"
        />
      </div>

      {/* DEFAULT LAYERED STACKING & COLOR PRESET (Admin Showcase & TypeTester Default) */}
      {isLayered && (existingFontFiles.length + fontFiles.length) >= 2 && (() => {
        const allStyleLabels = [
          ...existingFontFiles.map((f) => String(f || '').split('/').pop()?.replace(/^(?:\d{10,}-|ingest-[a-f0-9-]{36}-)/i, '').replace(/\.[^/.]+$/, '') || String(f)),
          ...fontFiles.map((f) => f.name.replace(/\.[^/.]+$/, '')),
        ];
        const moveStack = (idx: number, dir: -1 | 1) => {
          const target = idx + dir;
          if (target < 0 || target >= defaultLayerStack.length) return;
          const next = [...defaultLayerStack];
          [next[idx], next[target]] = [next[target], next[idx]];
          setDefaultLayerStack(next);
        };
        const addStackLayer = () => {
          const used = new Set(defaultLayerStack.map((s) => s.fontIndex));
          const nextIdx = allStyleLabels.findIndex((_, i) => !used.has(i));
          const darkPalette = ['#f2f0ea', '#4d88ff', '#93c5fd', '#252893', '#c1cafb', '#10096C'];
          const lightPalette = ['#111110', '#0044ff', '#2563eb', '#1e3a8a', '#64748b', '#0f172a'];
          setDefaultLayerStack((prev) => [
            ...prev,
            {
              fontIndex: nextIdx >= 0 ? nextIdx : 0,
              color: darkPalette[prev.length % darkPalette.length],
              lightColor: lightPalette[prev.length % lightPalette.length],
            },
          ]);
        };
        const previewSample = adminPreviewText.trim() || (fontName ? fontName.split(/\s+/).map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : 'Layer Preview');
        const renderOrder = [...defaultLayerStack].reverse();
        return (
          <div className="p-4 border border-[var(--rule)] bg-[var(--surface-subtle)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono-tech font-bold text-xs uppercase tracking-wider text-[var(--ink)] block">
                  Default Layered Stack &amp; Theme Colors (Top → Bottom)
                </span>
                <p className="text-[10px] text-[var(--ink-muted)] mt-0.5">
                  Set exact Dark Mode &amp; Light Mode colors per layer and verify the live composite stack below.
                </p>
              </div>
              <button
                type="button"
                onClick={addStackLayer}
                className="px-3 py-1.5 bg-[var(--accent)] text-[var(--on-accent)] text-[10px] font-mono-tech font-semibold uppercase tracking-wider cursor-pointer hover:bg-[var(--accent-hover)] transition-colors"
              >
                + Add Layer
              </button>
            </div>

            {/* LIVE STACKING PREVIEW (DARK / LIGHT TOGGLE) */}
            {defaultLayerStack.length > 0 && (
              <div className="border border-[var(--rule)] overflow-hidden">
                <div className="px-3 py-2 border-b border-[var(--rule)] bg-[var(--surface)] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAdminPreviewTheme('dark')}
                      className={`px-2.5 py-1 text-[10px] font-mono-tech font-semibold uppercase border cursor-pointer transition-colors ${
                        adminPreviewTheme === 'dark'
                          ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                          : 'bg-[var(--canvas)] text-[var(--ink-muted)] border-[var(--rule)] hover:text-[var(--ink)]'
                      }`}
                    >
                      Dark Mode Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminPreviewTheme('light')}
                      className={`px-2.5 py-1 text-[10px] font-mono-tech font-semibold uppercase border cursor-pointer transition-colors ${
                        adminPreviewTheme === 'light'
                          ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                          : 'bg-[var(--canvas)] text-[var(--ink-muted)] border-[var(--rule)] hover:text-[var(--ink)]'
                      }`}
                    >
                      Light Mode Preview
                    </button>
                  </div>
                  <input
                    type="text"
                    value={adminPreviewText}
                    onChange={(e) => setAdminPreviewText(e.target.value)}
                    placeholder={previewSample}
                    className="h-7 px-2.5 bg-[var(--canvas)] border border-[var(--rule)] text-[11px] font-mono-tech text-[var(--ink)] outline-none w-44"
                  />
                </div>

                <div
                  className="relative w-full min-h-[140px] flex items-center justify-center px-4 py-8 overflow-hidden select-none transition-colors"
                  style={{
                    backgroundColor: adminPreviewTheme === 'dark' ? '#0f0f0e' : '#f4f2ec',
                    backgroundImage: `radial-gradient(${adminPreviewTheme === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(17,17,16,0.14)'} 1.2px, transparent 1.2px)`,
                    backgroundSize: '20px 20px',
                  }}
                >
                  <div className="relative flex items-center justify-center w-full text-center" style={{ fontSize: 'clamp(2.2rem, 5vw, 4.2rem)', minHeight: '1.25em' }}>
                    <span
                      aria-hidden="true"
                      className="invisible block leading-none whitespace-nowrap"
                      style={{ fontFamily: adminLoadedFaces[defaultLayerStack[0]?.fontIndex] ? `"${adminLoadedFaces[defaultLayerStack[0].fontIndex]}", serif` : 'serif' }}
                    >
                      {previewSample}
                    </span>
                    {renderOrder.map((layer, rIdx) => {
                      const col = adminPreviewTheme === 'dark' ? (layer.color || '#f2f0ea') : (layer.lightColor || layer.color || '#111110');
                      const existingFile = layer.fontIndex < existingFontFiles.length ? existingFontFiles[layer.fontIndex] : undefined;
                      const txt = existingFile ? projectDisplayText(previewSample, existingFile) : previewSample;
                      return (
                        <span
                          key={`adm-prev-${layer.fontIndex}-${rIdx}`}
                          className="absolute inset-0 flex items-center justify-center leading-none whitespace-nowrap pointer-events-none"
                          style={{
                            fontFamily: adminLoadedFaces[layer.fontIndex] ? `"${adminLoadedFaces[layer.fontIndex]}", serif` : 'serif',
                            color: col,
                            zIndex: 10 + rIdx,
                          }}
                        >
                          {txt}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {defaultLayerStack.length === 0 ? (
              <p className="text-[11px] font-mono-tech text-[var(--ink-muted)] py-2">
                No custom stack configured yet — click "+ Add Layer" to define exact default stacking order &amp; Dark/Light colors.
              </p>
            ) : (
              <div className="space-y-2">
                {defaultLayerStack.map((item, idx) => (
                  <div
                    key={`stack-${idx}`}
                    draggable
                    onDragStart={() => setDraggedStackIndex(idx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (draggedStackIndex === null || draggedStackIndex === idx) return;
                      setDefaultLayerStack((prev) => {
                        const copy = [...prev];
                        const [moved] = copy.splice(draggedStackIndex, 1);
                        copy.splice(idx, 0, moved);
                        return copy;
                      });
                      setDraggedStackIndex(idx);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDraggedStackIndex(null);
                    }}
                    onDragEnd={() => setDraggedStackIndex(null)}
                    className={`flex flex-wrap items-center justify-between gap-2 p-2.5 border transition-colors ${
                      draggedStackIndex === idx
                        ? 'border-[var(--accent)] bg-[var(--accent)]/10 opacity-80'
                        : 'border-[var(--rule)] bg-[var(--surface)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span
                        className="text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-grab active:cursor-grabbing shrink-0"
                        title="Drag to reorder layer"
                      >
                        <GripVertical size={14} />
                      </span>
                      <span className="font-mono-tech text-[10px] text-[var(--accent)] font-bold w-5 shrink-0">
                        #{idx + 1}
                      </span>
                      <select
                        value={item.fontIndex}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setDefaultLayerStack((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, fontIndex: val } : row))
                          );
                        }}
                        className="h-8 px-2 bg-[var(--canvas)] border border-[var(--rule)] text-[11px] font-mono-tech text-[var(--ink)] min-w-[160px] flex-1"
                      >
                        {allStyleLabels.map((lbl, fIdx) => (
                          <option key={fIdx} value={fIdx}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-2 h-8 border border-[var(--rule)] bg-[var(--canvas)] text-[10px] font-mono-tech text-[var(--ink)] cursor-pointer" title="Color in Dark Mode">
                        <span className="text-[var(--ink-muted)]">DARK</span>
                        <input
                          type="color"
                          value={item.color || '#f2f0ea'}
                          onChange={(e) => {
                            const c = e.target.value;
                            setDefaultLayerStack((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, color: c } : row))
                            );
                          }}
                          className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                        />
                        <span className="uppercase">{item.color}</span>
                      </label>

                      <label className="inline-flex items-center gap-1.5 px-2 h-8 border border-[var(--rule)] bg-[var(--canvas)] text-[10px] font-mono-tech text-[var(--ink)] cursor-pointer" title="Color in Light Mode">
                        <span className="text-[var(--ink-muted)]">LIGHT</span>
                        <input
                          type="color"
                          value={item.lightColor || item.color || '#111110'}
                          onChange={(e) => {
                            const c = e.target.value;
                            setDefaultLayerStack((prev) =>
                              prev.map((row, i) => (i === idx ? { ...row, lightColor: c } : row))
                            );
                          }}
                          className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                        />
                        <span className="uppercase">{item.lightColor || item.color}</span>
                      </label>

                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveStack(idx, -1)}
                        className="w-7 h-8 border border-[var(--rule)] text-xs text-[var(--ink)] disabled:opacity-25 hover:border-[var(--accent)] cursor-pointer"
                        title="Move Up"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === defaultLayerStack.length - 1}
                        onClick={() => moveStack(idx, 1)}
                        className="w-7 h-8 border border-[var(--rule)] text-xs text-[var(--ink)] disabled:opacity-25 hover:border-[var(--accent)] cursor-pointer"
                        title="Move Down"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => setDefaultLayerStack((prev) => prev.filter((_, i) => i !== idx))}
                        className="w-7 h-8 border border-red-500/40 text-xs text-red-400 hover:bg-red-500 hover:text-white cursor-pointer"
                        title="Remove layer"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      <div className="space-y-2">
        <label className="block font-bold text-xs uppercase tracking-wider text-[var(--ink-muted)]">Font Binaries (Multiples .ttf, .otf)</label>
        <div 
          onDragOver={handleDragOver}
          onDrop={(e) => handleDropFiles(e, 'fonts')}
          className="border border-dashed border-[var(--rule)] p-6 text-center hover:bg-[var(--surface-subtle)] transition-colors cursor-pointer group bg-[var(--surface)]"
        >
          <input
            type="file" multiple accept=".ttf,.otf,.woff2" className="hidden" id="fontFiles" 
            onChange={(e) => setFontFiles(prev => [...prev, ...Array.from(e.target.files || [])])}
          />
          <label htmlFor="fontFiles" className="cursor-pointer">
            <Plus className="mx-auto mb-2" />
            <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink-muted)]">Drag & Drop or Click to Add Fonts</p>
          </label>

          {(existingFontFiles.length > 0 || fontFiles.length > 0) && (
            <div className="mt-4 flex flex-wrap gap-2 justify-center">
              {existingFontFiles.map((f, i) => {
                const isPartOfLayer = !isLayered || layerFontIndices.includes(i);
                return (
                  <span 
                    key={`ex-f-${i}`} 
                    className={`border text-[9px] px-2.5 py-1.5 uppercase flex items-center gap-2 transition-all select-none ${primaryFontIndex === i ? 'bg-[var(--ink)] text-[var(--canvas)] border-[var(--rule)]' : 'bg-[var(--surface-subtle)] text-[var(--ink)] border-[var(--rule)]'}`}
                  >
                    <button
                      type="button"
                      onClick={() => setPrimaryFontIndex(i)}
                      className="hover:scale-110 transition-transform"
                      title="Set as Primary Font"
                    >
                      {primaryFontIndex === i ? <span className="text-yellow-400">★</span> : <span className="opacity-30 hover:opacity-100">☆</span>}
                    </button>

                    <span>{String(f || '').split('/').pop()?.replace(/^(?:\d{10,}-|ingest-[a-f0-9-]{36}-)/i, '') || f}</span>

                    {/* Toggle Layer vs Pairing */}
                    {isLayered && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); toggleLayerIndex(i); }}
                        className={`px-2 py-0.5 text-[8px] font-mono font-bold uppercase transition-all border ${
                          isPartOfLayer
                            ? (primaryFontIndex === i
                                ? 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--canvas)]'
                                : 'bg-[var(--ink)] text-[var(--canvas)] border-[var(--rule)]')
                            : (primaryFontIndex === i
                                ? 'bg-transparent text-[var(--canvas)]/80 border-[var(--canvas)]/40 hover:text-[var(--canvas)] hover:border-[var(--canvas)]'
                                : 'bg-[var(--surface)] text-[var(--ink-secondary)] border-[var(--rule)] hover:text-[var(--ink)] hover:border-[var(--ink)]')
                        }`}
                        title={isPartOfLayer ? "Click to set as Pairing" : "Click to include in Layered Stack"}
                      >
                        {isPartOfLayer ? '● LAYER' : '○ PAIRING'}
                      </button>
                    )}

                    <button type="button" onClick={(e) => { e.stopPropagation(); removeExistingFont(i); }} className="text-red-500 font-bold hover:scale-125 transition-transform ml-1">×</button>
                  </span>
                );
              })}

              {fontFiles.map((f, i) => {
                const combinedIdx = existingFontFiles.length + i;
                const isPartOfLayer = !isLayered || layerFontIndices.includes(combinedIdx);
                return (
                  <span 
                    key={`new-f-${i}`} 
                    className={`border text-[9px] px-2.5 py-1.5 uppercase flex items-center gap-2 transition-all select-none ${primaryFontIndex === combinedIdx ? 'bg-[var(--ink)] text-[var(--canvas)] border-[var(--rule)]' : 'bg-[var(--surface-subtle)] text-[var(--ink)] border-[var(--rule)]'}`}
                  >
                    <button
                      type="button"
                      onClick={() => setPrimaryFontIndex(combinedIdx)}
                      className="hover:scale-110 transition-transform"
                      title="Set as Primary Font"
                    >
                      {primaryFontIndex === combinedIdx ? <span className="text-yellow-400">★</span> : <span className="opacity-40 hover:opacity-100">☆</span>}
                    </button>

                    <span>{f.name}</span>

                    {isLayered && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); toggleLayerIndex(combinedIdx); }}
                        className={`px-2 py-0.5 text-[8px] font-mono font-bold uppercase transition-all border ${
                          isPartOfLayer
                            ? (primaryFontIndex === combinedIdx
                                ? 'bg-[var(--canvas)] text-[var(--ink)] border-[var(--canvas)]'
                                : 'bg-[var(--ink)] text-[var(--canvas)] border-[var(--rule)]')
                            : (primaryFontIndex === combinedIdx
                                ? 'bg-transparent text-[var(--canvas)]/80 border-[var(--canvas)]/40 hover:text-[var(--canvas)] hover:border-[var(--canvas)]'
                                : 'bg-[var(--surface)] text-[var(--ink-secondary)] border-[var(--rule)] hover:text-[var(--ink)] hover:border-[var(--ink)]')
                        }`}
                        title={isPartOfLayer ? "Click to set as Pairing" : "Click to include in Layered Stack"}
                      >
                        {isPartOfLayer ? '● LAYER' : '○ PAIRING'}
                      </button>
                    )}

                    <button 
                      type="button" 
                      onClick={(e) => { e.stopPropagation(); setFontFiles(prev => prev.filter((_, idx) => idx !== i)); }} 
                      className="text-red-500 font-bold hover:scale-125 transition-transform ml-1"
                    >
                      ×
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* SINGLE-STYLE PRICING OVERRIDES (AUTO FORMULA + MANUAL EDIT) */}
      {existingFontFiles.length > 1 && (() => {
        const familyBase = Math.max(10, Number(price || 25));
        const calcAutoPrice = (file: string) => {
          const clean = String(file).split('/').pop()?.replace(/^(?:\d{10,}-|ingest-[a-f0-9-]{36}-)/i, '').replace(/\.[^/.]+$/, '') || file;
          const stripped = name
            ? clean.replace(new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[-_\\s]*`, 'i'), '').trim() || clean
            : clean;
          const raw = `${clean} ${stripped}`;
          if (/(\bvar\b|\bvariable\b|\bvf\b|-var\b|_var\b)/i.test(raw)) return familyBase;
          if (/(^|[-_\s])rough/i.test(stripped)) return Math.max(12, Math.round(familyBase * 0.74));
          if (/(shadow|extrude|outline|inline|bevel|shade|3d|inner|layer|deco|fill|engraved|drop|grain|paper|gradient|dual|wall|texture|noise|dust|speckle|distress|grunge|halftone|stamp|scratched|overlay)/i.test(stripped)) return Math.max(10, Math.round(familyBase * 0.48));
          if (/(thin|hairline|extralight|ultralight|light)/i.test(stripped)) return Math.max(10, Math.round(familyBase * 0.48));
          if (/(medium|semibold|demibold|demi)/i.test(stripped)) return Math.max(11, Math.round(familyBase * 0.62));
          if (/(regular|bold|black|heavy|ultra|book|roman|rough|base|solid|italic)/i.test(stripped)) return Math.max(12, Math.round(familyBase * 0.74));
          return Math.max(10, Math.round(familyBase * 0.55));
        };
        return (
          <div className="p-5 border border-[var(--rule)] bg-[var(--surface-subtle)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--rule)] pb-3">
              <div>
                <span className="font-mono-tech font-bold text-xs uppercase tracking-wider text-[var(--ink)] block">
                  Single-Style Pricing (Auto Formula + Manual Override)
                </span>
                <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                  Leave blank to use automatic weight-tiered pricing, or type a custom USD price for any individual style.
                </p>
              </div>
              {Object.keys(singleStylePrices).length > 0 && (
                <button
                  type="button"
                  onClick={() => setSingleStylePrices({})}
                  className="text-[10px] font-mono-tech uppercase px-2.5 py-1 border border-[var(--rule)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  Reset All to Auto
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {existingFontFiles.map((file, idx) => {
                const label = String(file).split('/').pop()?.replace(/^(?:\d{10,}-|ingest-[a-f0-9-]{36}-)/i, '').replace(/\.[^/.]+$/, '') || file;
                const autoVal = calcAutoPrice(file);
                const manualVal = singleStylePrices[file] ?? '';
                return (
                  <div key={`ssp-${idx}`} className="flex items-center justify-between gap-3 p-2.5 border border-[var(--rule)] bg-[var(--surface)]">
                    <div className="min-w-0">
                      <span className="block text-xs font-mono-tech text-[var(--ink)] truncate">{label}</span>
                      <span className="block text-[10px] font-mono-tech text-[var(--ink-muted)]">
                        Auto: ${autoVal} {manualVal ? `· Custom: $${manualVal}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-xs font-mono-tech text-[var(--ink-muted)]">$</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        placeholder={String(autoVal)}
                        value={manualVal}
                        onChange={(e) => {
                          const v = e.target.value;
                          setSingleStylePrices((prev) => {
                            const next = { ...prev };
                            if (v.trim() === '') delete next[file];
                            else next[file] = v;
                            return next;
                          });
                        }}
                        className="w-20 h-8 px-2 bg-[var(--canvas)] border border-[var(--rule)] focus:border-[var(--accent)] text-xs font-mono-tech text-[var(--ink)] outline-none"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* TRIAL FILES (DRAG & DROP + MULTIPLE SUPPORT) */}
      <div className="space-y-2">
        <label className="block font-bold text-xs uppercase tracking-wider text-[var(--ink-muted)]">
          Trial / Demo Files (.otf, .ttf, .woff2, .zip — Multiple Supported)
        </label>
        <div
          onDragOver={handleDragOver}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const dropped = Array.from(e.dataTransfer.files || []);
            if (dropped.length > 0) setTrialFiles((prev) => [...prev, ...dropped]);
          }}
          className="border-2 border-dashed border-[var(--rule)] p-6 text-center hover:bg-[var(--surface-subtle)] transition-colors bg-[var(--surface-subtle)]/50 relative space-y-3"
        >
          <input
            type="file"
            id="trialFilesInput"
            multiple
            accept=".zip,.ttf,.otf,.woff2"
            onChange={(e) => {
              const picked = Array.from(e.target.files || []);
              if (picked.length > 0) setTrialFiles((prev) => [...prev, ...picked]);
              e.target.value = '';
            }}
            className="hidden"
          />
          <label htmlFor="trialFilesInput" className="cursor-pointer block py-2">
            <Plus className="mx-auto mb-2 text-[var(--ink-muted)]" />
            <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink-muted)]">
              Drag &amp; Drop or Click to Add Trial Fonts (Multiple Supported)
            </p>
          </label>
          {(existingTrialFiles.length > 0 || trialFiles.length > 0) && (
            <div className="space-y-1.5 pt-3 border-t border-[var(--rule)] text-left">
              {existingTrialFiles.map((file, idx) => (
                <div key={`ex-trial-${idx}`} className="flex justify-between items-center gap-2 text-[10px] font-mono">
                  <span className="truncate text-[var(--ink)]">
                    EXISTING [{idx + 1}]: {String(file).split('/').pop()?.replace(/^(?:\d{10,}-|ingest-[a-f0-9-]{36}-)/i, '') || file}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteFromR2(file);
                      setExistingTrialFiles((prev) => prev.filter((_, i) => i !== idx));
                    }}
                    className="text-red-500 font-bold hover:underline shrink-0 cursor-pointer"
                  >
                    REMOVE ×
                  </button>
                </div>
              ))}
              {trialFiles.map((file, idx) => (
                <div key={`new-trial-${idx}`} className="flex justify-between items-center gap-2 text-[10px] font-mono">
                  <span className="truncate text-[var(--accent)]">
                    NEW [{idx + 1}]: {file.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTrialFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-red-500 font-bold hover:underline shrink-0 cursor-pointer"
                  >
                    CANCEL ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Google Drive Pre-Zipped Trial Archive (Saves R2 storage & 0 GAS quota) */}
        <div className="p-4 border border-[var(--rule)] bg-[var(--surface-subtle)] space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="trialDriveZipInput" className="font-mono-tech font-bold text-[10px] uppercase tracking-wider text-[var(--ink)]">
              Or Attach Pre-Zipped Trial from Google Drive (.zip — Saves R2, 0 GAS Quota)
            </label>
            {extractedTrialDriveZipId && (
              <span className="px-2 py-0.5 text-[9px] font-mono font-bold uppercase bg-emerald-500/15 text-emerald-500 border border-emerald-500/40">
                Ready · ID {extractedTrialDriveZipId.slice(0, 8)}…
              </span>
            )}
          </div>
          <input
            id="trialDriveZipInput"
            type="text"
            value={trialDriveZipInput}
            onChange={(e) => setTrialDriveZipInput(e.target.value)}
            placeholder="Paste Drive sharing link (Anyone with link) or File ID..."
            className="w-full border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] px-3 py-2 text-xs font-mono outline-none focus:border-[var(--accent)]"
          />
          <p className="text-[10px] text-[var(--ink-muted)] leading-relaxed">
            Upload your ready-made trial <span className="font-mono">.zip</span> (including <span className="font-mono">LICENSE.txt</span>) to Drive with link sharing set to <strong>Anyone with the link</strong>. Downloads stream directly through the Worker without re-zipping, without using R2 storage, and without consuming GAS invocation quota.
          </p>
        </div>
      </div>

      {/* PREVIEW IMAGES */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="block font-bold text-xs uppercase tracking-wider text-[var(--ink-muted)]">Preview Images (Max 20)</label>
          {driveSyncStatus && (
            <span className="text-[10px] font-mono text-emerald-500">{driveSyncStatus}</span>
          )}
        </div>
        <div 
          onDragOver={handleDragOver}
          onDrop={(e) => handleDropFiles(e, 'previews')}
          className="grid grid-cols-4 md:grid-cols-6 gap-2 border border-[var(--rule)] p-4 bg-[var(--surface-subtle)]"
        >
          {Array.isArray(driveResults?.images) && driveResults.images.filter(img => !existingPreviewImages.includes(img.id)).length > 0 && (
             <div className="col-span-full flex justify-between items-center bg-[var(--accent-tint)] p-1 px-2 border border-blue-300">
               <span className="text-[8px] font-bold text-[var(--accent)] uppercase">Drive Images</span>
               <button type="button" onClick={() => handleSelectAllDrive('previews')} className="text-[7px] bg-blue-600 text-white px-2 py-0.5 font-bold uppercase hover:bg-[var(--accent)] transition-colors">Select All</button>
             </div>
          )}

          {Array.isArray(driveResults?.images) && driveResults.images.filter(img => !existingPreviewImages.includes(img.id)).map((img, i) => (
            <div key={`dr-p-${i}`} className="aspect-square bg-[var(--accent-tint)] border border-blue-200 relative group overflow-hidden">
              <img src={img.url} className="w-full h-full object-cover" alt="drive" />
              <button
                type="button"
                onClick={() => setExistingPreviewImages(prev => [...prev, img.id])}
                className="absolute inset-0 bg-blue-600/90 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center font-bold text-[8px]"
              >
                USE DRIVE FILE
              </button>
              <div className="absolute top-0 left-0 bg-blue-600 text-white text-[7px] px-1">DRIVE</div>
            </div>
          ))}

          {existingPreviewImages.map((url, i) => (
            <div 
              key={`ex-p-${i}`} 
              draggable
              onDragStart={() => handleDragStart(i)}
              onDragOver={handleDragOver}
              onDrop={() => handleDrop(i)}
              className={`aspect-square bg-[var(--surface)] border border-[var(--rule)] relative group overflow-hidden cursor-move transition-opacity ${draggedImgIndex === i ? 'opacity-30' : 'opacity-100'}`}
            >
              <img src={`/api/images/${url}${previewCacheBust ? `?v=${previewCacheBust}` : ''}`} className="w-full h-full object-cover" alt="preview" />
              <button 
                type="button" 
                onClick={() => removeExistingPreview(i)}
                className="absolute inset-0 bg-red-600/80 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center font-bold"
              >
                DELETE
              </button>
            </div>
          ))}
          
          {previewImages.map((file, i) => (
            <div key={`new-p-${i}`} className="aspect-square bg-[var(--surface)] border border-[var(--rule)] relative group overflow-hidden">
              <img src={URL.createObjectURL(file)} className="w-full h-full object-cover" alt="preview" />
              <button 
                type="button" 
                onClick={() => setPreviewImages(prev => prev.filter((_, idx) => idx !== i))}
                className="absolute inset-0 bg-red-600/80 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center font-bold"
              >
                REMOVE
              </button>
            </div>
          ))}

          {previewImages.length + existingPreviewImages.length < 20 && (
            <label className="aspect-square border border-dashed border-[var(--rule)] flex items-center justify-center cursor-pointer hover:bg-[var(--surface)] transition-colors">
              <input 
                type="file" multiple accept="image/*" className="hidden" 
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  if (previewImages.length + existingPreviewImages.length + files.length > 20) {
                    alert("Maksimal 20 gambar!");
                    return;
                  }
                  setPreviewImages(prev => [...prev, ...files]);
                }}
              />
              <Plus size={16} />
            </label>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <label className="block font-bold text-xs uppercase tracking-wider text-[var(--ink-muted)]">Description</label>
        <textarea 
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full border border-[var(--rule)] p-4 outline-none h-32 font-normal text-sm focus:border-[var(--accent)]" 
          placeholder="Tell the story of this font..."
        />
      </div>

      <div className="space-y-3 pt-2 border-t border-[var(--rule)]">
        {previewSlug && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--ink-muted)]">
            <span>
              Status: <strong className={isDraft ? 'text-amber-500' : 'text-emerald-500'}>{isDraft ? 'DRAFT (Admin Preview Only)' : 'LIVE (Public)'}</strong>
            </span>
            <a
              href={`/font/${previewSlug}`}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--accent)] hover:underline"
            >
              /font/{previewSlug} ↗
            </a>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={isUploading || uploadMachine.phase === 'searching_drive'}
            onClick={(e) => { setIsDraft(true); handleSaveProduct(e as any, true); }}
            className="w-full border border-[var(--rule)] bg-[var(--surface-subtle)] text-[var(--ink)] p-4 font-bold uppercase tracking-[0.18em] text-xs hover:border-amber-500 hover:text-amber-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex justify-center items-center gap-2 cursor-pointer"
          >
            {isUploading && isDraft ? <><Loader2 className="animate-spin" size={14} /> Saving Draft...</> : (initialData ? "Save as Draft" : "Save as Draft")}
          </button>
          <button
            type="button"
            disabled={isUploading || uploadMachine.phase === 'searching_drive'}
            onClick={(e) => { setIsDraft(false); handleSaveProduct(e as any, false); }}
            className="w-full bg-[var(--ink)] text-[var(--canvas)] p-4 font-bold uppercase tracking-[0.2em] text-xs hover:opacity-90 transition-all disabled:bg-gray-400 disabled:cursor-not-allowed flex justify-center items-center gap-2 cursor-pointer"
          >
            {isUploading && !isDraft ? <><Loader2 className="animate-spin" size={14} /> Publishing...</> : (initialData ? (isDraft ? "Publish Live" : "Update Live Product") : "Save & Publish Live")}
          </button>
        </div>
      </div>
    </form>
  );
};

export default FontUploadForm;
