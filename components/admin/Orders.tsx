import { deliverySender, responseMessage } from '../../lib/adminResponses';
import React, { useState, useEffect, useReducer } from 'react';
import { supabase } from '../../lib/supabase';
import { Search, ChevronLeft, ChevronRight, Download, FileText, ShieldCheck, Mail, Receipt } from 'lucide-react';
import { downloadMachineReducer, initialDownloadMachineState } from '../../lib/machines/downloadMachine';

const GAS_MAP: Record<string, string> = {
  "AKfycbzO1E0IkuoZIdlaM4hRyz1y84VyObjRSJUUuSc2PjQxaTHcz-rJ82cKhUA4KUs3X9c": "subqistudio@gmail.com",
  "AKfycbzgr3nOGCM9QBnaP7BD1MDY-s3uDizcckwYlo2-CkkKo1OxHr_pIjdhvOdlaPOY2tE04Q": "amirsubqisetiaji@gmail.com",
  "AKfycbw9eibNs8cKKMiusDi8aKFp2t2xU_T0gDo_FFlBMM6jZWEiX5ERbR5vF-YlLTM9XlgI": "ameervg@gmail.com"
};

function formatGasSender(sender: string | undefined): string {
  if (!sender) return '';
  if (sender.includes('AKfycbzO') || sender.includes('subqistudio')) return 'subqistudio@gmail.com';
  if (sender.includes('AKfycbzg') || sender.includes('amirsubqi')) return 'amirsubqisetiaji@gmail.com';
  if (sender.includes('AKfycbw9') || sender.includes('ameervg')) return 'ameervg@gmail.com';
  return sender;
}

const MASTER_TIER_LABELS: Record<string, Record<string, string>> = {
  desktop: { solo: '1 USER ONLY', team: 'UP TO 30 USER', studio: 'UP TO 100 USER', enterprise: 'UNLIMITED USER' },
  social_web: { small_50k: '50K VIEWS', medium_500k: '500K VIEWS', large_5m: '2M VIEWS', enterprise_unlimited: 'UNLIMITED VIEWS' },
  logo_branding: { personal: 'PERSONAL BRANDING', solo: '1-10 EMPLOYEES', team: '11-50 EMPLOYEES', studio: '51-250 EMPLOYEES', enterprise: '251+ EMPLOYEES' },
  app: { solo: '1 TITLE', team: 'UP TO 10 TITLES', studio: 'UP TO 50 TITLES', enterprise: 'UNLIMITED TITLES' },
  server: { solo: 'SINGLE', studio: 'UP TO 50 SERVERS', enterprise: 'UNLIMITED' },
  broadcast: { solo: 'REGIONAL', studio: 'NATIONAL', enterprise: 'WORLDWIDE' }
};

const TEXT_DB: Record<string, any> = {
  trial: {
    title: "01. PERSONAL USE ONLY (DEMO)",
    grant: "Permitted exclusively for personal, non-commercial use (e.g. educational assignments, portfolio pieces, or non-profit testing).",
    charSet: "The Demo version is a trial asset and contains a limited glyph set.",
    restrictions: "Commercial utilization, business promotion, or revenue-generating activities are strictly prohibited."
  },
  desktop: "DESKTOP / PRINT: Install on workstations to create static visual content (PNG, JPG, PDF) for digital and print media.",
  social_web: "DIGITAL MEDIA (SOCIAL/WEB): Specifically for digital platforms, including website embedding and social media advertising.",
  logo_branding: "LOGO & BRANDING: Utilize the font as a core element of a visual identity system (Logos, Wordmarks).",
  app: "APP / GAME / EBOOK: Embed font software into mobile applications, software, games, or electronic publications.",
  broadcast: "BROADCAST: For motion graphics, television, cinema, streaming, and video advertisements.",
  server: "SERVER: Install on a server to facilitate automated end-user customization (Web-to-Print).",
  corporate: "CORPORATE ALL-IN-ONE: A comprehensive license covering all categories for an entire organization with no limits on seats or impressions."
};

const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[i] = c;
}

function calculateCRC32(data: Uint8Array): number {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < data.length; i++) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ data[i]) & 0xFF];
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

export function deriveLicenseKey(transactionId?: string): string {
  if (!transactionId) return '';
  const hash = calculateCRC32(new TextEncoder().encode(`${transactionId}-SUBQI`))
    .toString(16)
    .toUpperCase()
    .padStart(8, '0');
  return `SQ-LIC-${hash}`;
}

const Orders = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState(''); // Teks input
  const [searchTerm, setSearchTerm] = useState('');   // Trigger query
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Explicit download lifecycle state machine
  const [downloadMachine, dispatchDownload] = useReducer(downloadMachineReducer, initialDownloadMachineState);
  const downloadingZipTx = (downloadMachine.status === 'preparing' || downloadMachine.status === 'downloading') && downloadMachine.activeTarget?.startsWith('zip:')
    ? downloadMachine.activeTarget.replace('zip:', '')
    : null;
  const downloadingTx = (downloadMachine.status === 'preparing' || downloadMachine.status === 'downloading') && downloadMachine.activeTarget?.startsWith('txt:')
    ? downloadMachine.activeTarget.replace('txt:', '')
    : null;

  const [resendingTx, setResendingTx] = useState<string | null>(null);
  const itemsPerPage = 20;

  const [isExporting, setIsExporting] = useState(false);
  const [isExportingEmails, setIsExportingEmails] = useState(false);

  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      let query = supabase.from('admin_order_view').select('*');
      
      if (searchTerm) {
        const cleanTerm = searchTerm.trim().toUpperCase();
        const isLicenseKeySearch = cleanTerm.includes('SQ-LIC-') || cleanTerm.includes('SQ-') || /^[A-F0-9]{8}$/i.test(cleanTerm);

        if (isLicenseKeySearch) {
          const { data: allTxs } = await supabase.from('admin_order_view').select('transaction_id').limit(2000);
          const matchedTx = allTxs?.find(row => {
            if (!row.transaction_id) return false;
            const lk = deriveLicenseKey(row.transaction_id);
            return lk.includes(cleanTerm) || cleanTerm.includes(lk) || lk.replace(/^SQ-LIC-/, '').includes(cleanTerm);
          })?.transaction_id;

          if (matchedTx) {
            query = query.eq('transaction_id', matchedTx);
          } else {
            query = query.or(`transaction_id.ilike.%${searchTerm}%,buyer_email.ilike.%${searchTerm}%,font_name.ilike.%${searchTerm}%,tier.ilike.%${searchTerm}%,metadata->>license_key.ilike.%${searchTerm}%`);
          }
        } else {
          query = query.or(`transaction_id.ilike.%${searchTerm}%,buyer_email.ilike.%${searchTerm}%,font_name.ilike.%${searchTerm}%,tier.ilike.%${searchTerm}%,metadata->>license_key.ilike.%${searchTerm}%`);
        }
      }

      const { data, error } = await query.order('download_date', { ascending: false });

      if (error) throw error;
      if (!data || data.length === 0) return alert('NO DATA TO EXPORT');

      // Generate CSV Content
      const headers = ['Date', 'Order_ID', 'Email', 'Typeface', 'Type', 'Price', 'Tier', 'Usages'];
      const csvContent = [
        headers.join(','),
        ...data.map(row => [
          new Date(row.download_date).toLocaleDateString(),
          row.transaction_id,
          row.buyer_email || 'N/A',
          `"${row.font_name}"`,
          row.download_type,
          row.metadata?.price_at_purchase || 0,
          row.tier,
          `"${(row.usages || []).join(' | ')}"`
        ].join(','))
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `SALES_REPORT_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("EXPORT_ERROR:", err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportEmails = async () => {
    setIsExportingEmails(true);
    try {
      const fetchColumn = async (table: string, col: string) => {
        const results: string[] = [];
        let from = 0;
        const step = 1000;
        while (true) {
          const { data, error } = await supabase
            .from(table)
            .select(col)
            .range(from, from + step - 1);
          if (error) {
            console.warn(`Query on ${table}.${col} returned:`, error);
            break;
          }
          if (!data || data.length === 0) break;
          for (const row of data as any[]) {
            const raw = row[col];
            if (raw && typeof raw === 'string') {
              const clean = raw.trim().toLowerCase();
              if (clean.includes('@')) {
                results.push(clean);
              }
            }
          }
          if (data.length < step) break;
          from += step;
        }
        return results;
      };

      const [orderBuyerEmails, directBuyerEmails, subEmails] = await Promise.all([
        fetchColumn('admin_order_view', 'buyer_email'),
        fetchColumn('fontbuyer', 'email'),
        fetchColumn('fontsubscribers', 'email')
      ]);

      const subSet = new Set<string>(subEmails);
      const buyerSet = new Set<string>([...orderBuyerEmails, ...directBuyerEmails]);

      if (buyerSet.size === 0 && subSet.size === 0) {
        alert('NO EMAIL DATA FOUND TO EXPORT');
        return;
      }

      // If a buyer also subscribed, place them into subscriber list and exclude from buyer list
      const finalBuyers = Array.from(buyerSet).filter(email => !subSet.has(email)).sort();
      const finalSubscribers = Array.from(subSet).sort();

      const maxRows = Math.max(finalBuyers.length, finalSubscribers.length);
      const csvRows = ['Email Buyer,Email Subscriber'];
      for (let i = 0; i < maxRows; i++) {
        const b = finalBuyers[i] || '';
        const s = finalSubscribers[i] || '';
        csvRows.push(`${b},${s}`);
      }

      const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `AUDIENCE_EMAILS_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error("EXPORT_EMAILS_ERROR:", err);
      alert("Failed to export emails: " + (err.message || 'Unknown error'));
    } finally {
      setIsExportingEmails(false);
    }
  };


  useEffect(() => {
    fetchOrders();
  }, [currentPage, searchTerm]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchTerm(searchInput.trim());
    setCurrentPage(1);
  };

  // --- REWRITE TOTAL UNTUK fetchOrders ---

const fetchOrders = async () => {
    setLoading(true);
    const from = (currentPage - 1) * itemsPerPage;
    const to = from + itemsPerPage - 1;

    try {
      let query = supabase
        .from('admin_order_view')
        .select('*', { count: 'exact' });

      if (searchTerm) {
        const cleanTerm = searchTerm.trim().toUpperCase();
        const isLicenseKeySearch = cleanTerm.includes('SQ-LIC-') || cleanTerm.includes('SQ-') || /^[A-F0-9]{8}$/i.test(cleanTerm);

        if (isLicenseKeySearch) {
          const { data: allTxs } = await supabase.from('admin_order_view').select('transaction_id').limit(2000);
          const matchedTx = allTxs?.find(row => {
            if (!row.transaction_id) return false;
            const lk = deriveLicenseKey(row.transaction_id);
            return lk.includes(cleanTerm) || cleanTerm.includes(lk) || lk.replace(/^SQ-LIC-/, '').includes(cleanTerm);
          })?.transaction_id;

          if (matchedTx) {
            query = query.eq('transaction_id', matchedTx);
          } else {
            query = query.or(`transaction_id.ilike.%${searchTerm}%,buyer_email.ilike.%${searchTerm}%,font_name.ilike.%${searchTerm}%,tier.ilike.%${searchTerm}%,metadata->>license_key.ilike.%${searchTerm}%`);
          }
        } else {
          query = query.or(`transaction_id.ilike.%${searchTerm}%,buyer_email.ilike.%${searchTerm}%,font_name.ilike.%${searchTerm}%,tier.ilike.%${searchTerm}%,metadata->>license_key.ilike.%${searchTerm}%`);
        }
      }

      const { data, error, count } = await query
        .order('download_date', { ascending: false })
        .range(from, to);

      if (error) {
        console.error("SUPABASE_QUERY_ERROR:", error.message);
        setOrders([]);
        setTotalCount(0);
      } else {
        // RE-MAPPING: Mengembalikan struktur data agar sesuai dengan komponen Tabel (fontbuyer & fonts)
        const formattedData = data?.map(item => ({
          ...item,
          fontbuyer: { email: item.buyer_email },
          fonts: { name: item.font_name }
        }));
        setOrders(formattedData || []);
        setTotalCount(count || 0);
      }
    } catch (err) {
      console.error("SYSTEM_FETCH_ERROR:", err);
    } finally {
      setLoading(false);
    }
  };

  const totalPages = Math.ceil(totalCount / itemsPerPage);

  const handleDownloadLicenseTxt = async (order: any) => {
    if (downloadMachine.status === 'preparing' || downloadMachine.status === 'downloading') return;
    dispatchDownload({ type: 'START_DOWNLOAD', target: `txt:${order.transaction_id}` });
    try {
      let buyerName = 'N/A';
      let buyerAddress = 'N/A';
      let buyerEmail = order.fontbuyer?.email || order.buyer_email || 'N/A';

      // 1. Ambil detail fontbuyer untuk mengisi LICENSE.txt resmi
      const { data: historyRows } = await supabase
        .from('font_history')
        .select(`
          fontbuyer (
            full_name,
            address,
            email
          )
        `)
        .eq('transaction_id', order.transaction_id)
        .limit(1);

      if (historyRows && historyRows.length > 0 && historyRows[0].fontbuyer) {
        const buyer = historyRows[0].fontbuyer as any;
        if (buyer.full_name) buyerName = buyer.full_name;
        if (buyer.address) buyerAddress = buyer.address;
        if (buyer.email) buyerEmail = buyer.email;
      } else if (buyerEmail && buyerEmail !== 'N/A') {
        const { data: directBuyer } = await supabase
          .from('fontbuyer')
          .select('full_name, address, email')
          .eq('email', buyerEmail)
          .maybeSingle();

        if (directBuyer) {
          if (directBuyer.full_name) buyerName = directBuyer.full_name;
          if (directBuyer.address) buyerAddress = directBuyer.address;
          if (directBuyer.email) buyerEmail = directBuyer.email;
        }
      }

      const isTrial = (order.download_type || '').toLowerCase() === 'trial' || (order.download_type || '').toLowerCase() === 'demo';
      const rawTier = (order.tier || 'solo').toLowerCase();
      const usages: string[] = isTrial ? ['trial'] : (order.usages && order.usages.length > 0 ? order.usages : ['desktop']);
      const issueDate = order.download_date ? new Date(order.download_date).toLocaleDateString() : new Date().toLocaleDateString();
      const fontDisplayName = order.fonts?.name || order.font_name || 'Subqi Font';

      // 2. Susun isi LICENSE.txt sesuai protokol resmi Subqi Studio
      let licenseBody = `SUBQI STUDIO — OFFICIAL LICENSE CERTIFICATE\n`;
      licenseBody += `========================================================================\n`;
      licenseBody += `ORDER ID       : ${order.transaction_id || 'N/A'}\n`;
      licenseBody += `LICENSE HOLDER : ${buyerEmail}\n`;
      licenseBody += `LICENSEE NAME  : ${buyerName}\n`;
      licenseBody += `ADDRESS        : ${buyerAddress}\n`;
      licenseBody += `ISSUE DATE     : ${issueDate}\n`;
      licenseBody += `ASSET NAME     : ${fontDisplayName}\n`;
      licenseBody += `------------------------------------------------------------------------\n\n`;

      licenseBody += `LICENSED USAGE TERMS:\n\n`;
      usages.forEach((u: string, i: number) => {
        if (isTrial) {
          licenseBody += `${i + 1}. ${TEXT_DB.trial.title}:\n`;
          licenseBody += `${TEXT_DB.trial.grant}\n\n`;
          licenseBody += `CHARACTER SET: ${TEXT_DB.trial.charSet}\n\n`;
          licenseBody += `RESTRICTIONS: ${TEXT_DB.trial.restrictions}\n\n`;
        } else {
          const specificLabel = MASTER_TIER_LABELS[u]?.[rawTier] || rawTier.toUpperCase();
          const title = `${u.replace('_', ' & ').toUpperCase()} LICENSE: ( ${specificLabel} )`;
          licenseBody += `${i + 1}. ${title}\n`;
          licenseBody += `${TEXT_DB[u] || TEXT_DB.desktop}\n\n`;
        }
      });

      licenseBody += `GENERAL RULES:\n`;
      licenseBody += `1. This license is non-transferable and belongs strictly to the buyer.\n`;
      licenseBody += `2. You may not sell, rent, sublicense, or redistribute the font files.\n`;
      licenseBody += `3. The font software remains the sole property of Subqi Studio.\n\n`;

      if (!isTrial) {
        licenseBody += `FONT CANVAS ACCESS (USER VAULT PERKS):\n`;
        licenseBody += `Your commercial license unlocks VIP access to our Font Canvas design suite:\n`;
        licenseBody += `• Portal Link : https://canvas.subqi.com\n`;
        licenseBody += `• Username    : ${buyerEmail}\n`;
        licenseBody += `• Order ID    : ${order.transaction_id || 'N/A'} (Use as Password)\n`;
        licenseBody += `PERKS INCLUDED:\n`;
        licenseBody += `- Instant Unlock : All fonts you purchased are automatically unlocked in Canvas.\n`;
        licenseBody += `- Free Extras    : Enjoy free access to all font extras, ornaments & exclusive dingbats catalog-wide.\n`;
        licenseBody += `- Pro Features   : All creator features unlocked (Export, Save, Import & more).\n\n`;
      }

      licenseBody += `FULL DIGITAL RECEIPT:\n${window.location.origin}/user/receipt/${order.transaction_id} *LOGIN FIRST TO ACCESS*\n`;

      // 3. Trigger download .txt
      const blob = new Blob([licenseBody.trim()], { type: 'text/plain;charset=utf-8;' });
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      const cleanFont = fontDisplayName.replace(/\s+/g, '_');
      link.download = `LICENSE_${cleanFont}_${order.transaction_id?.slice(0, 10)}.txt`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(downloadUrl);
      dispatchDownload({ type: 'DOWNLOAD_SUCCESS' });
    } catch (err: any) {
      dispatchDownload({ type: 'DOWNLOAD_ERROR', message: err.message });
      console.error("LICENSE_DOWNLOAD_ERROR:", err);
      alert("Failed to generate license .txt: " + err.message);
    }
  };

  const handleDownloadPackageZip = async (order: any) => {
    if (downloadMachine.status === 'preparing' || downloadMachine.status === 'downloading') return;
    dispatchDownload({ type: 'START_DOWNLOAD', target: `zip:${order.transaction_id}` });
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        dispatchDownload({ type: 'RESET' });
        return alert("Session expired. Please login again.");
      }

      // Cari file font target (prioritaskan selected_style_file untuk order eceran)
      const isTrialOrder = order.download_type === 'trial' || (order.tier || '').toLowerCase().includes('demo');
      const singleStyleFile = !isTrialOrder && order.metadata?.is_single_style ? order.metadata?.selected_style_file : null;
      let targetFile = isTrialOrder ? null : (singleStyleFile || order.font_file);
      if (!targetFile && order.font_id) {
        const { data: fontRow } = await supabase
          .from('fonts')
          .select('font_files, trial_file_url')
          .eq('id', order.font_id)
          .maybeSingle();

        if (fontRow) {
          const files = isTrialOrder
            ? (fontRow.trial_file_url ? [fontRow.trial_file_url] : [])
            : (Array.isArray(fontRow.font_files) && fontRow.font_files.length > 0
                ? fontRow.font_files
                : (fontRow.trial_file_url ? [fontRow.trial_file_url] : []));
          targetFile = files[0];
        }
      }

      if (!targetFile && order.font_name) {
        const { data: fontRow } = await supabase
          .from('fonts')
          .select('font_files, trial_file_url')
          .ilike('name', order.font_name)
          .maybeSingle();

        if (fontRow) {
          const files = isTrialOrder
            ? (fontRow.trial_file_url ? [fontRow.trial_file_url] : [])
            : (Array.isArray(fontRow.font_files) && fontRow.font_files.length > 0
                ? fontRow.font_files
                : (fontRow.trial_file_url ? [fontRow.trial_file_url] : []));
          targetFile = files[0];
        }
      }

      if (!targetFile) {
        dispatchDownload({ type: 'RESET' });
        return alert(isTrialOrder ? "Dedicated trial font file not found for this font." : "Font files not found for this order.");
      }

      const downloadType = isTrialOrder ? 'trial' : (order.download_type || 'commercial');
      const res = await fetch(`/api/download-zip?file=${encodeURIComponent(targetFile)}&order=${encodeURIComponent(order.transaction_id)}&type=${downloadType}`, {
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to generate package zip.`);

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;

      const contentDisposition = res.headers.get('Content-Disposition');
      let downloadName = `${(order.font_name || 'Font').replace(/\s+/g, '_')}_${order.transaction_id?.slice(0, 10)}.zip`;
      if (contentDisposition && contentDisposition.includes('filename=')) {
        downloadName = contentDisposition.split('filename=')[1].split(';')[0].replace(/["']/g, '').trim();
      }

      a.download = downloadName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
      dispatchDownload({ type: 'DOWNLOAD_SUCCESS' });
    } catch (err: any) {
      dispatchDownload({ type: 'DOWNLOAD_ERROR', message: err.message });
      console.error("ZIP_DOWNLOAD_ERROR:", err);
      alert("DOWNLOAD_ERROR: " + err.message);
    }
  };

  const handleResendOrderEmail = async (order: any) => {
    const targetEmail = order.fontbuyer?.email;
    if (!targetEmail) {
      return alert("Buyer email is missing for this order.");
    }

    if (!window.confirm(`Send / resend order delivery email to ${targetEmail} for Order #${order.transaction_id}?`)) {
      return;
    }

    setResendingTx(order.transaction_id);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return alert("Session expired. Please login again.");

      const res = await fetch('/api/admin/resend-order-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ orderId: order.transaction_id })
      });

      const json = await res.json();
      if (!res.ok) throw new Error(responseMessage(json, `HTTP ${res.status}`));
      const sender = deliverySender(json);

      // Optimistically update order metadata in local state
      setOrders(prev => prev.map(o => {
        if (o.transaction_id === order.transaction_id) {
          return {
            ...o,
            metadata: {
              ...o.metadata,
              email_sent: true,
              email_sent_at: new Date().toISOString(),
              email_sent_by: sender
            }
          };
        }
        return o;
      }));

      alert(`Order email successfully dispatched via: ${sender || 'System Default'}`);
    } catch (err: any) {
      console.error("RESEND_ORDER_EMAIL_ERROR:", err);
      alert("Failed to send order email: " + err.message);
    } finally {
      setResendingTx(null);
    }
  };

  return (
    <div className="space-y-8 font-mono uppercase selection:bg-black selection:text-white">
      {/* HEADER & SEARCH */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <h2 className="text-4xl font-normal tracking-tight italic">Sales_History</h2>
          <p className="text-xs font-bold text-[var(--ink-muted)] mt-1 tracking-wider">Monitor transactions & licenses</p>
        </div>
        
        <div className="flex items-center gap-4 w-full md:w-auto">
          <button 
            onClick={handleExportCSV}
            disabled={isExporting || loading}
            className="flex items-center gap-2 bg-[var(--ink)] text-[var(--canvas)] px-6 py-3 text-[10px] font-semibold hover:bg-[var(--accent)] disabled:opacity-50 transition-all uppercase cursor-pointer"
          >
            <Download size={14} />
            {isExporting ? 'EXPORTING...' : 'EXPORT_CSV'}
          </button>

          <button 
            onClick={handleExportEmails}
            disabled={isExportingEmails || loading}
            className="flex items-center gap-2 bg-[var(--ink)] text-[var(--canvas)] px-6 py-3 text-[10px] font-semibold hover:bg-[var(--accent)] disabled:opacity-50 transition-all uppercase cursor-pointer"
          >
            <Mail size={14} />
            {isExportingEmails ? 'EXPORTING...' : 'EXPORT_EMAILS'}
          </button>

          <form onSubmit={handleSearchSubmit} className="relative w-full md:w-auto">
            <input 
              type="text" 
              placeholder="SEARCH ID/EMAIL/FONT/LICENSE..." 
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="bg-[var(--surface)] border border-[var(--rule)] px-10 py-3 text-xs font-bold outline-none focus:border-[var(--accent)] w-full md:w-80 uppercase"
            />
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" size={16} />
            {searchInput && (
              <button type="button" onClick={() => { setSearchInput(''); setSearchTerm(''); }} className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold hover:underline">CLEAR</button>
            )}
          </form>
        </div>
      </div>

      {searchTerm && searchTerm.toUpperCase().includes('SPEC-W01') && (
        <div className="mb-6 p-4 border border-[var(--rule)] bg-amber-500/10 text-xs font-bold text-[var(--ink)] flex items-center justify-between uppercase">
          <span>⚠️ {searchTerm.toUpperCase()}: Web Specimen Tag (TypeTester Engine Asset). This build tag is generated for live online testing and is not associated with any commercial purchase order.</span>
        </div>
      )}

      {/* TABLE */}
      <div className="border border-[var(--rule)] bg-[var(--surface)] overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[1000px]">
          <thead>
            <tr className="border-b border-[var(--rule)] bg-[var(--surface-subtle)] text-[10px] font-semibold tracking-widest text-[var(--ink-muted)]">
              <th className="p-4">Date</th>
              <th className="p-4">Order_&_License_Ref</th>
              <th className="p-4">Buyer_Email</th>
              <th className="p-4">Typeface</th>
              <th className="p-4 text-center">Price</th>
              <th className="p-4 text-center">Type</th>
              <th className="p-4 text-center">License_Certificate</th>
              <th className="p-4 text-center">Email_Delivery</th>
              <th className="p-4">Tier_&_Reach</th>
              <th className="p-4">Usage_Terms</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} className="p-20 text-center animate-pulse font-bold">FETCHING_SALES_DATA...</td></tr>
            ) : orders.length === 0 ? (
              <tr><td colSpan={10} className="p-20 text-center opacity-30 font-bold">NO_RESULTS_FOUND_FOR: "{searchTerm}"</td></tr>
            ) : orders.map((order) => (
              <tr key={order.id} className="border-b border-[var(--rule)] hover:bg-[var(--accent-tint)] transition-colors">
                <td className="p-4 text-[11px] font-bold">{new Date(order.download_date).toLocaleDateString()}</td>
                <td className="p-4">
                  <div className="flex flex-col gap-1">
                    <span className="bg-[var(--ink)] text-[var(--canvas)] px-2 py-0.5 text-[10px] font-bold w-fit">{order.transaction_id}</span>
                    <span className="text-[9px] font-bold text-[var(--accent)] tracking-tight" title="Stealth Font License Key">
                      {deriveLicenseKey(order.transaction_id)}
                    </span>
                  </div>
                </td>
                <td className="p-4 text-[10px] font-bold lowercase">{order.fontbuyer?.email || 'N/A'}</td>
                <td className="p-4 font-semibold text-sm italic">{order.fonts?.name || 'UNKNOWN'}</td>
                <td className="p-4 text-center font-semibold text-sm">${order.metadata?.price_at_purchase ?? (order.download_type === 'trial' ? '0' : 'N/A')}</td>
                <td className="p-4 text-center">
                  <span className={`px-2 py-1 text-[9px] font-semibold border border-[var(--rule)] ${order.download_type === 'trial' ? 'bg-[var(--accent)] !text-[var(--on-accent)] !text-[var(--on-accent)]' : 'bg-emerald-500/100 text-white'}`}>
                    {order.download_type?.toUpperCase() || 'N/A'}
                  </span>
                </td>
                <td className="p-4 text-center">
                  <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                    <button 
                      onClick={() => handleDownloadPackageZip(order)}
                      disabled={downloadingZipTx === order.transaction_id}
                      title="Download Buyer Package (.zip)"
                      className="px-2.5 py-1 border border-[var(--rule)] bg-[var(--ink)] text-[var(--canvas)] hover:bg-[var(--accent)] hover:text-[var(--ink)] text-[9px] font-semibold tracking-wider transition-all flex items-center gap-1 group disabled:opacity-40"
                    >
                      <Download size={12} />
                      <span>{downloadingZipTx === order.transaction_id ? '...' : '.ZIP'}</span>
                    </button>
                    <button 
                      onClick={() => handleDownloadLicenseTxt(order)}
                      disabled={downloadingTx === order.transaction_id}
                      title="Download License (.txt)"
                      className="px-2.5 py-1 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-white text-[9px] font-semibold tracking-wider transition-all flex items-center gap-1 group disabled:opacity-40"
                    >
                      <FileText size={12} />
                      <span>{downloadingTx === order.transaction_id ? '...' : '.TXT'}</span>
                    </button>
                    <a 
                      href={`/user/receipt/${order.transaction_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="View Web License Certificate"
                      className="px-2.5 py-1 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] text-white text-[var(--ink)] text-[9px] font-semibold tracking-wider transition-all flex items-center gap-1 group"
                    >
                      <ShieldCheck size={12} />
                      <span>VIEW</span>
                    </a>
                    <a 
                      href={`/user/invoice/${order.transaction_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="View / Download Invoice PDF"
                      className="px-2.5 py-1 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--ink)] hover:text-[var(--canvas)] text-[var(--ink)] text-[9px] font-semibold tracking-wider transition-all flex items-center gap-1 group"
                    >
                      <Receipt size={12} />
                      <span>INV</span>
                    </a>
                  </div>
                </td>
                <td className="p-4 text-center">
                  <div className="flex flex-col items-center justify-center gap-1">
                    <span className={`px-2 py-0.5 text-[9px] font-semibold border border-[var(--rule)] ${ order.metadata?.email_sent ? 'bg-emerald-500/100 text-white' : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)]' }`}>
                      {order.metadata?.email_sent ? 'SENT' : 'PENDING'}
                    </span>
                    {order.metadata?.email_sent_by && (() => {
                      const cleanSender = formatGasSender(order.metadata.email_sent_by);
                      return (
                        <span 
                          className="text-[8px] font-mono lowercase text-[var(--ink-muted)] max-w-[130px] truncate"
                          title={cleanSender}
                        >
                          {cleanSender}
                        </span>
                      );
                    })()}
                    <button
                      onClick={() => handleResendOrderEmail(order)}
                      disabled={resendingTx === order.transaction_id}
                      title="Dispatch / Resend order email"
                      className="mt-0.5 px-2 py-0.5 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-white text-[8px] font-semibold tracking-wider transition-all flex items-center gap-1 group disabled:opacity-40"
                    >
                      <Mail size={10} />
                      <span>{resendingTx === order.transaction_id ? 'SENDING...' : (order.metadata?.email_sent ? 'RESEND' : 'SEND')}</span>
                    </button>
                  </div>
                </td>
                <td className="p-4">
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-semibold">{order.tier || 'SOLO'}</span>
                    {order.metadata?.mpv && <span className="text-[9px] bg-[var(--ink)] text-[var(--canvas)] px-1 w-fit font-bold italic">{order.metadata.mpv} MPV_REACH</span>}
                  </div>
                </td>
                <td className="p-4">
                  <div className="flex flex-wrap gap-1">
                    {order.usages?.map((u: string) => (
                      <span key={u} className="text-[9px] bg-[var(--surface-subtle)] border border-[var(--rule)] px-1 font-bold uppercase">{u.replace('_', ' ')}</span>
                    )) || <span className="text-[9px] opacity-30 italic">NO_DATA</span>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* PAGINATION */}
      {totalPages > 1 && !loading && (
        <div className="flex justify-center items-center gap-4 mt-8">
          <button disabled={currentPage === 1} onClick={() => setCurrentPage(prev => prev - 1)} className="p-2 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-white disabled:opacity-20"><ChevronLeft size={20} /></button>
          <span className="font-semibold text-xs tracking-widest">Page {currentPage} of {totalPages}</span>
          <button disabled={currentPage === totalPages} onClick={() => setCurrentPage(prev => prev + 1)} className="p-2 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-white disabled:opacity-20"><ChevronRight size={20} /></button>
        </div>
      )}
    </div>
  );
};

export default Orders;
