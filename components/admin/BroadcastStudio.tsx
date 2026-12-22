/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { isRecord, readBatchResult, readBroadcastSummary, responseMessage } from '../../lib/adminResponses';
import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { getActiveStorePromo } from '../../utils/promoSchedule';
import { 
  Send, Megaphone, Users, ShieldAlert, Sparkles, CheckCircle2, 
  AlertCircle, RefreshCw, Eye, History, Clock, ArrowRight, 
  Tag, HelpCircle, Layers, Mail, Check, Search, Upload, Image as ImageIcon, X,
  Plus, Trash2, ChevronUp, ChevronDown, Type, AlignLeft, ExternalLink,
  Calculator, Calendar, Ticket, UserCheck
} from 'lucide-react';

export interface BroadcastBlock {
  id: string;
  type: 'heading' | 'text' | 'button' | 'image' | 'coupon';
  dealKind?: 'coupon' | 'promotion';
  promoId?: string;
  promoName?: string;
  promoDiscount?: number;
  promoEndDate?: string;
  promoTarget?: 'global' | 'bundle';
  title?: string;
  subtitle?: string;
  text?: string;
  buttonText?: string;
  buttonUrl?: string;
  imageUrl?: string;
  imageCaption?: string;
  couponCode?: string;
  couponDiscount?: number;
  couponEndDate?: string;
  couponMaxUses?: number;
  couponUrgencyText?: string;
}

interface GasAccount {
  email: string;
  url: string;
  remaining: number;
  limit: number;
  isOnline: boolean;
}

interface Campaign {
  id: string;
  title?: string;
  subject: string;
  preset?: string;
  audience: string;
  templateData: any;
  totalTarget?: number;
  remainingCount?: number;
  sentEmails: string[];
  sentLogs?: Array<{
    email: string;
    gas: string;
    sent_at: string;
    status: string;
  }>;
  status: 'in_progress' | 'completed';
  created_at: string;
  last_batch_at?: string;
}

function isCampaign(value: unknown): value is Campaign {
  if (!isRecord(value)) return false;
  return typeof value.id === 'string' && typeof value.subject === 'string' &&
    typeof value.audience === 'string' && typeof value.created_at === 'string' &&
    (value.title == null || typeof value.title === 'string') &&
    (value.preset == null || typeof value.preset === 'string') &&
    (value.totalTarget == null || typeof value.totalTarget === 'number') &&
    (value.last_batch_at == null || typeof value.last_batch_at === 'string') &&
    (value.remainingCount == null || typeof value.remainingCount === 'number') &&
    (value.status === 'completed' || value.status === 'in_progress') &&
    Array.isArray(value.sentEmails) && value.sentEmails.every(email => typeof email === 'string') &&
    (value.sentLogs == null || (Array.isArray(value.sentLogs) && value.sentLogs.every(log =>
      isRecord(log) && typeof log.email === 'string' && typeof log.gas === 'string' &&
      typeof log.sent_at === 'string' && typeof log.status === 'string'
    )));
}

const PRESETS = [
  {
    id: 'new_release',
    name: 'New Typeface Release',
    subject: 'NEW RELEASE: [FONT_NAME] by Subqi Studio',
    title: 'NEW TYPEFACE RELEASE: [FONT_NAME]',
    subtitle: 'Contemporary Display & Editorial Typeface System',
    bodyText: 'We are excited to introduce our latest typeface release, [FONT_NAME]. Crafted with precision geometry, extensive OpenType features, expressive stylistic alternates, and variable axes ready for high-impact visual identity projects.',
    buttonText: 'TEST & BUY LICENSE',
    buttonUrl: 'https://subqi.com/fonts',
    couponCode: ''
  },
  {
    id: 'update_typeface',
    name: 'Update Typeface (Specimen Upgrade)',
    subject: 'TYPEFACE UPDATE: [FONT_NAME] v2.0 is Here',
    title: 'TYPEFACE UPDATE: [FONT_NAME]',
    subtitle: 'Expanded Glyph Set, Kerning Refinements & Bug Fixes',
    bodyText: 'We have released an important update for [FONT_NAME]. This update includes refined kerning pairs, expanded language support, new stylistic ligatures, and structural outline optimizations for enhanced display rendering.',
    buttonText: 'EXPLORE UPDATE',
    buttonUrl: 'https://subqi.com/fonts',
    couponCode: ''
  },
  {
    id: 'new_feature',
    name: 'New Product / Canvas Launch',
    subject: 'Introducing FontCanvas — Next-Gen Typography Workspace',
    title: 'INTRODUCING FONTCANVAS',
    subtitle: 'Real-Time Typographic Layout & Composition Suite',
    bodyText: 'Explore, compose, and test fonts in a live interactive design workspace. FontCanvas brings advanced vector manipulation, chromatic layer stacking, and high-res asset generation directly to your browser.',
    buttonText: 'LAUNCH FONTCANVAS',
    buttonUrl: 'https://subqi.com/canvas',
    couponCode: ''
  },
  {
    id: 'maintenance',
    name: 'Scheduled Maintenance Notice',
    subject: 'Notice: Scheduled Studio Infrastructure Maintenance',
    title: 'SCHEDULED MAINTENANCE NOTICE',
    subtitle: 'Edge Network & Delivery Upgrades',
    bodyText: 'Subqi digital storefront and licensing endpoints will undergo brief scheduled maintenance to optimize edge caching and global font delivery performance. Services will resume shortly.',
    buttonText: 'CHECK STATUS',
    buttonUrl: 'https://subqi.com',
    couponCode: ''
  },
  {
    id: 'back_live',
    name: 'We Are Back Online!',
    subject: 'Subqi Studio is Live & Fully Operational',
    title: 'WE ARE BACK ONLINE',
    subtitle: 'System Upgrades Successfully Deployed',
    bodyText: 'Our scheduled infrastructure upgrades are complete. All services, type testers, downloads, and FontCanvas are live with maximum edge speed worldwide. Thank you for your patience.',
    buttonText: 'EXPLORE FOUNDRY',
    buttonUrl: 'https://subqi.com/fonts',
    couponCode: ''
  },
  {
    id: 'new_coupon',
    name: 'Exclusive Coupon / Private Buyer Deal',
    subject: 'Exclusive [DISCOUNT]% Off Privilege — [BUYER_NAME]',
    title: 'EXCLUSIVE CLIENT PRIVILEGE',
    subtitle: 'Private Typographic License Voucher',
    bodyText: 'Dear [BUYER_NAME],\n\nThank you for your interest in our typeface library. As negotiated, we are pleased to grant you an exclusive [DISCOUNT]% discount privilege on your upcoming font licensing purchase.\n\nPlease apply your personal voucher code at checkout to claim this special rate.',
    buttonText: 'CLAIM PRIVILEGE & BROWSE FONTS',
    buttonUrl: 'https://subqi.com/fonts',
    couponCode: 'VIP25OFF'
  },
  {
    id: 'new_promotion',
    name: 'Seasonal Promotion / Event Sale (Site-wide Discount)',
    subject: '[EVENT_NAME] Celebration: Up to [DISCOUNT]% Off Site-Wide',
    title: '[EVENT_NAME] SPECIAL SALE',
    subtitle: 'Store-Wide Price Reduction Across All Fonts',
    bodyText: 'To celebrate [EVENT_NAME], we are offering a limited-time site-wide holiday promotion. All font licenses and family bundles are automatically discounted — no coupon code required.\n\nElevate your visual identity projects with our latest typographic specimens.',
    buttonText: 'EXPLORE [EVENT_NAME] DEALS',
    buttonUrl: 'https://subqi.com/fonts',
    couponCode: ''
  },
  {
    id: 'custom',
    name: 'Custom Announcement',
    subject: 'An Update from Subqi Studio',
    title: 'FOUNDRY ANNOUNCEMENT',
    subtitle: 'News, Design Notes & Exclusive Privileges',
    bodyText: 'Hello,\n\nHere are the latest design developments, catalog additions, and curated typographic insights from Subqi Studio.',
    buttonText: 'VIEW CATALOG',
    buttonUrl: 'https://subqi.com',
    couponCode: ''
  }
];

export const getDefaultPresetBlocks = (
  presetId: string,
  fontName = '',
  buyerName = '',
  eventName = '',
  discount = ''
): BroadcastBlock[] => {
  const fName = fontName || '[FONT_NAME]';
  const bName = buyerName || '[BUYER_NAME]';
  const eName = eventName || '[EVENT_NAME]';
  const disc = discount || '25';

  switch (presetId) {
    case 'new_release':
      return [
        {
          id: `blk_head_${Date.now()}_1`,
          type: 'heading',
          title: `NEW TYPEFACE RELEASE: ${fName}`,
          subtitle: 'Contemporary Display & Editorial Typeface System'
        },
        {
          id: `blk_text_${Date.now()}_2`,
          type: 'text',
          text: `We are excited to introduce our latest typeface release, ${fName}. Crafted with precision geometry, extensive OpenType features, expressive stylistic alternates, and variable axes ready for high-impact visual identity projects.`
        },
        {
          id: `blk_btn_${Date.now()}_3`,
          type: 'button',
          buttonText: 'TEST & BUY LICENSE',
          buttonUrl: 'https://subqi.com/fonts'
        }
      ];

    case 'update_typeface':
      return [
        {
          id: `blk_head_${Date.now()}_1`,
          type: 'heading',
          title: `TYPEFACE UPDATE: ${fName}`,
          subtitle: 'Expanded Glyph Set, Kerning Refinements & Bug Fixes'
        },
        {
          id: `blk_text_${Date.now()}_2`,
          type: 'text',
          text: `We have released an important update for ${fName}. This update includes refined kerning pairs, expanded language support, new stylistic ligatures, and structural outline optimizations for enhanced display rendering.`
        },
        {
          id: `blk_btn_${Date.now()}_3`,
          type: 'button',
          buttonText: 'EXPLORE UPDATE',
          buttonUrl: 'https://subqi.com/fonts'
        }
      ];

    case 'new_feature':
      return [
        {
          id: `blk_head_${Date.now()}_1`,
          type: 'heading',
          title: 'INTRODUCING FONTCANVAS',
          subtitle: 'Real-Time Typographic Layout & Composition Suite'
        },
        {
          id: `blk_text_${Date.now()}_2`,
          type: 'text',
          text: 'Explore, compose, and test fonts in a live interactive design workspace. FontCanvas brings advanced vector manipulation, chromatic layer stacking, and high-res asset generation directly to your browser.'
        },
        {
          id: `blk_btn_${Date.now()}_3`,
          type: 'button',
          buttonText: 'LAUNCH FONTCANVAS',
          buttonUrl: 'https://subqi.com/canvas'
        }
      ];

    case 'maintenance':
      return [
        {
          id: `blk_head_${Date.now()}_1`,
          type: 'heading',
          title: 'SCHEDULED MAINTENANCE NOTICE',
          subtitle: 'Edge Network & Delivery Upgrades'
        },
        {
          id: `blk_text_${Date.now()}_2`,
          type: 'text',
          text: 'Subqi digital storefront and licensing endpoints will undergo brief scheduled maintenance to optimize edge caching and global font delivery performance. Services will resume shortly.'
        },
        {
          id: `blk_btn_${Date.now()}_3`,
          type: 'button',
          buttonText: 'CHECK STATUS',
          buttonUrl: 'https://subqi.com'
        }
      ];

    case 'back_live':
      return [
        {
          id: `blk_head_${Date.now()}_1`,
          type: 'heading',
          title: 'WE ARE BACK ONLINE',
          subtitle: 'System Upgrades Successfully Deployed'
        },
        {
          id: `blk_text_${Date.now()}_2`,
          type: 'text',
          text: 'Our scheduled infrastructure upgrades are complete. All services, type testers, downloads, and FontCanvas are live with maximum edge speed worldwide. Thank you for your patience.'
        },
        {
          id: `blk_btn_${Date.now()}_3`,
          type: 'button',
          buttonText: 'EXPLORE FOUNDRY',
          buttonUrl: 'https://subqi.com/fonts'
        }
      ];

    case 'new_coupon':
      return [
        {
          id: `blk_head_${Date.now()}_1`,
          type: 'heading',
          title: 'EXCLUSIVE CLIENT PRIVILEGE',
          subtitle: 'Private Typographic License Voucher'
        },
        {
          id: `blk_text_${Date.now()}_2`,
          type: 'text',
          text: `Dear ${bName},\n\nThank you for your interest in our typeface library. As negotiated, we are pleased to grant you an exclusive ${disc}% discount privilege on your upcoming font licensing purchase.\n\nPlease apply your personal voucher code at checkout to claim this special rate.`
        },
        {
          id: `blk_coup_${Date.now()}_3`,
          type: 'coupon',
          dealKind: 'coupon',
          couponCode: 'VIP25OFF',
          couponDiscount: parseFloat(disc) || 25,
          couponUrgencyText: '⏳ Limited Time Exclusive • 1 Use Only'
        },
        {
          id: `blk_btn_${Date.now()}_4`,
          type: 'button',
          buttonText: 'CLAIM PRIVILEGE & BROWSE FONTS',
          buttonUrl: 'https://subqi.com/fonts'
        }
      ];

    case 'new_promotion':
      return [
        {
          id: `blk_head_${Date.now()}_1`,
          type: 'heading',
          title: `${(eName || 'SEASONAL').toUpperCase()} SPECIAL SALE`,
          subtitle: 'Store-Wide Price Reduction Across All Fonts'
        },
        {
          id: `blk_text_${Date.now()}_2`,
          type: 'text',
          text: `To celebrate ${eName || 'the season'}, we are offering a limited-time site-wide holiday promotion. All font licenses and family bundles are automatically discounted — no coupon code required.\n\nElevate your visual identity projects with our latest typographic specimens.`
        },
        {
          id: `blk_coup_${Date.now()}_3`,
          type: 'coupon',
          dealKind: 'promotion',
          promoName: eName || 'Seasonal Promotion',
          promoDiscount: parseFloat(disc) || 30,
          promoTarget: 'global',
          couponCode: ''
        },
        {
          id: `blk_btn_${Date.now()}_4`,
          type: 'button',
          buttonText: `EXPLORE ${(eName || 'SALE').toUpperCase()} DEALS`,
          buttonUrl: 'https://subqi.com/fonts'
        }
      ];

    case 'custom':
    default:
      return [
        {
          id: `blk_head_${Date.now()}_1`,
          type: 'heading',
          title: 'FOUNDRY ANNOUNCEMENT',
          subtitle: 'News, Design Notes & Exclusive Privileges'
        },
        {
          id: `blk_text_${Date.now()}_2`,
          type: 'text',
          text: 'Hello,\n\nHere are the latest design developments, catalog additions, and curated typographic insights from Subqi Studio.'
        },
        {
          id: `blk_btn_${Date.now()}_3`,
          type: 'button',
          buttonText: 'VIEW CATALOG',
          buttonUrl: 'https://subqi.com'
        }
      ];
  }
};

export default function BroadcastStudio() {
  const [activeTab, setActiveTab] = useState<'compose' | 'campaigns' | 'logs'>('compose');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [data, setData] = useState<{
    gas: { accounts: GasAccount[]; totalRemaining: number; safetyReserve: number; allowedToday: number };
    audience: { buyersCount: number; subscribersCount: number; affiliatesCount?: number; totalUniqueCount: number };
    campaigns: Campaign[];
    autoPromoLog?: Record<string, { sentAt: string; count: number; totalTarget?: number; errorCount?: number; lastError?: string; code: string; phase: string }>;
    autoPromoStatus?: { checkedAt: string; status: string; activeName?: string; code?: string; daysLeft?: number; nextH3Date?: string; error?: string; sentCount?: number; errorCount?: number } | null;
  }>({
    gas: { accounts: [], totalRemaining: 0, safetyReserve: 15, allowedToday: 0 },
    audience: { buyersCount: 0, subscribersCount: 0, affiliatesCount: 0, totalUniqueCount: 0 },
    campaigns: [],
    autoPromoLog: {},
    autoPromoStatus: null
  });

  // Compose State
  const [selectedPreset, setSelectedPreset] = useState('new_release');
  const [audience, setAudience] = useState<'all' | 'buyers' | 'subscribers' | 'affiliates'>('all');
  const [campaignTitle, setCampaignTitle] = useState('');
  const [subject, setSubject] = useState(PRESETS[0].subject);

  // Search & Filter
  const [logSearch, setLogSearch] = useState('');
  const [selectedLog, setSelectedLog] = useState<{
    email: string;
    gas: string;
    sent_at: string;
    campaignTitle: string;
    campaignId: string;
  } | null>(null);
  const [logPreviewDevice, setLogPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');

  // Lock background page scroll when sent delivery audit modal is open
  useEffect(() => {
    if (selectedLog) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [selectedLog]);

  const [fontsList, setFontsList] = useState<Array<{ id: string; name: string; slug?: string; preview_images?: string[]; metadata?: any }>>([]);
  const [selectedFontName, setSelectedFontName] = useState('');
  const [selectedFontNames, setSelectedFontNames] = useState<string[]>([]);
  const [fontSearch, setFontSearch] = useState('');

  // Database Coupons State (Integrated with Supabase 'coupons' table)
  const [dbCoupons, setDbCoupons] = useState<any[]>([]);
  const [isAddingNewCoupon, setIsAddingNewCoupon] = useState<string | null>(null);
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponDiscount, setNewCouponDiscount] = useState('20');
  const [newCouponMaxUses, setNewCouponMaxUses] = useState('1');
  const [newCouponEndDate, setNewCouponEndDate] = useState('');
  const [isSavingNewCoupon, setIsSavingNewCoupon] = useState(false);

  // Private Buyer & Deal Negotiator State (for 'new_coupon' preset)
  const [buyerSearchQuery, setBuyerSearchQuery] = useState('');
  const [buyersList, setBuyersList] = useState<any[]>([]);
  const [selectedBuyerEmail, setSelectedBuyerEmail] = useState('');
  const [selectedBuyerName, setSelectedBuyerName] = useState('');
  const [showBuyerSuggestions, setShowBuyerSuggestions] = useState(false);
  const [calcOriginalPrice, setCalcOriginalPrice] = useState('350');
  const [calcTargetPrice, setCalcTargetPrice] = useState('270');
  const [targetMode, setTargetMode] = useState<'single' | 'audience'>('single');
  const buyerSearchRef = React.useRef<HTMLDivElement>(null);

  // Seasonal Promotion Event State & Supabase 'promotions' Table Integration
  const [dbPromotions, setDbPromotions] = useState<any[]>([]);
  const [selectedPromoId, setSelectedPromoId] = useState('');
  const [selectedEventName, setSelectedEventName] = useState('Eid Mubarak');
  const [promoDiscountPercent, setPromoDiscountPercent] = useState('30');
  const [isCreatingNewPromo, setIsCreatingNewPromo] = useState(false);
  const [newPromoName, setNewPromoName] = useState('');
  const [newPromoDiscount, setNewPromoDiscount] = useState('30');
  const [newPromoTarget, setNewPromoTarget] = useState<'global' | 'bundle'>('global');
  const [newPromoSelectedFonts, setNewPromoSelectedFonts] = useState<string[]>([]);
  const [newPromoStartDate, setNewPromoStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [newPromoEndDate, setNewPromoEndDate] = useState('');
  const [isSavingNewPromo, setIsSavingNewPromo] = useState(false);

  // Helper to generate promotional urgency text
  const computeUrgencyText = (c: any) => {
    const parts: string[] = [];
    if (c.end_date) {
      try {
        const d = new Date(c.end_date);
        parts.push(`⏳ Limited Time: Valid until ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`);
      } catch (_) {
        parts.push(`⏳ Valid until ${c.end_date}`);
      }
    }
    if (c.max_uses && c.max_uses > 0) {
      parts.push(`⚡ Strictly limited to first ${c.max_uses} redemption${c.max_uses > 1 ? 's' : ''}`);
    }
    return parts.length > 0 ? parts.join(' • ') : '⏳ Limited Availability • Claim at Checkout';
  };

  // Email Builder: 100% Modular Content Blocks Initialized from Preset
  const [blocks, setBlocks] = useState<BroadcastBlock[]>(() => getDefaultPresetBlocks('new_release'));

  const addBlock = (type: 'heading' | 'text' | 'button' | 'image' | 'coupon') => {
    let initialCouponCode = 'VIP25OFF';
    let initialDiscount = 25;
    let initialEndDate: string | undefined = undefined;
    let initialMaxUses: number | undefined = 1;
    let initialUrgency = '⏳ Limited Time Promotion • Apply at Checkout';

    if (type === 'coupon' && dbCoupons.length > 0) {
      const topCoupon = dbCoupons[0];
      initialCouponCode = topCoupon.code;
      initialDiscount = topCoupon.discount_value || 25;
      initialEndDate = topCoupon.end_date;
      initialMaxUses = topCoupon.max_uses;
      initialUrgency = computeUrgencyText(topCoupon);
    }

    const newBlock: BroadcastBlock = {
      id: `blk_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      type,
      title: type === 'heading' ? 'NEW SECTION HEADING' : undefined,
      subtitle: type === 'heading' ? 'Section Subtitle' : undefined,
      text: type === 'text' ? 'Write announcement or message here...' : undefined,
      buttonText: type === 'button' ? 'EXPLORE CATALOG' : undefined,
      buttonUrl: type === 'button' ? 'https://subqi.com' : undefined,
      imageUrl: type === 'image' ? '' : undefined,
      imageCaption: type === 'image' ? '' : undefined,
      dealKind: type === 'coupon' ? 'coupon' : undefined,
      couponCode: type === 'coupon' ? initialCouponCode : undefined,
      couponDiscount: type === 'coupon' ? initialDiscount : undefined,
      couponEndDate: type === 'coupon' ? initialEndDate : undefined,
      couponMaxUses: type === 'coupon' ? initialMaxUses : undefined,
      couponUrgencyText: type === 'coupon' ? initialUrgency : undefined,
    };
    setBlocks(prev => [...prev, newBlock]);
  };

  const handleCreateDbCoupon = async (blockId: string) => {
    if (!newCouponCode || !newCouponDiscount || !newCouponEndDate) {
      alert('Please complete all coupon fields (Token Code, Discount %, Expiry Date).');
      return;
    }
    setIsSavingNewCoupon(true);
    try {
      const codeUpper = newCouponCode.trim().toUpperCase();
      const discNum = parseFloat(newCouponDiscount) || 20;
      const usesNum = parseInt(newCouponMaxUses) || 1;
      const payload = {
        code: codeUpper,
        discount_type: 'percentage',
        discount_value: discNum,
        max_uses: usesNum,
        start_date: new Date().toISOString().split('T')[0],
        end_date: newCouponEndDate,
        is_active: true
      };

      const { error } = await supabase.from('coupons').insert([payload]);
      if (error) throw error;

      alert(`Coupon "${codeUpper}" registered in database! It will appear in the Promotions menu as well.`);
      const { data: updatedCoupons } = await supabase.from('coupons').select('*').order('created_at', { ascending: false });
      if (updatedCoupons) setDbCoupons(updatedCoupons);

      const urgency = computeUrgencyText(payload);
      updateBlock(blockId, {
        dealKind: 'coupon',
        couponCode: codeUpper,
        couponDiscount: discNum,
        couponEndDate: newCouponEndDate,
        couponMaxUses: usesNum,
        couponUrgencyText: urgency
      });
      setIsAddingNewCoupon(null);
      setNewCouponCode('');
      setNewCouponDiscount('20');
      setNewCouponEndDate('');
    } catch (err: any) {
      alert('Failed to register coupon: ' + err.message);
    } finally {
      setIsSavingNewCoupon(false);
    }
  };

  const handleComputeDeal = async () => {
    const orig = parseFloat(calcOriginalPrice) || 0;
    const target = parseFloat(calcTargetPrice) || 0;
    if (orig <= 0 || target <= 0 || target >= orig) {
      alert('Deal target price must be lower than original price!');
      return;
    }
    const percent = Math.round(((orig - target) / orig) * 100);
    const suggestedCode = `DEAL${percent}OFF`;

    const d = new Date();
    d.setDate(d.getDate() + 14);
    const defaultEndDate = d.toISOString().split('T')[0];

    if (window.confirm(`Computed Discount: ${percent}% OFF\nSuggested Token: ${suggestedCode}\nValid for: 14 days (1 use limit)\n\nRegister this coupon into database and link it to this deal?`)) {
      try {
        const payload = {
          code: suggestedCode,
          discount_type: 'percentage',
          discount_value: percent,
          max_uses: 1,
          start_date: new Date().toISOString().split('T')[0],
          end_date: defaultEndDate,
          is_active: true
        };
        const { error } = await supabase.from('coupons').insert([payload]);
        if (error) throw error;

        const { data: updatedCoupons } = await supabase.from('coupons').select('*').order('created_at', { ascending: false });
        if (updatedCoupons) setDbCoupons(updatedCoupons);

        setSubject(prev => prev.replace(/\[DISCOUNT\]/g, `${percent}`).replace(/\[COUPON_CODE\]/g, suggestedCode));

        // Update or add coupon block
        const existingCouponBlock = blocks.find(b => b.type === 'coupon');
        if (existingCouponBlock) {
          updateBlock(existingCouponBlock.id, {
            dealKind: 'coupon',
            couponCode: suggestedCode,
            couponDiscount: percent,
            couponEndDate: defaultEndDate,
            couponMaxUses: 1,
            couponUrgencyText: computeUrgencyText(payload)
          });
        } else {
          setBlocks(prev => [...prev, {
            id: `blk_deal_${Date.now()}`,
            type: 'coupon',
            dealKind: 'coupon',
            couponCode: suggestedCode,
            couponDiscount: percent,
            couponEndDate: defaultEndDate,
            couponMaxUses: 1,
            couponUrgencyText: computeUrgencyText(payload)
          }]);
        }
        alert(`Privilege Token "${suggestedCode}" registered and applied!`);
      } catch (err: any) {
        alert('Error saving coupon: ' + err.message);
      }
    }
  };

  const handleSelectBuyer = (buyer: any) => {
    setSelectedBuyerEmail(buyer.email);
    const name = buyer.name || 'Client';
    setSelectedBuyerName(name);
    setBuyerSearchQuery(`${buyer.email} (${name})`);
    setShowBuyerSuggestions(false);

    setSubject(prev => prev.replace(/\[BUYER_NAME\]/g, name));
    setCampaignTitle(`Private Deal - ${name}`);

    // Update tokens in blocks
    setBlocks(prev => prev.map(b => {
      const replacer = (val?: string) => {
        if (!val) return val;
        if (val.includes('[BUYER_NAME]')) return val.replace(/\[BUYER_NAME\]/g, name);
        if (selectedBuyerName && val.includes(selectedBuyerName)) return val.split(selectedBuyerName).join(name);
        return val;
      };
      return {
        ...b,
        title: replacer(b.title),
        subtitle: replacer(b.subtitle),
        text: replacer(b.text)
      };
    }));
  };

  const fetchPromotions = async () => {
    try {
      const { data } = await supabase.from('promotions').select('*').order('created_at', { ascending: false });
      if (data) setDbPromotions(data);
    } catch (err) {
      console.warn('Failed fetching promotions:', err);
    }
  };

  const handleSelectPromo = (promoId: string) => {
    setSelectedPromoId(promoId);
    const promo = dbPromotions.find(p => p.id === promoId);
    if (!promo) return;

    setSelectedEventName(promo.name);
    setPromoDiscountPercent(String(promo.discount_percent || 30));

    const scopeText = promo.type === 'global' ? 'Store-Wide on All Contemporary Typefaces' : 'Special Discount on Selected Specimens';
    const urgency = promo.end_date ? `Valid until ${new Date(promo.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : '';

    setSubject(`[${promo.name}] Celebration: Up to ${promo.discount_percent}% Off ${promo.type === 'global' ? 'Site-Wide' : 'Special Selection'}`);
    setCampaignTitle(`Event Sale - ${promo.name}`);

    const promoHead = `${promo.name.toUpperCase()} SPECIAL SALE`;
    const promoSub = `${promo.discount_percent}% Price Reduction • ${scopeText}`;
    const promoBody = `To celebrate ${promo.name}, we are offering a limited-time ${promo.type === 'global' ? 'site-wide' : 'curated'} promotion. Font licenses ${promo.type === 'global' ? 'across our entire foundry catalog' : 'for selected specimens'} are automatically discounted by ${promo.discount_percent}% — no coupon code required.${urgency ? `\n\nThis promotional period ends on ${urgency}.` : ''}\n\nElevate your visual identity projects with our latest typographic specimens.`;
    const promoBtn = `EXPLORE ${promo.name.toUpperCase()} DEALS`;

    // Automatically update blocks
    setBlocks(prev => {
      const hasCoupon = prev.some(b => b.type === 'coupon');
      const updated = prev.map(b => {
        if (b.type === 'heading') {
          return { ...b, title: promoHead, subtitle: promoSub };
        }
        if (b.type === 'text') {
          return { ...b, text: promoBody };
        }
        if (b.type === 'button') {
          return { ...b, buttonText: promoBtn };
        }
        if (b.type === 'coupon') {
          return {
            ...b,
            dealKind: 'promotion' as const,
            promoId: promo.id,
            promoName: promo.name,
            promoDiscount: promo.discount_percent,
            promoEndDate: promo.end_date,
            promoTarget: promo.type,
            couponCode: ''
          };
        }
        return b;
      });

      if (!hasCoupon) {
        updated.push({
          id: `blk_promo_${Date.now()}`,
          type: 'coupon',
          dealKind: 'promotion',
          promoId: promo.id,
          promoName: promo.name,
          promoDiscount: promo.discount_percent,
          promoEndDate: promo.end_date,
          promoTarget: promo.type,
          couponCode: ''
        });
      }
      return updated;
    });
  };

  const handleCreateNewPromotion = async (linkToBlockId?: string) => {
    if (!newPromoName.trim() || !newPromoDiscount || !newPromoEndDate) {
      alert("Please enter campaign name, discount percentage, and end date!");
      return;
    }
    const discNum = parseFloat(newPromoDiscount);
    if (isNaN(discNum) || discNum <= 0 || discNum > 100) {
      alert("Discount must be between 1% and 100%!");
      return;
    }
    if (newPromoTarget === 'bundle' && newPromoSelectedFonts.length === 0) {
      alert("Please select at least one typeface for specific promo!");
      return;
    }

    setIsSavingNewPromo(true);
    try {
      const payload = {
        name: newPromoName.trim(),
        discount_percent: discNum,
        type: newPromoTarget,
        font_ids: newPromoTarget === 'global' ? fontsList.map(f => f.id) : newPromoSelectedFonts,
        start_date: newPromoStartDate || new Date().toISOString().split('T')[0],
        end_date: newPromoEndDate,
        is_active: true
      };

      const { data: inserted, error } = await supabase.from('promotions').insert([payload]).select();
      if (error) throw error;

      await fetchPromotions();
      const createdPromo = inserted?.[0] || payload;

      if (linkToBlockId) {
        updateBlock(linkToBlockId, {
          dealKind: 'promotion',
          promoId: createdPromo.id,
          promoName: createdPromo.name,
          promoDiscount: createdPromo.discount_percent,
          promoEndDate: createdPromo.end_date,
          promoTarget: createdPromo.type,
          couponCode: ''
        });
      } else {
        handleSelectPromo(createdPromo.id);
      }

      setIsCreatingNewPromo(false);
      setNewPromoName('');
      setNewPromoDiscount('30');
      setNewPromoEndDate('');
      setNewPromoSelectedFonts([]);
      alert(`Promotion "${createdPromo.name}" successfully commissioned and linked! It is now active in the Promotions menu.`);
    } catch (err: any) {
      alert("Failed to save promotion: " + err.message);
    } finally {
      setIsSavingNewPromo(false);
    }
  };

  const handleSelectEvent = (eventName: string) => {
    setSelectedEventName(eventName);
    setSelectedPromoId('');
    const disc = promoDiscountPercent || '30';
    setSubject(`[${eventName}] Celebration: Up to ${disc}% Off Site-Wide`);
    setCampaignTitle(`Event Sale - ${eventName}`);

    setBlocks(prev => prev.map(b => {
      if (b.type === 'heading') {
        return {
          ...b,
          title: `${eventName.toUpperCase()} SPECIAL SALE`,
          subtitle: 'Store-Wide Price Reduction Across All Fonts'
        };
      }
      if (b.type === 'text') {
        return {
          ...b,
          text: `To celebrate ${eventName}, we are offering a limited-time site-wide holiday promotion. All font licenses and family bundles are automatically discounted — no coupon code required.\n\nElevate your visual identity projects with our latest typographic specimens.`
        };
      }
      if (b.type === 'button') {
        return {
          ...b,
          buttonText: `EXPLORE ${eventName.toUpperCase()} DEALS`
        };
      }
      if (b.type === 'coupon' && b.dealKind === 'promotion') {
        return {
          ...b,
          promoName: eventName,
          promoDiscount: parseFloat(disc) || 30
        };
      }
      return b;
    }));
  };

  const filteredBuyers = buyersList.filter(b => {
    const q = buyerSearchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (b.email || '').toLowerCase().includes(q) ||
      (b.name || '').toLowerCase().includes(q) ||
      (b.transaction_id || '').toLowerCase().includes(q)
    );
  });

  const updateBlock = (id: string, updates: Partial<BroadcastBlock>) => {
    setBlocks(prev => prev.map(b => b.id === id ? { ...b, ...updates } : b));
  };

  const removeBlock = (id: string) => {
    setBlocks(prev => prev.filter(b => b.id !== id));
  };

  const moveBlock = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === blocks.length - 1) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const updated = [...blocks];
    const [removed] = updated.splice(index, 1);
    updated.splice(targetIndex, 0, removed);
    setBlocks(updated);
  };

  const convertDriveUrl = (inputUrl: string) => {
    if (!inputUrl) return '';
    const trimmed = inputUrl.trim();
    const match1 = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match1 && match1[1]) {
      return `https://lh3.googleusercontent.com/d/${match1[1]}`;
    }
    const match2 = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (match2 && match2[1]) {
      return `https://lh3.googleusercontent.com/d/${match2[1]}`;
    }
    return trimmed;
  };

  const handleBlockImageUpload = async (blockId: string, file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (PNG, JPG, WEBP, SVG).');
      return;
    }
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Session expired. Please log in again.');

      const timestamp = Date.now();
      const cleanFileName = file.name.replace(/\s+/g, '_');
      const uniqueFileName = `${timestamp}-${cleanFileName}`;

      const res = await fetch(`/api/admin/upload/${uniqueFileName}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': file.type
        },
        body: file
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as any).error || `Upload failed with HTTP ${res.status}`);
      }

      const publicUrl = `${window.location.origin}/api/images/${uniqueFileName}`;
      updateBlock(blockId, { imageUrl: publicUrl });
    } catch (err: any) {
      console.error('Image upload error:', err);
      alert('Failed to upload image: ' + err.message);
    }
  };

  useEffect(() => {
    fetchData();
    fetchFontsList();
    fetchCouponsAndBuyers();

    const handleClickOutside = (e: MouseEvent) => {
      if (buyerSearchRef.current && !buyerSearchRef.current.contains(e.target as Node)) {
        setShowBuyerSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchCouponsAndBuyers = async () => {
    try {
      const { data: cData } = await supabase.from('coupons').select('*').order('created_at', { ascending: false });
      if (cData) setDbCoupons(cData);

      await fetchPromotions();

      const { data: buyers } = await supabase.from('fontbuyer').select('id, email, full_name');
      const { data: history } = await supabase.from('font_history').select('user_id, transaction_id, created_at').order('created_at', { ascending: false });
      if (buyers) {
        const buyerMap: Record<string, { email: string; name: string }> = {};
        buyers.forEach(b => {
          buyerMap[b.id] = { email: b.email || '', name: b.full_name || 'Customer' };
        });
        const combined: any[] = [];
        const seen = new Set<string>();
        (history || []).forEach(h => {
          const b = buyerMap[h.user_id];
          if (b && b.email && !seen.has(`${b.email}-${h.transaction_id}`)) {
            seen.add(`${b.email}-${h.transaction_id}`);
            combined.push({ email: b.email, name: b.name, transaction_id: h.transaction_id || 'N/A' });
          }
        });
        buyers.forEach(b => {
          if (b.email && !combined.some(c => c.email.toLowerCase() === b.email.toLowerCase())) {
            combined.push({ email: b.email, name: b.full_name || 'Customer', transaction_id: 'REGISTERED_BUYER' });
          }
        });
        setBuyersList(combined);
      }
    } catch (e) {
      console.warn('Failed fetching coupons or buyers:', e);
    }
  };

  const fetchData = async (forceRefresh = false) => {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const res = await fetch(`/api/admin/broadcast-data${forceRefresh ? '?refresh=true' : ''}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const json = await res.json();
        const summary = readBroadcastSummary(json);
        const campaigns = summary.campaigns.filter(isCampaign);
        if (campaigns.length !== summary.campaigns.length) console.warn('Invalid broadcast campaign records skipped');
        setData({ ...summary, campaigns });
      }
    } catch (e) {
      console.error('Failed fetching broadcast data:', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchFontsList = async () => {
    try {
      const { data, error } = await supabase
        .from('fonts')
        .select('id, name, created_at, preview_images, metadata')
        .order('created_at', { ascending: false });
      if (error) {
        console.error('Failed fetching fonts list:', error);
      } else if (data) {
        setFontsList(data);
      }
    } catch (e) {
      console.warn('Failed fetching fonts list:', e);
    }
  };

  const resolveFontCoverUrl = (raw?: string) => {
    const v = String(raw || '').trim();
    if (!v) return '';
    if (/^https?:\/\//i.test(v)) return v;
    return `https://subqi.com/api/images/${encodeURIComponent(v)}`;
  };

  const toFontSlug = (name: string) =>
    String(name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

  const formatFontList = (names: string[]) => {
    if (names.length === 0) return '';
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} & ${names[1]}`;
    return `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;
  };

  const buildActivePromoBlock = (nowTs: number): BroadcastBlock | null => {
    const now = Date.now();
    const activeDbPromo = (dbPromotions || []).find((p: any) => {
      if (!p || p.is_active === false) return false;
      const start = p.start_date ? new Date(p.start_date).getTime() : 0;
      const end = p.end_date ? new Date(p.end_date).getTime() : Infinity;
      return now >= start && now <= end;
    });
    if (activeDbPromo) {
      return {
        id: `blk_promo_auto_${nowTs}`,
        type: 'coupon',
        dealKind: 'promotion',
        promoId: activeDbPromo.id,
        promoName: activeDbPromo.name,
        promoDiscount: activeDbPromo.discount_percent,
        promoEndDate: activeDbPromo.end_date,
        promoTarget: activeDbPromo.type,
        couponCode: '',
      };
    }
    const storePromo = getActiveStorePromo();
    if (!storePromo) return null;
    return {
      id: `blk_promo_auto_${nowTs}`,
      type: 'coupon',
      dealKind: 'coupon',
      couponCode: storePromo.code,
      couponDiscount: storePromo.discountPercent,
      couponEndDate: storePromo.endDateISO,
      couponUrgencyText: storePromo.title + (storePromo.endsLabel ? ` · ${storePromo.endsLabel}` : ''),
    };
  };

  const pickFeaturedFontsForPromo = (count = 4) => {
    const valid = fontsList.filter((f) => !f.metadata?.is_draft);
    const tier = (f: any) => {
      const handpicked = Boolean(f.metadata?.is_handpicked);
      const isNew = String(f.metadata?.badge || '').toUpperCase() === 'NEW';
      if (handpicked && isNew) return 0;
      if (handpicked) return 1;
      if (isNew) return 2;
      return 3;
    };
    return [...valid].sort((a, b) => tier(a) - tier(b)).slice(0, count);
  };

  const applyFontSelectionToBlocks = (nextNames: string[], presetId: string) => {
    const isRelease = presetId === 'new_release';
    const isUpdate = presetId === 'update_typeface';
    if (!isRelease && !isUpdate) return;

    const cleanNames = nextNames.filter(Boolean);
    setSelectedFontNames(cleanNames);
    setSelectedFontName(cleanNames[0] || '');

    if (cleanNames.length === 0) return;

    const isMulti = cleanNames.length > 1;
    const joinedNames = formatFontList(cleanNames);

    if (isRelease) {
      setCampaignTitle(`${joinedNames} - Release`);
      setSubject(isMulti ? `NEW TYPEFACE RELEASES: ${joinedNames}` : `NEW TYPEFACE RELEASE: ${joinedNames}`);
    } else {
      setCampaignTitle(`${joinedNames} - Update`);
      setSubject(isMulti ? `TYPEFACE UPDATES: ${joinedNames}` : `TYPEFACE UPDATE: ${joinedNames}`);
    }

    setBlocks((prev) => {
      const nonAutoBlocks = prev.filter(
        (b) =>
          b.type !== 'button' &&
          !String(b.id || '').startsWith('blk_img_auto_') &&
          !String(b.id || '').startsWith('blk_promo_auto_')
      );
      const now = Date.now();
      const updated = nonAutoBlocks.map((b) => {
        if (b.type === 'heading') {
          return {
            ...b,
            title: isRelease
              ? (isMulti ? `NEW TYPEFACE RELEASES: ${joinedNames}` : `NEW TYPEFACE RELEASE: ${joinedNames}`)
              : (isMulti ? `TYPEFACE UPDATES: ${joinedNames}` : `TYPEFACE UPDATE: ${joinedNames}`),
            subtitle: isRelease
              ? (isMulti ? `${cleanNames.length} New Display & Editorial Typeface Systems` : 'Contemporary Display & Editorial Typeface System')
              : (isMulti ? `Updates & Refinements for ${cleanNames.length} Typefaces` : 'Expanded Glyph Set, Kerning Refinements & Bug Fixes'),
          };
        }
        if (b.type === 'text') {
          return {
            ...b,
            text: isRelease
              ? (isMulti
                  ? `We are excited to introduce ${cleanNames.length} new typeface releases: ${joinedNames}. Crafted with precision geometry, extensive OpenType features, and expressive stylistic alternates ready for high-impact visual identity projects.`
                  : `We are excited to introduce our latest typeface release, ${joinedNames}. Crafted with precision geometry, extensive OpenType features, expressive stylistic alternates, and variable axes ready for high-impact visual identity projects.`)
              : (isMulti
                  ? `We have released important updates for ${joinedNames}. These updates include refined kerning pairs, expanded language support, new stylistic ligatures, and structural outline optimizations for enhanced display rendering.`
                  : `We have released an important update for ${joinedNames}. This update includes refined kerning pairs, expanded language support, new stylistic ligatures, and structural outline optimizations for enhanced display rendering.`),
          };
        }
        return b;
      });

      // Interleave each preview image directly followed by its own CTA button
      const showcasePairs: BroadcastBlock[] = [];
      cleanNames.forEach((n, idx) => {
        const match = fontsList.find((f) => f.name === n);
        const firstPreview = Array.isArray(match?.preview_images) ? match.preview_images[0] : '';
        const coverUrl = resolveFontCoverUrl(firstPreview);
        if (coverUrl) {
          showcasePairs.push({
            id: `blk_img_auto_${now}_${idx}`,
            type: 'image',
            imageUrl: coverUrl,
            imageCaption: n,
          });
        }
        showcasePairs.push({
          id: `blk_btn_${now}_${idx}`,
          type: 'button',
          buttonText: isMulti
            ? `EXPLORE ${n.toUpperCase()}`
            : (isRelease ? 'TEST & BUY LICENSE' : 'DOWNLOAD UPDATED VERSION'),
          buttonUrl: `https://subqi.com/font/${toFontSlug(n)}`,
        });
      });

      const activePromoBlock = buildActivePromoBlock(now);
      const hasManualCoupon = updated.some((b) => b.type === 'coupon');
      const promoTrailer = !hasManualCoupon && activePromoBlock ? [activePromoBlock] : [];

      return [...updated, ...showcasePairs, ...promoTrailer];
    });
  };

  const handleSelectFont = (fontName: string) => {
    if (!fontName) {
      setSelectedFontNames([]);
      setSelectedFontName('');
      return;
    }
    if (selectedFontNames.includes(fontName)) {
      applyFontSelectionToBlocks(selectedFontNames, selectedPreset);
      return;
    }
    applyFontSelectionToBlocks([fontName], selectedPreset);
  };

  const handleToggleFontSelection = (fontName: string) => {
    const exists = selectedFontNames.includes(fontName);
    const nextNames = exists
      ? selectedFontNames.filter((n) => n !== fontName)
      : [...selectedFontNames, fontName];
    if (nextNames.length === 0) {
      setSelectedFontNames([]);
      setSelectedFontName('');
      return;
    }
    applyFontSelectionToBlocks(nextNames, selectedPreset);
  };

  const handleApplyPreset = (presetId: string) => {
    setSelectedPreset(presetId);
    const p = PRESETS.find(item => item.id === presetId);
    if (!p) return;

    const isRelease = presetId === 'new_release';
    const isUpdate = presetId === 'update_typeface';
    const isCouponPreset = presetId === 'new_coupon';
    const isPromoPreset = presetId === 'new_promotion';

    let subj = p.subject;

    if ((isRelease || isUpdate) && selectedFontNames.length > 0) {
      const joined = formatFontList(selectedFontNames);
      const isMulti = selectedFontNames.length > 1;
      subj = isRelease
        ? (isMulti ? `NEW TYPEFACE RELEASES: ${joined}` : `NEW TYPEFACE RELEASE: ${joined}`)
        : (isMulti ? `TYPEFACE UPDATES: ${joined}` : `TYPEFACE UPDATE: ${joined}`);
      setCampaignTitle(isRelease ? `${joined} - Release` : `${joined} - Update`);
    } else if ((isRelease || isUpdate) && selectedFontName) {
      subj = subj.replace(/\[FONT_NAME\]/g, selectedFontName);
      setCampaignTitle(isRelease ? `${selectedFontName} - Release` : `${selectedFontName} - Update`);
    } else if (isRelease || isUpdate) {
      setCampaignTitle('');
    } else if (isCouponPreset) {
      const bName = selectedBuyerName || 'Client';
      subj = subj.replace(/\[BUYER_NAME\]/g, bName).replace(/\[DISCOUNT\]/g, '25');
      setCampaignTitle(`Private Deal - ${bName}`);
      setTargetMode('single');
    } else if (isPromoPreset) {
      const evt = selectedEventName || 'Eid Mubarak';
      const disc = promoDiscountPercent || '30';
      subj = subj.replace(/\[EVENT_NAME\]/g, evt).replace(/\[DISCOUNT\]/g, disc);
      setCampaignTitle(`Event Sale - ${evt}`);
    }

    setSubject(subj);

    // Populate modular blocks from preset
    const presetBlocks = getDefaultPresetBlocks(
      presetId,
      selectedFontName,
      selectedBuyerName || 'Client',
      selectedEventName,
      isCouponPreset ? '25' : promoDiscountPercent
    );

    // If new_coupon and DB coupons exist, attach first DB coupon
    if (isCouponPreset && dbCoupons.length > 0) {
      const topCoupon = dbCoupons[0];
      const couponBlock = presetBlocks.find(b => b.type === 'coupon');
      if (couponBlock) {
        couponBlock.couponCode = topCoupon.code;
        couponBlock.couponDiscount = topCoupon.discount_value;
        couponBlock.couponEndDate = topCoupon.end_date;
        couponBlock.couponMaxUses = topCoupon.max_uses;
        couponBlock.couponUrgencyText = computeUrgencyText(topCoupon);
      }
    }

    // If new_promotion and DB promotions exist, attach selected or first DB promo
    if (isPromoPreset && dbPromotions.length > 0) {
      const promoToUse = dbPromotions.find(p => p.id === selectedPromoId) || dbPromotions[0];
      const promoBlock = presetBlocks.find(b => b.type === 'coupon');
      if (promoBlock && promoToUse) {
        promoBlock.dealKind = 'promotion';
        promoBlock.promoId = promoToUse.id;
        promoBlock.promoName = promoToUse.name;
        promoBlock.promoDiscount = promoToUse.discount_percent;
        promoBlock.promoEndDate = promoToUse.end_date;
        promoBlock.promoTarget = promoToUse.type;
        promoBlock.couponCode = '';
      }
    }

    // For promotion broadcasts: auto-append 4 handpicked fonts (prioritizing NEW badge) with preview + CTA underneath each
    if (isPromoPreset) {
      const nowTs = Date.now();
      const picks = pickFeaturedFontsForPromo(4);
      const promoShowcase: BroadcastBlock[] = [];
      picks.forEach((f, idx) => {
        const firstPreview = Array.isArray(f.preview_images) ? f.preview_images[0] : '';
        const coverUrl = resolveFontCoverUrl(firstPreview);
        if (coverUrl) {
          promoShowcase.push({
            id: `blk_img_auto_promo_${nowTs}_${idx}`,
            type: 'image',
            imageUrl: coverUrl,
            imageCaption: f.name,
          });
        }
        promoShowcase.push({
          id: `blk_btn_promo_${nowTs}_${idx}`,
          type: 'button',
          buttonText: `EXPLORE ${f.name.toUpperCase()}`,
          buttonUrl: `https://subqi.com/font/${toFontSlug(f.name)}`,
        });
      });
      presetBlocks.push(...promoShowcase);
    }

    setBlocks(presetBlocks);
    if ((isRelease || isUpdate) && selectedFontNames.length > 0) {
      window.setTimeout(() => applyFontSelectionToBlocks(selectedFontNames, presetId), 0);
    }
  };

  const getTargetAudienceCount = () => {
    if (audience === 'buyers') return data.audience.buyersCount;
    if (audience === 'subscribers') return data.audience.subscribersCount;
    if (audience === 'affiliates') return data.audience.affiliatesCount || 0;
    return data.audience.totalUniqueCount;
  };

  const handleSendBroadcast = async (existingCampaignId?: string) => {
    const isSingleMode = selectedPreset === 'new_coupon' && targetMode === 'single';
    if (isSingleMode) {
      if (!selectedBuyerEmail || !selectedBuyerEmail.includes('@')) {
        alert("Please select or enter a valid recipient email address for this private coupon deal.");
        return;
      }
    }

    const targetCount = isSingleMode ? 1 : getTargetAudienceCount();
    if (targetCount === 0) {
      alert("No recipients found in selected audience.");
      return;
    }

    if (data.gas.allowedToday <= 0) {
      alert("Daily quota limit reached (15 emails reserved for real-time customer orders). Please continue tomorrow.");
      return;
    }

    const campId = existingCampaignId || `camp_${Date.now()}`;
    const willSendCount = isSingleMode ? 1 : Math.min(targetCount, data.gas.allowedToday);
    const confirmMsg = isSingleMode
      ? `Dispatch Private Deal Voucher to:\n${selectedBuyerName || 'Client'} <${selectedBuyerEmail}>\n\nProceed with dispatch?`
      : `Launch Broadcast Batch?\n\n- Sending Today: ${willSendCount} emails\n- Safety Reserve: 15 emails protected for incoming customer orders\n- Audience: ${audience.toUpperCase()}\n- Accounts: Balanced across all active GAS senders\n\nProceed with dispatch?`;

    if (!window.confirm(confirmMsg)) return;

    setSending(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;

      const firstHeading = blocks.find(b => b.type === 'heading');
      const firstText = blocks.find(b => b.type === 'text');
      const firstBtn = blocks.find(b => b.type === 'button');
      const firstImg = blocks.find(b => b.type === 'image');
      const firstCoupon = blocks.find(b => b.type === 'coupon' && b.dealKind !== 'promotion');

      const res = await fetch('/api/admin/broadcast-send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          campaignId: campId,
          campaignTitle: campaignTitle || firstHeading?.title || subject,
          audience: isSingleMode ? 'single' : audience,
          recipientEmail: isSingleMode ? selectedBuyerEmail : undefined,
          recipientName: isSingleMode ? selectedBuyerName : undefined,
          subject,
          preset: selectedPreset,
          templateData: {
            title: firstHeading?.title || subject,
            subtitle: firstHeading?.subtitle || '',
            bodyText: firstText?.text || '',
            bannerUrl: firstImg?.imageUrl || '',
            buttonText: firstBtn?.buttonText || '',
            buttonUrl: firstBtn?.buttonUrl || '',
            couponCode: firstCoupon?.couponCode || '',
            blocks
          }
        })
      });

      const resJson = await res.json();
      if (!res.ok) {
        throw new Error(responseMessage(resJson, 'Broadcast failed'));
      }

      const batch = readBatchResult(resJson);
      alert(`Broadcast Batch Dispatched!\n\nSent: ${batch.sentInBatch} emails\nRemaining for Campaign: ${batch.remainingForCampaign}\nStatus: ${batch.status.toUpperCase()}`);
      await fetchData();
      setActiveTab('campaigns');
    } catch (err: any) {
      alert("Broadcast Error: " + err.message);
    } finally {
      setSending(false);
    }
  };

  const allLogs = (data.campaigns || []).flatMap(c => 
    (c.sentLogs || []).map(l => ({ ...l, campaignTitle: c.title || c.subject, campaignId: c.id }))
  ).sort((a, b) => new Date(b.sent_at).getTime() - new Date(a.sent_at).getTime());

  const filteredLogs = allLogs.filter(l => 
    (l.email || '').toLowerCase().includes(logSearch.toLowerCase()) ||
    (l.campaignTitle || '').toLowerCase().includes(logSearch.toLowerCase()) ||
    (l.gas || '').toLowerCase().includes(logSearch.toLowerCase())
  );

  return (
    <div className="p-6 md:p-10 w-full max-w-[1680px] mx-auto space-y-8 font-mono">
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-[var(--rule)] pb-6">
        <div>
          <div className="flex items-center gap-3">
            <span className="p-2 bg-[var(--ink)] text-[var(--canvas)]">
              <Megaphone size={20} />
            </span>
            <h1 className="font-semibold text-3xl md:text-4xl tracking-tight uppercase">Broadcast Studio</h1>
          </div>
          <p className="text-xs uppercase tracking-widest opacity-60 mt-2">
            Multi-Account Marketing &amp; Release Dispatch System
          </p>
        </div>

        {/* GAS REAL-TIME STATUS BAR */}
        <div className="flex items-center gap-4 bg-[var(--surface)] border border-[var(--rule)] p-3 text-xs">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase font-bold opacity-60">Daily Available Quota</span>
            <span className="text-base font-semibold text-[var(--ink)]">
              {data.gas.allowedToday} <span className="text-[10px] font-normal opacity-60">/ {data.gas.totalRemaining} (15 Reserve)</span>
            </span>
          </div>
          <div className="h-8 w-px bg-black/20" />
          <button 
            onClick={() => fetchData(true)} 
            disabled={loading}
            title="Refresh Real-Time Quota"
            className="p-2 border border-[var(--rule)] hover:bg-[var(--accent)] hover:!text-[var(--on-accent)] transition-all disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* THREE GAS ACCOUNTS OVERVIEW */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {data.gas.accounts.map((acc, idx) => (
          <div key={idx} className="border border-[var(--rule)] p-4 bg-[var(--surface)] flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] mb-2">
              <span className="font-semibold flex items-center gap-1.5 uppercase">
                <span className="w-2 h-2 rounded-full bg-[var(--accent)] inline-block" />
                Account #{idx + 1}
              </span>
              <span className="font-bold opacity-70">{acc.remaining} / {acc.limit} Left</span>
            </div>
            <div className="text-[11px] font-bold text-[var(--ink-muted)] truncate mb-3">{acc.email}</div>
            <div className="w-full bg-[var(--surface-subtle)] h-2 border border-[var(--rule)] overflow-hidden">
              <div 
                className="bg-[var(--accent)] h-full transition-all" 
                style={{ width: `${Math.min(100, (acc.remaining / acc.limit) * 100)}%` }} 
              />
            </div>
          </div>
        ))}
      </div>

      {/* TABS NAVIGATION */}
      <div className="flex border-b border-[var(--rule)] text-xs font-semibold uppercase tracking-wider gap-2">
        <button
          onClick={() => setActiveTab('compose')}
          className={`px-6 py-3 border-b-2 transition-all flex items-center gap-2 cursor-pointer ${ activeTab === 'compose' ? 'border-[var(--rule)] text-[var(--ink)] bg-[var(--surface-subtle)] font-semibold' : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]' }`}
        >
          <Send size={14} />
          Compose Broadcast
        </button>
        <button
          onClick={() => setActiveTab('campaigns')}
          className={`px-6 py-3 border-b-2 transition-all flex items-center gap-2 cursor-pointer ${ activeTab === 'campaigns' ? 'border-[var(--rule)] text-[var(--ink)] bg-[var(--surface-subtle)] font-semibold' : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]' }`}
        >
          <Layers size={14} />
          Campaigns &amp; Multi-Day Queue ({data.campaigns.length})
        </button>
        <button
          onClick={() => setActiveTab('logs')}
          className={`px-6 py-3 border-b-2 transition-all flex items-center gap-2 cursor-pointer ${ activeTab === 'logs' ? 'border-[var(--rule)] text-[var(--ink)] bg-[var(--surface-subtle)] font-semibold' : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]' }`}
        >
          <History size={14} />
          Sent Delivery Audit ({allLogs.length})
        </button>
      </div>

      {/* TAB 1: COMPOSE BROADCAST */}
      {activeTab === 'compose' && (
        <div className="space-y-6 max-w-4xl mx-auto">
          {/* 1. AUDIENCE SELECTOR CARD */}
          <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs uppercase tracking-widest font-semibold flex items-center gap-2">
                <Users size={14} /> Target Audience
              </label>
              {selectedPreset === 'new_coupon' && targetMode === 'single' && (
                <span className="text-[10px] font-mono font-semibold uppercase text-[var(--ink)] bg-[#ffeedd] px-2 py-0.5 border border-[var(--rule)]">
                  Single Client Delivery Locked
                </span>
              )}
            </div>

            {selectedPreset === 'new_coupon' && targetMode === 'single' ? (
              <div className="border border-[var(--rule)] bg-[#ffeedd]/60 p-4 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3">
                    <UserCheck size={22} className="text-[var(--accent)] shrink-0 mt-0.5 sm:mt-0" />
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-[var(--ink)] flex items-center gap-2">
                        <span>🎯 Single Client Direct Delivery Mode Active</span>
                        <span className="text-[10px] bg-[var(--ink)] text-[var(--canvas)] px-2 py-0.5 font-mono">1 Recipient Only</span>
                      </div>
                      <div className="text-xs font-mono text-[var(--ink)] mt-1">
                        Delivering exclusively to: <strong className="text-[var(--accent)] underline">{selectedBuyerName || 'Patron'}</strong> &lt;{selectedBuyerEmail || 'No recipient selected yet'}&gt;
                      </div>
                      <div className="text-[10px] text-[var(--ink-muted)] mt-0.5">
                        Mass audience broadcasting is locked. Only this individual recipient will receive this dispatch.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTargetMode('audience')}
                    className="px-3 py-1.5 border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] text-[10px] font-semibold uppercase tracking-wider hover:bg-[var(--accent)] hover:text-white transition-all cursor-pointer shrink-0"
                  >
                    Switch to Audience Broadcast
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setAudience('all')}
                  className={`p-3 border border-[var(--rule)] text-left transition-all cursor-pointer ${ audience === 'all' ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'bg-[var(--surface)] hover:bg-[var(--surface-subtle)]' }`}
                >
                  <div className="font-semibold">ALL AUDIENCE</div>
                  <div className="text-[10px] opacity-70 mt-1">{data.audience.totalUniqueCount} Unique Emails</div>
                </button>
                <button
                  type="button"
                  onClick={() => setAudience('buyers')}
                  className={`p-3 border border-[var(--rule)] text-left transition-all cursor-pointer ${ audience === 'buyers' ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'bg-[var(--surface)] hover:bg-[var(--surface-subtle)]' }`}
                >
                  <div className="font-semibold">BUYERS ONLY</div>
                  <div className="text-[10px] opacity-70 mt-1">{data.audience.buyersCount} Verified Patrons</div>
                </button>
                <button
                  type="button"
                  onClick={() => setAudience('subscribers')}
                  className={`p-3 border border-[var(--rule)] text-left transition-all cursor-pointer ${ audience === 'subscribers' ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'bg-[var(--surface)] hover:bg-[var(--surface-subtle)]' }`}
                >
                  <div className="font-semibold">SUBSCRIBERS</div>
                  <div className="text-[10px] opacity-70 mt-1">{data.audience.subscribersCount} Active Readers</div>
                </button>
                <button
                  type="button"
                  onClick={() => setAudience('affiliates')}
                  className={`p-3 border border-[var(--rule)] text-left transition-all cursor-pointer ${ audience === 'affiliates' ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'bg-[var(--surface)] hover:bg-[var(--surface-subtle)]' }`}
                >
                  <div className="font-semibold">AFFILIATES</div>
                  <div className="text-[10px] opacity-70 mt-1">{data.audience.affiliatesCount || 0} {(data.audience.affiliatesCount || 0) === 1 ? 'Partner' : 'Partners'} (Excl. Buyers)</div>
                </button>
              </div>
            )}
          </div>

          {/* 2. PRESET SELECTOR */}
          <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-3">
            <label className="text-xs uppercase tracking-widest font-semibold flex items-center justify-between">
              <span>Template Preset</span>
              <span className="text-[10px] font-normal opacity-60">{PRESETS.length} Formats Available</span>
            </label>
            <select
              value={selectedPreset}
              onChange={(e) => handleApplyPreset(e.target.value)}
              className="w-full border border-[var(--rule)] p-3 text-xs uppercase font-bold tracking-wider bg-[var(--surface)] outline-none cursor-pointer"
            >
              {PRESETS.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          {/* 3. TYPEFACE SELECTOR (SINGLE OR MULTI-FONT RELEASE & UPDATE) */}
          {(selectedPreset === 'new_release' || selectedPreset === 'update_typeface') && (
            <div className="border border-[var(--rule)] p-5 bg-amber-500/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs uppercase tracking-widest font-semibold flex items-center gap-2">
                  <Sparkles size={14} className="text-[var(--accent)]" /> Select Target Typeface (1 or Multiple)
                </label>
                <div className="flex items-center gap-3">
                  {selectedFontNames.length > 0 && (
                    <button
                      type="button"
                      onClick={() => { setSelectedFontNames([]); setSelectedFontName(''); }}
                      className="text-[10px] font-bold uppercase text-red-500 hover:underline cursor-pointer"
                    >
                      Clear ({selectedFontNames.length})
                    </button>
                  )}
                  <span className="text-[10px] font-bold text-[var(--ink-muted)]">
                    {fontsList.length} Fonts Loaded (Recent First)
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="relative">
                  <input
                    type="text"
                    value={fontSearch}
                    onChange={(e) => setFontSearch(e.target.value)}
                    placeholder="SEARCH FONT NAME..."
                    className="w-full border border-[var(--rule)] pl-8 pr-3 py-2 text-xs bg-[var(--surface)] font-bold outline-none uppercase"
                  />
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" size={14} />
                  {fontSearch && (
                    <button
                      type="button"
                      onClick={() => setFontSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] font-bold hover:underline"
                    >
                      CLEAR
                    </button>
                  )}
                </div>

                <div>
                  <select
                    value=""
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val && !selectedFontNames.includes(val)) {
                        applyFontSelectionToBlocks([...selectedFontNames, val], selectedPreset);
                      }
                      e.target.value = '';
                    }}
                    className="w-full border border-[var(--rule)] p-2 text-xs uppercase font-bold bg-[var(--surface)] outline-none cursor-pointer"
                  >
                    <option value="">+ Add Typeface from Database...</option>
                    {fontsList
                      .filter(f => !fontSearch || f.name.toLowerCase().includes(fontSearch.toLowerCase().trim()))
                      .map(f => (
                        <option key={f.id} value={f.name} disabled={selectedFontNames.includes(f.name)}>
                          {selectedFontNames.includes(f.name) ? `✓ ${f.name}` : f.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Quick Multi-Select Pills (Click to Toggle 1, 2, or More Fonts) */}
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-1">
                {fontsList
                  .filter(f => !fontSearch || f.name.toLowerCase().includes(fontSearch.toLowerCase().trim()))
                  .slice(0, 24)
                  .map(f => {
                    const active = selectedFontNames.includes(f.name);
                    return (
                      <button
                        key={`pill-${f.id}`}
                        type="button"
                        onClick={() => handleToggleFontSelection(f.name)}
                        className={`px-2.5 py-1 text-[10px] font-mono font-bold uppercase border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--ink)] text-[var(--canvas)] border-[var(--ink)]'
                            : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--rule)] hover:border-[var(--accent)]'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}{f.name}
                      </button>
                    );
                  })}
              </div>

              {selectedFontNames.length > 0 ? (
                <div className="flex flex-col gap-1 text-[10px] font-semibold text-emerald-500 bg-emerald-500/10 border border-emerald-500/50 p-2.5">
                  <div className="flex items-center gap-2">
                    <Check size={12} />
                    <span>
                      Selected ({selectedFontNames.length}): <strong>{formatFontList(selectedFontNames)}</strong> — Title, message &amp; CTA target URL{selectedFontNames.length > 1 ? 's' : ''} auto-updated!
                    </span>
                  </div>
                  <div className="text-[9px] font-mono opacity-85 pl-5 break-all">
                    {selectedFontNames.map(n => `https://subqi.com/font/${toFontSlug(n)}`).join(' · ')}
                  </div>
                </div>
              ) : (
                <div className="text-[10px] font-bold text-amber-500 italic">
                  Pick 1 or multiple typefaces above to automatically update title, message copy, and direct font URL buttons.
                </div>
              )}
            </div>
          )}

          {/* 3B. DIRECT BUYER & DEAL NEGOTIATOR (FOR NEW_COUPON PRESET) */}
          {selectedPreset === 'new_coupon' && (
            <div className="border border-[var(--rule)] p-5 bg-[var(--surface-subtle-opaque)] space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2">
                <div className="flex items-center gap-2">
                  <Calculator size={16} className="text-[var(--accent)]" />
                  <span className="text-xs uppercase tracking-widest font-semibold">
                    Direct Buyer &amp; Deal Negotiator
                  </span>
                </div>
                <span className="text-[10px] font-bold text-[var(--ink-muted)]">Single Client or Broadcast Deal</span>
              </div>

              {/* TARGET MODE SELECTOR */}
              <div className="flex flex-wrap gap-4 text-xs font-semibold uppercase">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="couponTargetMode"
                    checked={targetMode === 'single'}
                    onChange={() => setTargetMode('single')}
                    className="cursor-pointer"
                  />
                  <span>Single Buyer / Prospective Client (Direct 1-on-1)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="couponTargetMode"
                    checked={targetMode === 'audience'}
                    onChange={() => setTargetMode('audience')}
                    className="cursor-pointer"
                  />
                  <span>Audience Broadcast (All / Buyers / Subscribers)</span>
                </label>
              </div>

              {targetMode === 'single' && (
                <div className="space-y-3 pt-1">
                  <div className="relative" ref={buyerSearchRef}>
                    <label className="text-[10px] font-semibold uppercase tracking-wider block mb-1">
                      Search Existing Buyer or Enter Candidate Email
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          value={buyerSearchQuery}
                          onChange={(e) => {
                            setBuyerSearchQuery(e.target.value);
                            setSelectedBuyerEmail(e.target.value);
                            setShowBuyerSuggestions(true);
                          }}
                          onFocus={() => setShowBuyerSuggestions(true)}
                          placeholder="Type customer email, name, or transaction ID..."
                          className="w-full border border-[var(--rule)] p-2.5 text-xs bg-[var(--surface)] outline-none font-bold"
                        />
                        <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" size={14} />
                      </div>
                      <input
                        type="text"
                        value={selectedBuyerName}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSelectedBuyerName(val);
                          setSubject(prev => prev.replace(/\[BUYER_NAME\]/g, val));
                          setBlocks(prev => prev.map(b => {
                            const replacer = (s?: string) => s ? s.replace(/\[BUYER_NAME\]/g, val) : s;
                            return {
                              ...b,
                              title: replacer(b.title),
                              subtitle: replacer(b.subtitle),
                              text: replacer(b.text)
                            };
                          }));
                        }}
                        placeholder="Recipient Name (e.g. Alex Studio)"
                        className="w-full sm:w-56 border border-[var(--rule)] p-2.5 text-xs bg-[var(--surface)] outline-none font-bold"
                      />
                    </div>

                    {/* AUTOCOMPLETE SUGGESTIONS */}
                    {showBuyerSuggestions && filteredBuyers.length > 0 && (
                      <div className="absolute top-full left-0 right-0 z-50 mt-1 max-h-48 overflow-y-auto border border-[var(--rule)] bg-[var(--surface)] shadow-xl divide-y divide-black/10">
                        {filteredBuyers.slice(0, 10).map((b, i) => (
                          <div
                            key={i}
                            onClick={() => handleSelectBuyer(b)}
                            className="p-2.5 hover:bg-[var(--surface-subtle)] cursor-pointer text-xs flex justify-between items-center"
                          >
                            <div>
                              <span className="font-semibold text-[var(--ink)]">{b.email}</span>
                              <span className="text-[10px] text-[var(--ink-muted)] ml-2 font-mono">({b.name})</span>
                            </div>
                            <span className="text-[9px] font-mono text-[var(--accent)] font-semibold uppercase bg-[var(--accent-tint)] px-2 py-0.5 border border-[var(--accent)]/30">
                              {b.transaction_id}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* BARGAIN / PRICE REQUEST CALCULATOR */}
              <div className="border border-[var(--rule)] bg-[var(--surface)] p-4 space-y-3 mt-2">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)] border-b border-[var(--rule)] pb-1">
                  <span className="flex items-center gap-1.5"><Calculator size={14} className="text-[var(--accent)]" /> Price Request / Deal Calculator</span>
                  <span className="text-[9px] text-[var(--accent)] font-mono font-bold">Negotiate &amp; Generate Token</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[9px] font-semibold uppercase block mb-1">Original Catalog Price ($)</label>
                    <input
                      type="number"
                      value={calcOriginalPrice}
                      onChange={(e) => setCalcOriginalPrice(e.target.value)}
                      placeholder="350"
                      className="w-full border border-[var(--rule)] p-2 text-xs font-bold outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[9px] font-semibold uppercase block mb-1">Agreed Deal Target ($)</label>
                    <input
                      type="number"
                      value={calcTargetPrice}
                      onChange={(e) => setCalcTargetPrice(e.target.value)}
                      placeholder="270"
                      className="w-full border border-[var(--rule)] p-2 text-xs font-bold outline-none"
                    />
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 pt-1">
                  <div className="text-xs font-mono font-bold">
                    {parseFloat(calcOriginalPrice) > 0 && parseFloat(calcTargetPrice) > 0 && parseFloat(calcTargetPrice) < parseFloat(calcOriginalPrice) && (
                      <span className="text-emerald-500 font-semibold">
                        Calculated Deal: {Math.round(((parseFloat(calcOriginalPrice) - parseFloat(calcTargetPrice)) / parseFloat(calcOriginalPrice)) * 100)}% OFF
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleComputeDeal}
                    className="px-4 py-2 bg-[var(--ink)] text-[var(--canvas)] text-[10px] uppercase font-semibold tracking-wider hover:bg-[var(--accent)] hover:text-[var(--ink)] border border-[var(--rule)] transition-all cursor-pointer"
                  >
                    Compute &amp; Apply Coupon
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3C. SEASONAL EVENT & PROMOTION SELECTOR (FOR NEW_PROMOTION PRESET) */}
          {selectedPreset === 'new_promotion' && (
            <div className="border border-[var(--rule)] p-5 bg-[var(--surface-subtle-opaque)] space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2">
                <div className="flex items-center gap-2">
                  <Sparkles size={16} className="text-[var(--accent)]" />
                  <span className="text-xs uppercase tracking-widest font-semibold">
                    Seasonal Event &amp; Promotion Selector (Direct Discount)
                  </span>
                </div>
                <span className="text-[10px] font-bold text-[var(--ink-muted)]">Integrated with Promotions Table</span>
              </div>

              {/* 1. SELECT EXISTING FROM DB PROMOTIONS */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[10px] font-semibold uppercase tracking-wider block text-[var(--ink)]">
                    Load Active Promotion from Database ({dbPromotions.length} Available):
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsCreatingNewPromo(!isCreatingNewPromo)}
                    className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Plus size={12} /> {isCreatingNewPromo ? 'Cancel Promotion Form' : '+ Create New Promotion'}
                  </button>
                </div>
                <select
                  value={selectedPromoId}
                  onChange={(e) => {
                    if (e.target.value) {
                      handleSelectPromo(e.target.value);
                    } else {
                      setSelectedPromoId('');
                    }
                  }}
                  className="w-full border border-[var(--rule)] p-2 text-xs bg-[var(--surface)] outline-none font-semibold"
                >
                  <option value="">-- Choose Existing Promotion from Database --</option>
                  {dbPromotions.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.discount_percent}% OFF ({p.type === 'global' ? 'Store-Wide' : 'Specific Fonts'}) {p.end_date ? `[Valid until ${p.end_date}]` : ''}
                    </option>
                  ))}
                </select>
                {selectedPromoId && (
                  <div className="text-[10px] font-mono font-bold text-[var(--ink)] bg-[#ffeedd] border border-[var(--rule)] p-2 flex items-center justify-between mt-1">
                    <span>✓ Linked to database promotion: <strong>{selectedEventName}</strong> ({promoDiscountPercent}% OFF)</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPromoId('');
                        setSelectedEventName('Eid Mubarak');
                      }}
                      className="text-xs font-semibold text-[var(--ink)] underline hover:opacity-75"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {/* 2. INLINE CREATE NEW PROMOTION FORM */}
              {isCreatingNewPromo && (
                <div className="border border-[var(--rule)] p-4 bg-[var(--surface)] space-y-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)] border-b border-[var(--rule)] pb-1 flex items-center justify-between">
                    <span>Commission New Promotion in Supabase</span>
                    <span className="text-[9px] text-[var(--accent)] font-bold">Auto-syncs with Promotions menu</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[9px] font-semibold uppercase block mb-1">Promotion Name</label>
                      <input
                        type="text"
                        value={newPromoName}
                        onChange={(e) => setNewPromoName(e.target.value)}
                        placeholder="e.g. Ramadan Kareem Special"
                        className="w-full border border-[var(--rule)] p-2 text-xs font-semibold outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-semibold uppercase block mb-1">Discount (%)</label>
                      <input
                        type="number"
                        value={newPromoDiscount}
                        onChange={(e) => setNewPromoDiscount(e.target.value)}
                        placeholder="30"
                        className="w-full border border-[var(--rule)] p-2 text-xs font-semibold outline-none"
                      />
                    </div>
                  </div>

                  {/* SCOPE SELECTOR */}
                  <div>
                    <label className="text-[9px] font-semibold uppercase block mb-1">Target Scope</label>
                    <div className="flex gap-4 text-xs font-semibold uppercase">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="subqiPromoScope"
                          checked={newPromoTarget === 'global'}
                          onChange={() => setNewPromoTarget('global')}
                        />
                        <span>Store-wide (All Typefaces)</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="subqiPromoScope"
                          checked={newPromoTarget === 'bundle'}
                          onChange={() => setNewPromoTarget('bundle')}
                        />
                        <span>Specific Selected Typefaces</span>
                      </label>
                    </div>
                  </div>

                  {/* SPECIFIC FONTS SELECTION */}
                  {newPromoTarget === 'bundle' && (
                    <div className="border border-[var(--rule)] p-3 bg-[var(--surface-subtle)] space-y-2 max-h-48 overflow-y-auto">
                      <div className="text-[9px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        Check Target Typefaces ({newPromoSelectedFonts.length} selected):
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {fontsList.map(f => {
                          const checked = newPromoSelectedFonts.includes(f.id);
                          return (
                            <label key={f.id} className="flex items-center gap-1.5 text-[11px] font-mono cursor-pointer font-bold">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  if (checked) {
                                    setNewPromoSelectedFonts(prev => prev.filter(id => id !== f.id));
                                  } else {
                                    setNewPromoSelectedFonts(prev => [...prev, f.id]);
                                  }
                                }}
                              />
                              <span className="truncate">{f.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[9px] font-semibold uppercase block mb-1">Start Date</label>
                      <input
                        type="date"
                        value={newPromoStartDate}
                        onChange={(e) => setNewPromoStartDate(e.target.value)}
                        className="w-full border border-[var(--rule)] p-2 text-xs font-semibold outline-none cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-semibold uppercase block mb-1">End Date (Required)</label>
                      <input
                        type="date"
                        value={newPromoEndDate}
                        onChange={(e) => setNewPromoEndDate(e.target.value)}
                        className="w-full border border-[var(--rule)] p-2 text-xs font-semibold outline-none cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => handleCreateNewPromotion()}
                      disabled={isSavingNewPromo}
                      className="px-4 py-2 bg-[var(--ink)] text-[var(--canvas)] text-[10px] uppercase font-semibold tracking-wider hover:bg-[var(--accent)] hover:text-[var(--ink)] border border-[var(--rule)] transition-all cursor-pointer disabled:opacity-40"
                    >
                      {isSavingNewPromo ? 'Commissioning...' : 'Save & Link to Broadcast'}
                    </button>
                  </div>
                </div>
              )}

              {/* QUICK EVENT CHIPS */}
              <div className="space-y-2 pt-1 border-t border-[var(--rule)]">
                <label className="text-[10px] font-semibold uppercase tracking-wider block text-[var(--ink-muted)]">
                  Or Quick Preset Celebration:
                </label>
                <div className="flex flex-wrap gap-2">
                  {['Eid Mubarak', 'Christmas & New Year', 'Halloween', 'Black Friday & Cyber Monday', 'Summer Sale', 'Studio Anniversary'].map((evt) => (
                    <button
                      key={evt}
                      type="button"
                      onClick={() => handleSelectEvent(evt)}
                      className={`px-3 py-1.5 text-xs font-semibold uppercase border-2 transition-all cursor-pointer ${ selectedEventName === evt && !selectedPromoId ? 'bg-[var(--accent)] !text-[var(--on-accent)] border-[var(--rule)]' : 'bg-[var(--surface)] text-[var(--ink)] border-[var(--rule)] hover:border-[var(--rule)]' }`}
                    >
                      {evt}
                    </button>
                  ))}
                </div>
              </div>

              {/* PROMO DISCOUNT PERCENTAGE */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pt-1">
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wider block mb-1">
                    Event Display Name
                  </label>
                  <input
                    type="text"
                    value={selectedEventName}
                    onChange={(e) => handleSelectEvent(e.target.value)}
                    placeholder="e.g. Festival of Type"
                    className="w-48 border border-[var(--rule)] p-2 text-xs font-semibold outline-none bg-[var(--surface)]"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wider block mb-1">
                    Store-Wide Discount (%)
                  </label>
                  <input
                    type="number"
                    value={promoDiscountPercent}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPromoDiscountPercent(val);
                      if (selectedEventName) {
                        setSubject(`[${selectedEventName}] Celebration: Up to ${val}% Off Site-Wide`);
                      }
                    }}
                    placeholder="30"
                    className="w-36 border border-[var(--rule)] p-2 text-xs font-semibold outline-none bg-[var(--surface)]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 4. EMAIL PREVIEW (SWISS-EDITORIAL LIVE VIEW) */}
          <div className="border border-[var(--rule)] p-5 sm:p-6 bg-[#111110]/[0.95] backdrop-blur-sm space-y-4">
            <div className="flex items-center justify-between font-mono-tech text-xs uppercase tracking-widest font-medium border-b border-[var(--rule)] pb-3 text-[var(--ink)]">
              <span className="flex items-center gap-2 text-[var(--accent)]">
                <Eye size={15} /> Subqi Email Preview
              </span>
              <span className="text-[10px] font-normal text-[var(--ink-muted)]">Recipient Live View</span>
            </div>

            {/* PREVIEW CONTAINER — Swiss-Editorial High-Contrast Email Card */}
            <div className="max-w-2xl mx-auto border border-[#2c2b28] bg-[#0b0b0a] text-[#f2f0ea] overflow-hidden shadow-2xl">
              {/* Cobalt Top Accent Bar */}
              <div className="h-1.5 w-full bg-[var(--accent)]" />

              <div className="p-7 sm:p-10">
                {/* Header Branding */}
                <div className="text-center pb-6 mb-6 border-b border-[#282724]">
                  <div className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.26em] text-[var(--accent)]">
                    OFFICIAL FOUNDRY DISPATCH
                  </div>
                  <div className="font-sans font-semibold text-2xl sm:text-3xl tracking-[-0.03em] text-[#f2f0ea] mt-2">
                    SUBQI STUDIO
                  </div>
                  <div className="font-mono-tech text-[10px] tracking-[0.22em] text-[#9b988e] uppercase mt-1.5">
                    CONTEMPORARY &amp; EDITORIAL TYPE DESIGN
                  </div>
                </div>

                {/* Modular Blocks Preview (Stacked in Exact Order) */}
                {blocks.length === 0 ? (
                  <div className="text-center py-8 text-xs font-mono-tech text-[#8a877e]">
                    No content sections added yet. Add sections in the builder below.
                  </div>
                ) : (
                  blocks.map((block, idx) => {
                    if (block.type === 'heading') {
                      return (
                        <div key={block.id || idx} className="text-center my-7">
                          <h2 className="font-sans font-semibold text-xl sm:text-2xl tracking-[-0.02em] leading-tight text-[#f2f0ea]">
                            {block.title || "SECTION HEADING"}
                          </h2>
                          {block.subtitle && (
                            <p className="font-mono-tech text-[11px] font-medium text-[var(--accent)] uppercase tracking-[0.16em] mt-2">
                              {block.subtitle}
                            </p>
                          )}
                        </div>
                      );
                    }

                    if (block.type === 'text') {
                      return (
                        <div key={block.id || idx} className="text-sm leading-relaxed text-[#d4d1c7] whitespace-pre-line my-5 font-sans">
                          {block.text || "Your announcement text will appear here."}
                        </div>
                      );
                    }

                    if (block.type === 'button') {
                      return (
                        <div key={block.id || idx} className="text-center my-7">
                          <span className="inline-block bg-[var(--accent)] !text-[var(--on-accent)] font-mono-tech text-[11px] font-semibold uppercase tracking-[0.14em] px-7 py-3.5 border border-[var(--accent)]/40">
                            {block.buttonText || "TEST & BUY LICENSE"} &rarr;
                          </span>
                        </div>
                      );
                    }

                    if (block.type === 'image') {
                      return block.imageUrl ? (
                        <div key={block.id || idx} className="my-6 text-center">
                          <div className="border border-[#2c2b28] overflow-hidden inline-block w-full">
                            <img src={block.imageUrl} alt={block.imageCaption || "Studio image"} className="w-full h-auto object-cover" />
                          </div>
                          {block.imageCaption && (
                            <div className="font-mono-tech text-[10px] text-[#9b988e] uppercase tracking-wider mt-2">
                              {block.imageCaption}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div key={block.id || idx} className="my-4 border border-dashed border-[#3a3935] p-6 text-center text-xs font-mono-tech text-[#8a877e]">
                          [Image placeholder: Upload or paste URL in section editor below]
                        </div>
                      );
                    }

                    if (block.type === 'coupon') {
                      if (block.dealKind === 'promotion') {
                        const pName = block.promoName || selectedEventName || 'FOUNDRY PROMOTION EVENT';
                        const pDiscount = block.promoDiscount ? `${block.promoDiscount}% OFF` : `${promoDiscountPercent}% OFF`;
                        const pScope = block.promoTarget === 'bundle' ? 'ON SELECTED CONTEMPORARY TYPEFACES' : 'STORE-WIDE ON ALL TYPEFACES';
                        const pUrgency = block.promoEndDate ? `VALID UNTIL ${new Date(block.promoEndDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase()}` : '';
                        return (
                          <div key={block.id || idx} className="border border-[var(--accent)]/50 bg-[var(--accent)] !text-[var(--on-accent)] p-6 text-center my-6">
                            <div className="inline-block bg-black/30 text-white px-3 py-1 text-[10px] font-mono-tech font-semibold uppercase tracking-[0.15em] mb-3">
                              {pName}
                            </div>
                            <div>
                            <div className="inline-block bg-[var(--accent)] !text-[var(--on-accent)] border border-[var(--rule)] px-6 py-2.5 font-sans font-semibold text-3xl sm:text-4xl tracking-tight leading-none">
                              {pDiscount}
                            </div>
                          </div>
                          <div className="text-xs font-mono font-semibold uppercase tracking-wider text-[var(--ink)] mt-3.5 mb-1">
                            {pScope}
                          </div>
                          <div className="text-[11px] font-mono font-semibold text-[var(--ink-muted)] mt-1 uppercase tracking-wide">
                            No coupon code required.
                          </div>
                          {pUrgency && (
                            <div className="mt-3 text-[10px] font-mono font-semibold text-[var(--ink)] bg-[#ffeedd] inline-block px-3 py-1 border border-[var(--rule)]">
                              ⏳ {pUrgency}
                            </div>
                          )}
                        </div>
                      );
                    }
                    const cCode = block.couponCode || 'VIP25OFF';
                    const cDiscount = block.couponDiscount ? `${block.couponDiscount}% OFF` : '';
                    const cUrgency = block.couponUrgencyText || '';
                    return (
                      <div key={block.id || idx} className="border border-[var(--rule)] bg-[var(--surface-subtle)] p-5 text-center my-6">
                        <div className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[var(--accent)] mb-1">
                          EXCLUSIVE CLIENT PRIVILEGE VOUCHER
                        </div>
                        {cDiscount && (
                          <div className="font-sans font-semibold text-2xl text-[var(--ink)] my-1">
                            {cDiscount}
                          </div>
                        )}
                        <div className="font-mono text-xl font-semibold text-[var(--ink)] bg-[var(--surface)] inline-block px-4 py-1.5 border border-[var(--rule)] tracking-widest my-1">
                          {cCode}
                        </div>
                        <div className="text-[10px] font-bold text-[var(--ink-muted)] mt-1.5 uppercase">
                          Apply this voucher at checkout to claim your privileged rate.
                        </div>
                        {cUrgency && (
                          <div className="mt-2 text-[9px] font-semibold !text-[var(--on-accent)] bg-[var(--accent)] inline-block px-2.5 py-1 border border-[var(--rule)] uppercase tracking-wider">
                            {cUrgency}
                          </div>
                        )}
                      </div>
                    );
                  }
                  return null;
                })
              )}

                {/* Footer */}
                <div className="text-center pt-5 mt-6 border-t border-[#282724] font-mono-tech text-[10px] text-[#9b988e] leading-relaxed">
                  <div className="text-[#f2f0ea] font-semibold uppercase tracking-widest mb-1">
                    Subqi Studio
                  </div>
                  <div>You are receiving this communication as a registered buyer or subscriber.</div>
                    <div className="text-[10px] opacity-75 mt-1">Unsubscribe link auto-inserted per recipient · Free trials require active subscription</div>
                </div>
              </div>
            </div>
          </div>

          {/* 4. CAMPAIGN METADATA & MODULAR EMAIL BUILDER */}
          <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2">
              <span className="uppercase tracking-widest font-semibold text-xs flex items-center gap-2">
                <Megaphone size={14} className="text-[var(--accent)]" /> Campaign Subject & Reference
              </span>
              <span className="text-[10px] font-bold text-[var(--ink-muted)]">Email Metadata</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="uppercase tracking-widest font-semibold block mb-1">Campaign Reference Name</label>
                <input
                  type="text"
                  value={campaignTitle}
                  onChange={(e) => setCampaignTitle(e.target.value)}
                  placeholder="e.g. Wiltasso Typeface Release"
                  className="w-full border border-[var(--rule)] p-2.5 bg-[var(--surface)] outline-none font-bold"
                />
              </div>
              <div>
                <label className="uppercase tracking-widest font-semibold block mb-1">Email Subject Line</label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full border border-[var(--rule)] p-2.5 bg-[var(--surface)] outline-none font-sans font-bold text-sm"
                  required
                />
              </div>
            </div>
          </div>

          {/* EMAIL BUILDER: 100% CUSTOMIZABLE CONTENT SECTIONS */}
          <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] space-y-4 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[var(--rule)] gap-2">
              <div>
                <label className="uppercase tracking-widest font-semibold text-xs flex items-center gap-2">
                  <Layers size={14} className="text-[var(--accent)]" /> Email Content Sections (100% Customizable Builder)
                </label>
                <p className="text-[10px] text-[var(--ink-muted)] font-bold mt-0.5">
                  Preset sections are loaded below. Reorder (▲ / ▼), edit inline, delete (🗑️), or append any section to customize email layout.
                </p>
              </div>
              <span className="text-[10px] font-semibold bg-[var(--ink)] text-[var(--canvas)] px-2 py-0.5 uppercase">
                {blocks.length} {blocks.length === 1 ? 'Section' : 'Sections'}
              </span>
            </div>

            {/* ACTION TOOLBAR: ADD BUTTONS */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <button
                  type="button"
                  onClick={() => addBlock('heading')}
                  className="p-2 border border-[var(--rule)] bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--accent)] hover:!text-[var(--on-accent)] font-semibold text-[11px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Type size={13} /> + Heading
                </button>
                <button
                  type="button"
                  onClick={() => addBlock('text')}
                  className="p-2 border border-[var(--rule)] bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--accent)] hover:!text-[var(--on-accent)] font-semibold text-[11px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <AlignLeft size={13} /> + Message
                </button>
                <button
                  type="button"
                  onClick={() => addBlock('coupon')}
                  className="p-2 border border-[var(--rule)] bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--accent)] hover:!text-[var(--on-accent)] font-semibold text-[11px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Tag size={13} /> + Coupon
                </button>
                <button
                  type="button"
                  onClick={() => addBlock('button')}
                  className="p-2 border border-[var(--rule)] bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--accent)] hover:!text-[var(--on-accent)] font-semibold text-[11px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink size={13} /> + CTA Button
                </button>
                <button
                  type="button"
                  onClick={() => addBlock('image')}
                  className="p-2 border border-[var(--rule)] bg-[var(--surface-subtle)] text-[var(--ink)] hover:bg-[var(--accent)] hover:!text-[var(--on-accent)] font-semibold text-[11px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ImageIcon size={13} /> + Image
                </button>
              </div>

              {/* LIST OF BLOCKS */}
              {blocks.length === 0 ? (
                <div className="border-2 border-dashed border-[var(--rule)] p-6 text-center text-[var(--ink-muted)] font-bold">
                  No additional sections added yet. Use the buttons above to append extra headings, announcements, buttons, or images.
                </div>
              ) : (
                <div className="space-y-4 pt-2">
                  {blocks.map((block, idx) => (
                    <div key={block.id} className="border border-[var(--rule)] p-4 bg-[var(--surface-subtle)] space-y-3">
                      {/* Block Header */}
                      <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2">
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-[var(--ink)] text-[var(--canvas)] text-[10px] font-semibold flex items-center justify-center">
                            {idx + 1}
                          </span>
                          <span className="font-semibold uppercase tracking-wider text-[11px] text-[var(--ink)]">
                            {block.type === 'heading' && 'Section Heading'}
                            {block.type === 'text' && 'Text Message'}
                            {block.type === 'button' && 'CTA Button'}
                            {block.type === 'image' && 'Image Banner'}
                            {block.type === 'coupon' && 'Voucher / Coupon Offer'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveBlock(idx, 'up')}
                            disabled={idx === 0}
                            title="Move Up"
                            className="p-1 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-white disabled:opacity-20 cursor-pointer"
                          >
                            <ChevronUp size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveBlock(idx, 'down')}
                            disabled={idx === blocks.length - 1}
                            title="Move Down"
                            className="p-1 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-white disabled:opacity-20 cursor-pointer"
                          >
                            <ChevronDown size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeBlock(block.id)}
                            title="Delete Section"
                            className="p-1 border border-[var(--rule)] bg-[var(--surface)] text-red-600 hover:bg-red-600 hover:text-white cursor-pointer ml-1"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      {/* Block Form Fields */}
                      {block.type === 'heading' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[10px] uppercase font-semibold tracking-wider block mb-1">Heading Title</label>
                            <input
                              type="text"
                              value={block.title || ''}
                              onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                              placeholder="e.g. SPECIAL ANNOUNCEMENT"
                              className="w-full border border-[var(--rule)] p-2 bg-[var(--surface)] outline-none font-bold"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] uppercase font-semibold tracking-wider block mb-1">Sub-heading (Optional)</label>
                            <input
                              type="text"
                              value={block.subtitle || ''}
                              onChange={(e) => updateBlock(block.id, { subtitle: e.target.value })}
                              placeholder="e.g. Limited Edition Offering"
                              className="w-full border border-[var(--rule)] p-2 bg-[var(--surface)] outline-none"
                            />
                          </div>
                        </div>
                      )}

                      {block.type === 'text' && (
                        <div>
                          <label className="text-[10px] uppercase font-semibold tracking-wider block mb-1">Message Text</label>
                          <textarea
                            rows={4}
                            value={block.text || ''}
                            onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                            placeholder="Type additional announcement or details here..."
                            className="w-full border border-[var(--rule)] p-2 bg-[var(--surface)] outline-none font-sans text-xs leading-relaxed"
                          />
                        </div>
                      )}

                      {block.type === 'button' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[10px] uppercase font-semibold tracking-wider block mb-1">Button Label</label>
                            <input
                              type="text"
                              value={block.buttonText || ''}
                              onChange={(e) => updateBlock(block.id, { buttonText: e.target.value })}
                              placeholder="e.g. READ DOCUMENTATION"
                              className="w-full border border-[var(--rule)] p-2 bg-[var(--surface)] outline-none font-bold"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] uppercase font-semibold tracking-wider block mb-1">Target Link URL</label>
                            <input
                              type="url"
                              value={block.buttonUrl || ''}
                              onChange={(e) => updateBlock(block.id, { buttonUrl: e.target.value })}
                              placeholder="https://..."
                              className="w-full border border-[var(--rule)] p-2 bg-[var(--surface)] outline-none"
                            />
                          </div>
                        </div>
                      )}

                      {block.type === 'image' && (
                        <div className="space-y-3">
                          {block.imageUrl ? (
                            <div className="flex items-center gap-3 bg-[var(--surface)] p-2 border border-[var(--rule)]">
                              <img src={block.imageUrl} alt="Block Preview" className="w-20 h-14 object-cover border border-[var(--rule)]" />
                              <div className="flex-1 min-w-0">
                                <div className="text-[10px] font-semibold text-emerald-500 flex items-center gap-1">
                                  <Check size={12} /> Image Ready
                                </div>
                                <div className="text-[9px] font-mono text-[var(--ink-muted)] truncate" title={block.imageUrl}>
                                  {block.imageUrl}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => updateBlock(block.id, { imageUrl: '' })}
                                className="px-2 py-1 bg-red-500/10 text-red-500 border border-red-400 text-[9px] font-semibold uppercase hover:bg-red-200 cursor-pointer"
                              >
                                Clear
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <label className="flex-1 border border-dashed border-[var(--rule)] hover:border-[var(--rule)] p-3 bg-[var(--surface)] text-center cursor-pointer transition-all">
                                  <span className="text-[11px] font-semibold uppercase tracking-wider flex items-center justify-center gap-1.5">
                                    <Upload size={13} /> Click to Upload Image
                                  </span>
                                  <span className="text-[9px] text-[var(--ink-muted)] block mt-0.5 font-bold">PNG, JPG, WEBP, SVG</span>
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={async (e) => {
                                      const file = e.target.files?.[0];
                                      if (!file) return;
                                      try {
                                        const { data: { session } } = await supabase.auth.getSession();
                                        if (!session) throw new Error('Session expired.');
                                        const uniqueFileName = `${Date.now()}-${file.name.replace(/\s+/g, '_')}`;
                                        const res = await fetch(`/api/admin/upload/${uniqueFileName}`, {
                                          method: 'PUT',
                                          headers: {
                                            'Authorization': `Bearer ${session.access_token}`,
                                            'Content-Type': file.type
                                          },
                                          body: file
                                        });
                                        if (!res.ok) throw new Error('Upload failed');
                                        const publicUrl = `${window.location.origin}/api/images/${uniqueFileName}`;
                                        updateBlock(block.id, { imageUrl: publicUrl });
                                      } catch (err: any) {
                                        alert('Upload error: ' + err.message);
                                      }
                                    }}
                                  />
                                </label>
                              </div>
                              <div>
                                <label className="text-[10px] uppercase font-semibold tracking-wider block mb-1">Or Paste Direct / Google Drive URL</label>
                                <input
                                  type="url"
                                  value={block.imageUrl || ''}
                                  onChange={(e) => updateBlock(block.id, { imageUrl: convertDriveUrl(e.target.value) })}
                                  placeholder="https://drive.google.com/file/d/... or https://..."
                                  className="w-full border border-[var(--rule)] p-2 bg-[var(--surface)] outline-none text-xs"
                                />
                              </div>
                            </div>
                          )}
                          <div>
                            <label className="text-[10px] uppercase font-semibold tracking-wider block mb-1">Image Caption / Alt Text (Optional)</label>
                            <input
                              type="text"
                              value={block.imageCaption || ''}
                              onChange={(e) => updateBlock(block.id, { imageCaption: e.target.value })}
                              placeholder="e.g. Type specimen comparison"
                              className="w-full border border-[var(--rule)] p-2 bg-[var(--surface)] outline-none"
                            />
                          </div>
                        </div>
                      )}

                      {block.type === 'coupon' && (
                        <div className="space-y-4 bg-[var(--surface-subtle-opaque)] p-4 border border-[var(--rule)]">
                          {/* DEAL KIND TOGGLE: COUPON CODE VS STORE DISCOUNT PROMOTION */}
                          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold uppercase border-b border-[var(--rule)] pb-2">
                            <span className="text-[10px] opacity-70">Deal Type:</span>
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="radio"
                                name={`deal_kind_${block.id}`}
                                checked={block.dealKind !== 'promotion'}
                                onChange={() => updateBlock(block.id, { dealKind: 'coupon' })}
                              />
                              <span>Coupon Token Box (Code required)</span>
                            </label>
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="radio"
                                name={`deal_kind_${block.id}`}
                                checked={block.dealKind === 'promotion'}
                                onChange={() => {
                                  const topPromo = dbPromotions[0];
                                  updateBlock(block.id, {
                                    dealKind: 'promotion',
                                    promoId: topPromo ? topPromo.id : undefined,
                                    promoName: topPromo ? topPromo.name : (selectedEventName || 'Seasonal Promotion'),
                                    promoDiscount: topPromo ? topPromo.discount_percent : parseFloat(promoDiscountPercent) || 30,
                                    promoEndDate: topPromo ? topPromo.end_date : undefined,
                                    promoTarget: topPromo ? topPromo.type : 'global',
                                    couponCode: ''
                                  });
                                }}
                              />
                              <span>Store Discount Promotion (Direct discount, no code)</span>
                            </label>
                          </div>

                          {/* OPTION A: STORE DISCOUNT PROMOTION */}
                          {block.dealKind === 'promotion' ? (
                            <div className="space-y-3">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <label className="text-[11px] uppercase font-semibold tracking-wider flex items-center gap-1.5 text-[var(--ink)]">
                                  <Sparkles size={13} className="text-[var(--accent)]" /> Select Active Promotion from Database
                                </label>
                                <button
                                  type="button"
                                  onClick={() => setIsCreatingNewPromo(!isCreatingNewPromo)}
                                  className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)] hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus size={12} /> {isCreatingNewPromo ? 'Cancel New Promotion' : '+ Commission New Promotion'}
                                </button>
                              </div>

                              <select
                                value={block.promoId || ''}
                                onChange={(e) => {
                                  const selId = e.target.value;
                                  const found = dbPromotions.find(p => p.id === selId);
                                  if (found) {
                                    updateBlock(block.id, {
                                      promoId: found.id,
                                      promoName: found.name,
                                      promoDiscount: found.discount_percent,
                                      promoEndDate: found.end_date,
                                      promoTarget: found.type,
                                      couponCode: ''
                                    });
                                  } else {
                                    updateBlock(block.id, { promoId: '', couponCode: '' });
                                  }
                                }}
                                className="w-full border border-[var(--rule)] p-2 bg-[var(--surface)] outline-none font-semibold text-xs"
                              >
                                <option value="">-- Choose Promotion from Database ({dbPromotions.length} Active) --</option>
                                {dbPromotions.map(p => (
                                  <option key={p.id} value={p.id}>
                                    {p.name} — {p.discount_percent}% OFF ({p.type === 'global' ? 'Store-Wide' : 'Specific Fonts'}) {p.end_date ? `(Valid until ${p.end_date})` : ''}
                                  </option>
                                ))}
                              </select>

                              {/* PROMOTION CUSTOMIZATION FIELDS */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                <div>
                                  <label className="text-[9px] font-semibold uppercase block mb-1">Banner Title</label>
                                  <input
                                    type="text"
                                    value={block.promoName || ''}
                                    onChange={(e) => updateBlock(block.id, { promoName: e.target.value })}
                                    placeholder="e.g. SPECIAL FOUNDRY EVENT"
                                    className="w-full border border-[var(--rule)] p-2 text-xs font-semibold outline-none bg-[var(--surface)]"
                                  />
                                </div>
                                <div>
                                  <label className="text-[9px] font-semibold uppercase block mb-1">Discount Rate (%)</label>
                                  <input
                                    type="number"
                                    value={block.promoDiscount || 30}
                                    onChange={(e) => updateBlock(block.id, { promoDiscount: parseFloat(e.target.value) || 0 })}
                                    className="w-full border border-[var(--rule)] p-2 text-xs font-semibold outline-none bg-[var(--surface)]"
                                  />
                                </div>
                                <div>
                                  <label className="text-[9px] font-semibold uppercase block mb-1">Target Scope</label>
                                  <select
                                    value={block.promoTarget || 'global'}
                                    onChange={(e) => updateBlock(block.id, { promoTarget: e.target.value as any })}
                                    className="w-full border border-[var(--rule)] p-2 text-xs font-semibold outline-none bg-[var(--surface)]"
                                  >
                                    <option value="global">Store-wide (All Typefaces)</option>
                                    <option value="bundle">Specific Selected Typefaces</option>
                                  </select>
                                </div>
                                <div>
                                  <label className="text-[9px] font-semibold uppercase block mb-1">Expiry Date</label>
                                  <input
                                    type="date"
                                    value={block.promoEndDate || ''}
                                    onChange={(e) => updateBlock(block.id, { promoEndDate: e.target.value })}
                                    className="w-full border border-[var(--rule)] p-2 text-xs font-semibold outline-none bg-[var(--surface)] cursor-pointer"
                                  />
                                </div>
                              </div>
                              <div className="text-[10px] font-mono font-bold text-[var(--ink-secondary)] bg-[var(--surface)] p-2 border border-[var(--rule)]">
                                ℹ️ This section renders a clean promotional discount banner in the email. No coupon code token box is displayed.
                              </div>
                            </div>
                          ) : (
                            /* OPTION B: COUPON CODE TOKEN */
                            <>
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <label className="text-[11px] uppercase font-semibold tracking-wider flex items-center gap-1.5 text-[var(--ink)]">
                                  <Tag size={13} className="text-[var(--accent)]" /> Select Active Coupon from Database
                                </label>
                                <button
                                  type="button"
                                  onClick={() => setIsAddingNewCoupon(isAddingNewCoupon === block.id ? null : block.id)}
                                  className="text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)] hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus size={12} /> {isAddingNewCoupon === block.id ? 'Cancel New Coupon' : '+ Create New Coupon'}
                                </button>
                              </div>

                              {/* SELECT FROM DB COUPONS */}
                              <div>
                                <select
                                  value={block.couponCode || ''}
                                  onChange={(e) => {
                                    const selCode = e.target.value;
                                    const found = dbCoupons.find(c => c.code === selCode);
                                    if (found) {
                                      const urgency = computeUrgencyText(found);
                                      updateBlock(block.id, {
                                        couponCode: found.code,
                                        couponDiscount: found.discount_value,
                                        couponEndDate: found.end_date,
                                        couponMaxUses: found.max_uses,
                                        couponUrgencyText: urgency
                                      });
                                    } else {
                                      updateBlock(block.id, { couponCode: selCode });
                                    }
                                  }}
                                  className="w-full border border-[var(--rule)] p-2 bg-[var(--surface)] outline-none font-bold text-xs"
                                >
                                  <option value="">-- Choose Coupon from Database ({dbCoupons.length} Active) --</option>
                                  {dbCoupons.map(c => (
                                    <option key={c.id} value={c.code}>
                                      {c.code} — {c.discount_value}% OFF {c.end_date ? `(Valid until ${c.end_date})` : ''} {c.max_uses ? `[Limit: ${c.max_uses} uses]` : ''}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              {/* INLINE NEW COUPON CREATOR */}
                              {isAddingNewCoupon === block.id && (
                                <div className="border border-[var(--rule)] p-4 bg-[var(--surface-subtle-opaque)] space-y-3 mt-3">
                                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink)] border-b border-[var(--rule)] pb-1 flex items-center justify-between">
                                    <span>Register New Coupon to Supabase</span>
                                    <span className="text-[9px] text-[var(--accent)] font-bold">Auto-syncs with Promotions menu</span>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                      <label className="text-[9px] font-semibold uppercase block mb-1">Coupon Token</label>
                                      <input
                                        type="text"
                                        value={newCouponCode}
                                        onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                                        placeholder="e.g. VIP25OFF"
                                        className="w-full border border-[var(--rule)] p-2 text-xs font-bold uppercase outline-none"
                                      />
                                    </div>
                                    <div>
                                      <label className="text-[9px] font-semibold uppercase block mb-1">Discount (%)</label>
                                      <input
                                        type="number"
                                        value={newCouponDiscount}
                                        onChange={(e) => setNewCouponDiscount(e.target.value)}
                                        placeholder="25"
                                        className="w-full border border-[var(--rule)] p-2 text-xs font-bold outline-none"
                                      />
                                    </div>
                                    <div>
                                      <label className="text-[9px] font-semibold uppercase block mb-1">Max Redemptions / Uses</label>
                                      <input
                                        type="number"
                                        value={newCouponMaxUses}
                                        onChange={(e) => setNewCouponMaxUses(e.target.value)}
                                        placeholder="1"
                                        className="w-full border border-[var(--rule)] p-2 text-xs font-bold outline-none"
                                      />
                                    </div>
                                    <div>
                                      <label className="text-[9px] font-semibold uppercase block mb-1">Expiry Date</label>
                                      <input
                                        type="date"
                                        value={newCouponEndDate}
                                        onChange={(e) => setNewCouponEndDate(e.target.value)}
                                        className="w-full border border-[var(--rule)] p-2 text-xs font-bold outline-none cursor-pointer"
                                      />
                                    </div>
                                  </div>
                                  <div className="flex justify-end pt-1">
                                    <button
                                      type="button"
                                      onClick={() => handleCreateDbCoupon(block.id)}
                                      disabled={isSavingNewCoupon}
                                      className="px-4 py-2 bg-[var(--ink)] text-[var(--canvas)] text-[10px] uppercase font-semibold tracking-wider hover:bg-[var(--accent)] hover:text-[var(--ink)] border border-[var(--rule)] transition-all cursor-pointer disabled:opacity-40"
                                    >
                                      {isSavingNewCoupon ? 'Registering...' : 'Save & Link Coupon'}
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* DETECTED URGENCY TEXT */}
                              <div>
                                <label className="text-[9px] font-semibold uppercase tracking-wider block mb-1 text-[var(--ink-muted)]">
                                  Promotional Urgency Note (Auto-detected from expiry / usage limit)
                                </label>
                                <input
                                  type="text"
                                  value={block.couponUrgencyText || ''}
                                  onChange={(e) => updateBlock(block.id, { couponUrgencyText: e.target.value })}
                                  placeholder="e.g. ⏳ Limited Time: Valid until Oct 31 • ⚡ Strictly limited to 1 use"
                                  className="w-full border border-[var(--rule)] p-2 bg-[var(--surface)] outline-none text-xs font-bold"
                                />
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* LAUNCH BUTTON */}
            <div className="border border-[var(--rule)] p-5 bg-[var(--surface)] flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="text-xs">
                {selectedPreset === 'new_coupon' && targetMode === 'single' ? (
                  <div>
                    <span className="font-semibold text-[var(--ink)]">Delivery Mode: </span>
                    <span className="text-[var(--accent)] font-semibold text-sm">
                      Direct Single Patron Delivery (1 email)
                    </span>
                    <div className="text-[10px] text-[var(--ink-muted)] mt-0.5">
                      Recipient: <strong>{selectedBuyerName || 'Patron'}</strong> ({selectedBuyerEmail || 'no email'})
                    </div>
                  </div>
                ) : (
                  <div>
                    <span className="font-semibold text-[var(--ink)]">Batch Size Today: </span>
                    <span className="text-[var(--accent)] font-semibold text-sm">
                      {Math.min(getTargetAudienceCount(), data.gas.allowedToday)} emails
                    </span>
                    {getTargetAudienceCount() > data.gas.allowedToday && (
                      <div className="text-[10px] text-[var(--ink-muted)] mt-0.5">
                        Remaining {getTargetAudienceCount() - data.gas.allowedToday} emails queued for Day 2 continuation.
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleSendBroadcast()}
                disabled={
                  sending || 
                  data.gas.allowedToday === 0 ||
                  (selectedPreset === 'new_coupon' && targetMode === 'single' 
                    ? (!selectedBuyerEmail || !selectedBuyerEmail.includes('@')) 
                    : getTargetAudienceCount() === 0)
                }
                className="w-full md:w-auto px-8 py-3 bg-[var(--ink)] text-[var(--canvas)] text-xs uppercase font-semibold tracking-widest hover:bg-[var(--accent)] hover:text-[var(--ink)] border border-[var(--rule)] transition-all disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
              >
                {sending ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    Dispatching {selectedPreset === 'new_coupon' && targetMode === 'single' ? 'Private Deal...' : 'Batch...'}
                  </>
                ) : (
                  <>
                    <Send size={14} />
                    {selectedPreset === 'new_coupon' && targetMode === 'single'
                      ? 'Send Private Voucher Deal (1 Email)'
                      : 'Launch Broadcast Batch'}
                  </>
                )}
              </button>
            </div>
          </div>
        )}

      {/* TAB 2: CAMPAIGNS & MULTI-DAY QUEUE */}
      {activeTab === 'campaigns' && (
        <div className="space-y-6">
          <div className="border border-[var(--rule)] p-4 bg-[var(--surface)] flex items-center justify-between text-xs">
            <div>
              <span className="font-semibold uppercase">Multi-Day Queue Engine: </span>
              <span className="opacity-70">
                Large subscriber lists are split into daily batches. Completed emails are never duplicated on subsequent days.
              </span>
            </div>
            <div className="text-[var(--accent)] font-semibold whitespace-nowrap uppercase">
              Allowed Today: {data.gas.allowedToday} emails
            </div>
          </div>

          <div className="border border-[var(--rule)] p-4 bg-[var(--surface)] space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold uppercase">
                <Calendar size={14} className="text-[var(--accent)]" />
                <span>Automated Seasonal Promo Dispatch</span>
              </div>
              <span className="text-[11px] opacity-70">
                Daily Cron: 02:00 UTC (09:00 WIB) &bull; Triggers: Launch Day &amp; H-3 Before End
              </span>
            </div>
            {data.autoPromoStatus && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-t border-[var(--rule)] pt-2 opacity-85">
                <span>
                  Last check: <strong>{new Date(data.autoPromoStatus.checkedAt).toLocaleString()}</strong> &bull; Status: <strong className="uppercase">{data.autoPromoStatus.status}</strong>
                  {data.autoPromoStatus.activeName ? ` · ${data.autoPromoStatus.activeName}` : ''}
                  {data.autoPromoStatus.error ? ` · Error: ${data.autoPromoStatus.error}` : ''}
                </span>
                {data.autoPromoStatus.nextH3Date && (
                  <span className="text-[var(--accent)] font-semibold">
                    Next H-3 Auto Send: {data.autoPromoStatus.nextH3Date} (09:00 WIB)
                  </span>
                )}
              </div>
            )}
            {Object.keys(data.autoPromoLog || {}).length === 0 ? (
              <div className="text-[11px] opacity-60 border-t border-[var(--rule)] pt-2">
                No automated seasonal promo dispatches logged yet.
              </div>
            ) : (
              <div className="divide-y divide-[var(--rule)] border-t border-[var(--rule)] pt-1">
                {Object.entries(data.autoPromoLog || {})
                  .sort((a, b) => new Date(b[1].sentAt).getTime() - new Date(a[1].sentAt).getTime())
                  .map(([key, entry]) => (
                    <div key={key} className="py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-1.5 py-0.5 text-[9px] font-semibold uppercase border border-[var(--rule)] ${entry.phase === 'launch' ? 'bg-emerald-300 text-[var(--ink)]' : 'bg-amber-300 text-[var(--ink)]'}`}>
                          {entry.phase === 'launch' ? 'LAUNCH' : 'H-3'}
                        </span>
                        <span className="font-semibold">{entry.code}</span>
                        <span className="opacity-60">({key})</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-emerald-500 font-semibold">
                          {entry.count}{typeof entry.totalTarget === 'number' ? ` / ${entry.totalTarget}` : ''} sent
                        </span>
                        {entry.errorCount ? (
                          <span className="text-red-500 font-semibold">
                            {entry.errorCount} failed{entry.lastError ? ` (${entry.lastError})` : ''}
                          </span>
                        ) : null}
                        <span className="opacity-60">{new Date(entry.sentAt).toLocaleString()}</span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {data.campaigns.length === 0 ? (
            <div className="border border-[var(--rule)] p-12 text-center text-xs opacity-60">
              NO BROADCAST CAMPAIGNS CREATED YET. COMPOSE YOUR FIRST DISPATCH ABOVE.
            </div>
          ) : (
            <div className="space-y-4">
              {data.campaigns.map((camp) => {
                const total = camp.totalTarget || camp.sentEmails.length;
                const sent = (camp.sentEmails || []).length;
                const remaining = Math.max(0, total - sent);
                const percent = total > 0 ? Math.round((sent / total) * 100) : 100;
                const canContinue = remaining > 0 && data.gas.allowedToday > 0;

                return (
                  <div key={camp.id} className="border border-[var(--rule)] p-6 bg-[var(--surface)] space-y-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--rule)] pb-4">
                      <div>
                        <div className="flex items-center gap-3">
                          <h3 className="font-semibold text-lg uppercase">{camp.title || camp.subject}</h3>
                          {camp.preset === 'auto_promo' && (
                            <span className="text-[9px] px-2 py-0.5 uppercase font-semibold border border-[var(--rule)] bg-[var(--accent)] text-[var(--on-accent)]">
                              Auto Cron
                            </span>
                          )}
                          <span className={`text-[9px] px-2 py-0.5 uppercase font-semibold border border-[var(--rule)] ${ camp.status === 'completed' ? 'bg-emerald-300 text-[var(--ink)]' : 'bg-amber-300 text-[var(--ink)]' }`}>
                            {camp.status === 'completed' ? 'Completed' : 'In Progress (Queued)'}
                          </span>
                        </div>
                        <div className="text-[11px] opacity-60 mt-1">
                          Subject: {camp.subject} &bull; Audience: {camp.audience.toUpperCase()} &bull; Created: {new Date(camp.created_at).toLocaleDateString()}
                        </div>
                      </div>

                      {remaining > 0 ? (
                        <button
                          onClick={() => handleSendBroadcast(camp.id)}
                          disabled={sending || !canContinue}
                          className="px-5 py-2.5 bg-[var(--ink)] text-[var(--canvas)] text-xs uppercase font-semibold tracking-wider hover:bg-[var(--accent)] hover:text-[var(--ink)] border border-[var(--rule)] transition-all disabled:opacity-40 flex items-center gap-2 cursor-pointer self-start md:self-auto"
                        >
                          <Send size={12} />
                          Continue Next Batch ({Math.min(remaining, data.gas.allowedToday)} emails)
                        </button>
                      ) : (
                        <span className="text-emerald-500 font-bold text-xs flex items-center gap-1.5 uppercase">
                          <CheckCircle2 size={16} /> All Recipients Reached
                        </span>
                      )}
                    </div>

                    {/* PROGRESS BAR */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-bold">
                        <span>Progress: {sent} / {total} sent</span>
                        <span>{percent}%</span>
                      </div>
                      <div className="w-full bg-[var(--surface-subtle)] h-3 border border-[var(--rule)] overflow-hidden">
                        <div 
                          className="bg-[var(--accent)] h-full transition-all" 
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] opacity-60 pt-0.5">
                        <span>Remaining: {remaining} emails</span>
                        <span>Last Batch: {camp.last_batch_at ? new Date(camp.last_batch_at).toLocaleString() : 'N/A'}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SENT DELIVERY AUDIT LOGS */}
      {activeTab === 'logs' && (
        <div className="space-y-4">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <input
              type="text"
              value={logSearch}
              onChange={(e) => setLogSearch(e.target.value)}
              placeholder="Search recipient email, campaign title, or GAS account..."
              className="w-full md:w-96 border border-[var(--rule)] p-2.5 text-xs bg-[var(--surface)] outline-none font-bold"
            />
            <span className="text-xs opacity-60 font-bold">Showing {filteredLogs.length} Delivery Records</span>
          </div>

          <div className="border border-[var(--rule)] overflow-x-auto bg-[var(--surface)]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--ink)] text-[var(--canvas)] uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="p-3">Timestamp</th>
                  <th className="p-3">Campaign</th>
                  <th className="p-3">Recipient Email</th>
                  <th className="p-3">Sender Account</th>
                  <th className="p-3 text-center">Delivery Status</th>
                  <th className="p-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center opacity-50">
                      NO DELIVERY LOGS MATCHING CRITERIA.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((log, i) => (
                    <tr 
                      key={i} 
                      onClick={() => setSelectedLog(log)}
                      className="hover:bg-[var(--surface-subtle)] cursor-pointer transition-colors"
                      title="Click to preview exact delivered email design"
                    >
                      <td className="p-3 whitespace-nowrap opacity-70">
                        {new Date(log.sent_at).toLocaleString()}
                      </td>
                      <td className="p-3 font-semibold text-[var(--ink)]">
                        {log.campaignTitle}
                      </td>
                      <td className="p-3 font-bold text-[var(--ink)]">
                        {log.email}
                      </td>
                      <td className="p-3 text-[var(--ink-muted)]">
                        {log.gas}
                      </td>
                      <td className="p-3 text-center whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-[var(--ink)] bg-emerald-300 px-2 py-0.5 border border-[var(--rule)] font-semibold text-[10px]">
                          <Check size={11} /> DELIVERED
                        </span>
                      </td>
                      <td className="p-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLog(log);
                          }}
                          className="px-2.5 py-1 border border-[var(--rule)] bg-[var(--surface)] hover:bg-[var(--accent)] hover:text-white text-[9px] font-semibold uppercase tracking-wider inline-flex items-center gap-1.5 transition-all cursor-pointer"
                          title="View live broadcast email preview"
                        >
                          <Eye size={12} />
                          <span>View Email</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: LIVE BROADCAST DISPATCH EMAIL PREVIEW */}
      {/* ========================================================================= */}
      {selectedLog && (() => {
        const camp = (data.campaigns || []).find(c => c.id === selectedLog.campaignId);
        const tData = camp?.templateData || {};
        const pPreset = camp?.preset || 'custom';
        const pBlocks: BroadcastBlock[] = Array.isArray(tData.blocks) && tData.blocks.length > 0 
          ? tData.blocks 
          : getDefaultPresetBlocks(pPreset);

        return (
          <div className="fixed inset-0 z-[99999] bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-hidden">
            <div className="bg-[var(--surface)] border-3 border-[var(--rule)] w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in duration-200">
              
              {/* Modal Header */}
              <div className="p-4 sm:p-5 border-b border-[var(--rule)] bg-[var(--surface-subtle)] text-[var(--ink)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-[var(--accent)] !text-[var(--on-accent)] font-semibold">
                      DELIVERED BROADCAST
                    </span>
                    <span className="font-mono text-xs font-semibold tracking-wider text-[var(--ink)]">
                      {selectedLog.campaignTitle}
                    </span>
                  </div>
                  <div className="text-xs font-sans mt-1 text-[var(--ink-secondary)] flex flex-wrap items-center gap-x-3 gap-y-1 font-medium">
                    <span>Recipient: <strong className="text-[var(--ink)]">{selectedLog.email}</strong></span>
                    <span className="opacity-50">•</span>
                    <span>Sender: <strong className="text-[var(--accent)] font-mono">{selectedLog.gas}</strong></span>
                    <span className="opacity-50">•</span>
                    <span>Sent: <strong className="text-[var(--ink)]">{new Date(selectedLog.sent_at).toLocaleString()}</strong></span>
                  </div>
                </div>

                {/* View Controls & Close */}
                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <div className="flex items-center border border-[var(--rule)] p-0.5 bg-[var(--surface)]">
                    <button
                      type="button"
                      onClick={() => setLogPreviewDevice('desktop')}
                      className={`px-2.5 py-1 text-[10px] uppercase font-semibold transition-all cursor-pointer ${ logPreviewDevice === 'desktop' ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]' }`}
                    >
                      Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setLogPreviewDevice('mobile')}
                      className={`px-2.5 py-1 text-[10px] uppercase font-semibold transition-all cursor-pointer ${ logPreviewDevice === 'mobile' ? 'bg-[var(--ink)] text-[var(--canvas)]' : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]' }`}
                    >
                      Mobile
                    </button>
                  </div>

                  <button
                    onClick={() => setSelectedLog(null)}
                    className="p-1.5 border border-[var(--rule)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--ink)] hover:text-[var(--canvas)] transition-colors cursor-pointer ml-1"
                    title="Close preview"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {/* Modal Body: Authentic Rendered Broadcast Container */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-[var(--canvas)] flex justify-center min-h-[500px]">
                <div 
                  className={`transition-all duration-300 bg-[var(--surface)] border border-[var(--rule)] p-6 sm:p-8 font-sans text-[var(--ink)] ${ logPreviewDevice === 'desktop' ? 'w-full max-w-[620px]' : 'w-[375px]' }`}
                >
                  {/* Header Branding */}
                  <div className="text-center pb-5 mb-5 border-b border-[var(--rule)]">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.25em] text-[var(--accent)] mb-1">
                      OFFICIAL FOUNDRY DISPATCH
                    </div>
                    <div className="font-semibold text-2xl tracking-tight uppercase">
                      SUBQI STUDIO
                    </div>
                    <div className="text-[9px] font-mono tracking-widest text-[var(--ink-muted)] uppercase mt-1">
                      CONTEMPORARY &amp; EDITORIAL TYPE DESIGN
                    </div>
                  </div>

                  {/* Rendered Modular Blocks */}
                  {pBlocks.map((block, idx) => {
                    if (block.type === 'heading') {
                      return (
                        <div key={block.id || idx} className="text-center my-6">
                          <h2 className="font-semibold text-xl uppercase tracking-tight leading-tight">
                            {block.title || tData.title || "MAIN HEADLINE"}
                          </h2>
                          {(block.subtitle || tData.subtitle) && (
                            <p className="text-xs font-bold text-[var(--accent)] mt-1 tracking-wide uppercase">
                              {block.subtitle || tData.subtitle}
                            </p>
                          )}
                        </div>
                      );
                    }

                    if (block.type === 'text') {
                      return (
                        <div key={block.id || idx} className="text-xs leading-relaxed text-[var(--ink-secondary)] whitespace-pre-line my-4 font-normal">
                          {block.text || tData.bodyText || "Broadcast message content."}
                        </div>
                      );
                    }

                    if (block.type === 'button') {
                      return (
                        <div key={block.id || idx} className="text-center my-6">
                          <span className="inline-block bg-[var(--ink)] text-[var(--canvas)] text-[10px] font-semibold uppercase tracking-[0.15em] px-6 py-3 border border-[var(--rule)]">
                            {block.buttonText || tData.buttonText || "EXPLORE ARCHIVE"} &rarr;
                          </span>
                        </div>
                      );
                    }

                    if (block.type === 'image') {
                      const img = block.imageUrl || tData.bannerUrl;
                      return img ? (
                        <div key={block.id || idx} className="my-6 text-center">
                          <div className="border border-[var(--rule)] overflow-hidden inline-block w-full">
                            <img src={img} alt={block.imageCaption || "Specimen image"} className="w-full h-auto object-cover" />
                          </div>
                          {block.imageCaption && (
                            <div className="text-[10px] font-mono text-[var(--ink-muted)] mt-1">
                              {block.imageCaption}
                            </div>
                          )}
                        </div>
                      ) : null;
                    }

                    if (block.type === 'coupon') {
                      if (block.dealKind === 'promotion') {
                        const pName = block.promoName || 'SPECIAL STORE PROMOTION';
                        const pDiscount = block.promoDiscount ? `${block.promoDiscount}% OFF` : 'SPECIAL DISCOUNT';
                        const pScope = block.promoTarget === 'bundle' ? 'ON SELECTED EDITORIAL TYPEFACES' : 'STORE-WIDE ON ALL TYPEFACES';
                        const pUrgency = block.promoEndDate ? `Valid until ${new Date(block.promoEndDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}` : '';
                        return (
                          <div key={block.id || idx} className="border border-[var(--rule)] bg-[var(--surface-subtle)] p-6 text-center my-6">
                            <div className="text-[10px] uppercase tracking-[0.25em] text-[var(--accent)] font-semibold mb-3">
                              {pName}
                            </div>
                            <div>
                              <div className="inline-block bg-[var(--ink)] text-[var(--canvas)] border border-[var(--rule)] px-6 py-2.5 font-semibold text-3xl sm:text-4xl tracking-tight leading-none">
                                {pDiscount}
                              </div>
                            </div>
                            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--ink)] mt-3.5 mb-1">
                              {pScope}
                            </div>
                            <div className="text-[11px] font-mono font-bold text-[var(--ink-muted)] mt-1 uppercase tracking-wide">
                              No coupon code required.
                            </div>
                            {pUrgency && (
                              <div className="mt-3 text-[10px] font-semibold bg-[var(--accent-tint)] text-[var(--accent)] inline-block px-3 py-1 border border-[var(--rule)]">
                                ⏳ {pUrgency}
                              </div>
                            )}
                          </div>
                        );
                      }
                      const cCode = block.couponCode || tData.couponCode || 'VIP25OFF';
                      const cDiscount = block.couponDiscount ? `${block.couponDiscount}% OFF` : '';
                      const cUrgency = block.couponUrgencyText || '';
                      return (
                        <div key={block.id || idx} className="border border-dashed border-[var(--rule)] bg-[var(--surface-subtle)] p-5 text-center my-6">
                          <div className="text-[9px] uppercase tracking-[0.2em] text-[var(--accent)] font-semibold mb-1">
                            EXCLUSIVE PRIVILEGE VOUCHER
                          </div>
                          {cDiscount && (
                            <div className="font-semibold text-2xl text-[var(--ink)] my-1">
                              {cDiscount}
                            </div>
                          )}
                          <div className="font-mono text-xl font-semibold bg-[var(--accent-tint)] text-[var(--accent)] inline-block px-4 py-1.5 border border-[var(--rule)] tracking-widest my-1">
                            {cCode}
                          </div>
                          <div className="text-[10px] font-bold text-[var(--ink-muted)] mt-1.5">
                            Apply this token at checkout to claim your archival discount.
                          </div>
                          {cUrgency && (
                            <div className="mt-2 text-[9px] font-semibold text-[var(--ink)] bg-[var(--surface)] inline-block px-2.5 py-1 border border-[var(--rule)]">
                              {cUrgency}
                            </div>
                          )}
                        </div>
                      );
                    }
                    return null;
                  })}

                  {/* Footer */}
                  <div className="text-center pt-4 border-t border-[var(--rule)] text-[10px] text-[var(--ink-muted)] font-medium leading-relaxed">
                    <div className="font-semibold text-[var(--ink)] uppercase tracking-wider mb-0.5">
                      Subqi Studio
                    </div>
                    <div>You are receiving this communication as a registered buyer or subscriber.</div>
                    <div className="text-[10px] opacity-75 mt-1">Unsubscribe link auto-inserted per recipient · Free trials require active subscription</div>
                  </div>
                </div>
              </div>

              {/* Modal Footer info */}
              <div className="p-3 border-t border-[var(--rule)] bg-[var(--surface-subtle)] text-[10px] font-mono font-bold text-[var(--ink-secondary)] flex items-center justify-between">
                <div>
                  Delivered To: <strong className="text-[var(--ink)]">{selectedLog.email}</strong> •{' '}
                  Via Relay: <strong className="text-[var(--ink)]">{selectedLog.gas}</strong>
                </div>
                <button
                  onClick={() => setSelectedLog(null)}
                  className="text-[var(--ink)] font-semibold hover:underline cursor-pointer uppercase tracking-wider"
                >
                  Close Viewer ✕
                </button>
              </div>

            </div>
          </div>
        );
      })()}

    </div>
  );
}
