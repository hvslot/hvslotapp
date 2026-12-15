import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  PackageCheck,
  Phone,
  Plus,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  CatalogSearchFilterBar,
  type CatalogModeFilter,
} from '../../components/storefront/CatalogSearchFilterBar';
import { FourBlockBookingForm } from '../../components/storefront/FourBlockBookingForm';
import { GuestChatDrawer } from '../../components/storefront/GuestChatDrawer';
import { PendingSetupScreen } from '../../components/storefront/PendingSetupScreen';
import { PublicStorefrontShell } from '../../components/storefront/PublicStorefrontShell';
import { QuickOverviewAndFaq } from '../../components/storefront/QuickOverviewAndFaq';
import { ReviewsSection } from '../../components/storefront/ReviewsSection';
import { PinnedAnnouncementBar, UpdatesShowcase } from '../../components/storefront/UpdatesShowcase';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  getLocalizedBusinessInfoText,
  getLocalizedItemText,
} from '../../i18n/translations';
import { buildTelUrl, buildWhatsAppReconfirmUrl } from '../../services/bookingService';
import { getBrandModeCapabilities } from '../../services/catalogService';
import { isUpdateActive } from '../../services/updateService';
import type { BrandTemplateProps } from '../registry';
import type {
  BookingCartItem,
  BookingIntentMode,
  BrandProductItem,
  BrandUpdatePost,
} from '../../types/hvslot';
import {
  buildBrandItemUrl,
  findBrandItemByRefCode,
  formatCatalogPrice,
  getProductRefCode,
  isCatalogItemVisible,
  sortCatalogItems,
} from '../../utils/seo';

export function PreOrderDefaultBookingTemplate({
  brandDoc,
  lang: propLang,
  onChangeLang,
  bookings,
  reviews,
  updates,
  initialMode,
  initialItemCode,
  initialUpdateId,
  initialReviewCode,
  initialLookupCode,
  onCreateBooking,
  onSendBookingMessage,
  onAddAttachment,
  onLookupRemoteCode,
  onSubmitReview,
}: BrandTemplateProps) {
  const { lang: contextLang, t } = useLanguage();
  const activeLang = propLang || contextLang;
  const localizedInfo = getLocalizedBusinessInfoText(brandDoc.businessInfo, activeLang);

  const { supportsPreorder, defaultRecordMode } = getBrandModeCapabilities(brandDoc);

  const activeProducts = useMemo(
    () =>
      supportsPreorder
        ? sortCatalogItems(brandDoc.products.filter(isCatalogItemVisible)).map((prod, idx) => ({
            prod,
            refCode: getProductRefCode(prod, idx),
          }))
        : [],
    [brandDoc.products, supportsPreorder]
  );

  const defaultMode: BookingIntentMode =
    initialMode && brandDoc.enabledModes.includes(initialMode)
      ? initialMode
      : defaultRecordMode;

  const [activeMode, setActiveMode] = useState<BookingIntentMode>(defaultMode);
  const [selectedProductId, setSelectedProductId] = useState(
    activeProducts[0]?.prod.id || ''
  );
  const [cartItems, setCartItems] = useState<BookingCartItem[]>(() => {
    const first = activeProducts.find((x) => x.prod.stockStatus !== 'sold_out');
    if (!first) return [];
    const { prod, refCode } = first;
    const spec1 = prod.defaultSpec1 || prod.spec1Opts[0] || 'Standard';
    const spec2 = prod.spec2Opts[0] || { label: 'Standard', deltaPriceVnd: 0 };
    const label =
      prod.variants?.[0]?.label || (spec1 === spec2.label ? spec1 : `${spec1} · ${spec2.label}`);
    const price = prod.variants?.[0]?.priceVnd ?? prod.basePriceVnd + (spec2.deltaPriceVnd || 0);
    return [
      {
        id: prod.id,
        kind: 'product',
        refCode,
        name: getLocalizedItemText(prod, activeLang).name,
        variantLabel: label,
        unitPrice: price,
        quantity: 1,
        lineTotal: price,
      },
    ];
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<CatalogModeFilter>('all');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [highlightedRefCode, setHighlightedRefCode] = useState('');
  const [copiedRefCode, setCopiedRefCode] = useState<string>('');
  const [copiedLinkRef, setCopiedLinkRef] = useState<string>('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [chatDrawerOpen, setChatDrawerOpen] = useState(Boolean(initialLookupCode));
  const [chatInitialTab, setChatInitialTab] = useState<'chat' | 'lookup'>(
    initialLookupCode ? 'lookup' : 'chat'
  );
  const [chatBookingCode, setChatBookingCode] = useState(initialLookupCode || '');
  const [activePolicyModal, setActivePolicyModal] = useState<
    'about' | 'terms' | 'privacy' | 'shipping' | 'return' | 'contact' | null
  >(null);

  const addProductToCart = (prod: BrandProductItem, refCode: string) => {
    if (prod.stockStatus === 'sold_out') return;
    const spec1 = prod.defaultSpec1 || prod.spec1Opts[0] || 'Standard';
    const spec2 = prod.spec2Opts[0] || { label: 'Standard', deltaPriceVnd: 0 };
    const label =
      prod.variants?.[0]?.label || (spec1 === spec2.label ? spec1 : `${spec1} · ${spec2.label}`);
    const price = prod.variants?.[0]?.priceVnd ?? prod.basePriceVnd + (spec2.deltaPriceVnd || 0);
    const locName = getLocalizedItemText(prod, activeLang).name;

    setSelectedProductId(prod.id);
    setActiveMode('preorder');
    setHighlightedRefCode(refCode);

    setCartItems((prev) => {
      const idx = prev.findIndex((i) => i.kind === 'product' && i.id === prod.id);
      if (idx >= 0) {
        const next = [...prev];
        const qty = Math.min(50, next[idx].quantity + 1);
        next[idx] = { ...next[idx], quantity: qty, lineTotal: qty * next[idx].unitPrice };
        return next;
      }
      return [
        ...prev,
        {
          id: prod.id,
          kind: 'product',
          refCode,
          name: locName,
          variantLabel: label,
          unitPrice: price,
          quantity: 1,
          lineTotal: price,
        },
      ];
    });
  };

  useEffect(() => {
    if (initialLookupCode) {
      setChatBookingCode(initialLookupCode);
      setChatInitialTab('lookup');
      setChatDrawerOpen(true);
    }
  }, [initialLookupCode]);

  useEffect(() => {
    if (!initialItemCode) return;
    const match = findBrandItemByRefCode(brandDoc, initialItemCode);
    if (!match || match.kind !== 'product') return;
    setSearchQuery('');
    setModeFilter('all');
    setSelectedCategory('All');
    addProductToCart(match.product, match.refCode);
    const timer = window.setTimeout(() => {
      document
        .getElementById(`item-${match.refCode}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialItemCode, brandDoc]);

  const categories = useMemo(
    () => Array.from(new Set(activeProducts.map((x) => x.prod.category))).filter(Boolean),
    [activeProducts]
  );

  const needle = searchQuery.trim().toLowerCase();
  const filteredProducts = useMemo(() => {
    return activeProducts.filter(({ prod, refCode }) => {
      if (selectedCategory !== 'All' && prod.category !== selectedCategory) return false;
      if (!needle) return true;
      const loc = getLocalizedItemText(prod, activeLang);
      return (
        loc.name.toLowerCase().includes(needle) ||
        prod.name.toLowerCase().includes(needle) ||
        prod.category.toLowerCase().includes(needle) ||
        loc.description.toLowerCase().includes(needle) ||
        prod.partnerOrigin.toLowerCase().includes(needle) ||
        refCode.toLowerCase().includes(needle)
      );
    });
  }, [activeProducts, selectedCategory, needle, activeLang]);

  if (brandDoc.status === 'pending_setup' || brandDoc.subdomainStatus === 'pending') {
    return <PendingSetupScreen brandDoc={brandDoc} />;
  }

  const scrollToForm = () => {
    document.getElementById('preorder-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCopyRefCode = async (refCode: string) => {
    try {
      await navigator.clipboard.writeText(refCode);
      setCopiedRefCode(refCode);
      window.setTimeout(() => setCopiedRefCode(''), 2000);
    } catch {
      // Ignore
    }
  };

  const handleCopyItemLink = async (refCode: string) => {
    const shareUrl = buildBrandItemUrl(brandDoc.brandSlug, refCode, 'preorder', true);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLinkRef(refCode);
      window.setTimeout(() => setCopiedLinkRef(''), 2000);
    } catch {
      // Ignore
    }
  };

  const handleTriggerOffer = (post: BrandUpdatePost) => {
    setActiveMode(post.ctaType === 'inquiry' ? 'inquiry' : 'preorder');
    if (post.linkedItemId) {
      const match = activeProducts.find((x) => x.prod.id === post.linkedItemId);
      if (match) addProductToCart(match.prod, match.refCode);
    }
    scrollToForm();
  };

  const openDrawer = (tab: 'chat' | 'lookup' = 'chat', bookingCode?: string) => {
    setChatInitialTab(tab);
    if (bookingCode) setChatBookingCode(bookingCode);
    setChatDrawerOpen(true);
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const whatsappNumber = brandDoc.businessInfo.whatsapp || '+84 899 945 679';
  const whatsappUrl = buildWhatsAppReconfirmUrl(
    whatsappNumber,
    `Hi ${brandDoc.businessName}! I would like to inquire about pre-ordering curated products.`
  );

  const cartSummary = {
    count: cartItems.reduce((sum, i) => sum + i.quantity, 0),
    totalLabel: formatCatalogPrice(
      cartItems.reduce((sum, i) => sum + i.lineTotal, 0),
      activeProducts[0]?.prod.currency || 'VND',
      t.common.freeInquiry
    ),
  };

  const leftContent = (
    <div className="space-y-10">
      {/* Brand Hero */}
      <section
        id="home"
        className="scroll-mt-32 bg-white border border-champagne/40 rounded-2xl overflow-hidden shadow-xs"
      >
        {brandDoc.media.heroUrl && (
          <div className="aspect-[16/7] w-full bg-cream border-b border-champagne/25 overflow-hidden">
            <img
              src={brandDoc.media.heroUrl}
              alt={brandDoc.businessName}
              className="w-full h-full object-cover"
            />
          </div>
        )}
        <div className="p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-champagne">
              {brandDoc.category} · {brandDoc.brandSlug}.hvslot.com
            </div>
            <h1 className="text-2xl sm:text-4xl font-bold text-espresso tracking-tight leading-tight">
              {brandDoc.businessName}
            </h1>
            <p className="text-sm sm:text-base text-slate leading-relaxed">
              {localizedInfo.tagline}
            </p>
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-espresso pt-1">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <MapPin className="w-4 h-4 text-champagne shrink-0" />
              <span>{brandDoc.businessInfo.location}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Clock className="w-4 h-4 text-champagne shrink-0" />
              <span>{localizedInfo.hours}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Phone className="w-4 h-4 text-champagne shrink-0" />
              <span>{whatsappNumber}</span>
            </span>
          </div>

          {/* 4-Pillar Trust Strip */}
          {brandDoc.businessInfo.trustPillars.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-3 border-t border-champagne/20">
              {brandDoc.businessInfo.trustPillars.map((pillar) => (
                <div
                  key={pillar}
                  className="flex items-center gap-2 text-xs font-semibold text-espresso"
                >
                  <ShieldCheck className="w-4 h-4 text-champagne shrink-0" />
                  <span>{pillar}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Visual 3-Step "How to Pre-Order" Guide */}
      <section className="bg-cream border border-champagne/50 rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <PackageCheck className="w-5 h-5 text-champagne" />
          <h2 className="text-sm font-bold text-espresso uppercase tracking-wider">
            How to Pre-Order in 3 Simple Steps
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="bg-white rounded-xl border border-champagne/40 p-3.5 space-y-1.5 shadow-xs">
            <div className="font-bold text-espresso inline-flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-sunburst text-espresso flex items-center justify-center font-bold text-[11px]">
                1
              </span>
              <span>Note Product Ref</span>
            </div>
            <p className="text-slate leading-relaxed">
              Browse products below and copy the <strong className="text-espresso">Ref Code</strong> (e.g. HVS-P01).
            </p>
          </div>

          <div className="bg-white rounded-xl border border-champagne/40 p-3.5 space-y-1.5 shadow-xs">
            <div className="font-bold text-espresso inline-flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-sunburst text-espresso flex items-center justify-center font-bold text-[11px]">
                2
              </span>
              <span>Fill Pre-Order Form</span>
            </div>
            <p className="text-slate leading-relaxed">
              Select quantity, shipping/pickup date, and preferred contact channel on the right.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-champagne/40 p-3.5 space-y-1.5 shadow-xs">
            <div className="font-bold text-espresso inline-flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-sunburst text-espresso flex items-center justify-center font-bold text-[11px]">
                3
              </span>
              <span>Zero Upfront Pay</span>
            </div>
            <p className="text-slate leading-relaxed">
              Submit instantly with zero deposit. Payment or COD is arranged after confirmation.
            </p>
          </div>
        </div>
      </section>

      {/* Curated Product Catalog */}
      <div id="products" className="scroll-mt-32 space-y-8">
        {activeProducts.length > 0 && (
          <CatalogSearchFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            modeFilter="products"
            onModeFilterChange={() => {}}
            hasServices={false}
            hasProducts={true}
            categories={categories}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            totalMatchingCount={filteredProducts.length}
          />
        )}

        {filteredProducts.length > 0 && (
          <section aria-label="Curated Products" className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-champagne/25 pb-2">
              <h2 className="text-xl font-bold text-espresso tracking-tight">Curated Product Catalog</h2>
              <span className="text-xs text-slate tabular-nums">
                {filteredProducts.length} items · Pay after confirmation
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {filteredProducts.map(({ prod, refCode }) => {
                const loc = getLocalizedItemText(prod, activeLang);
                const qtyInCart = cartItems
                  .filter((c) => c.kind === 'product' && c.id === prod.id)
                  .reduce((s, c) => s + c.quantity, 0);
                const isDeepLinked = highlightedRefCode === refCode;
                const isCopiedRef = copiedRefCode === refCode;
                const isCopiedLink = copiedLinkRef === refCode;
                const soldOut = prod.stockStatus === 'sold_out';
                const isExpanded = Boolean(expandedIds[`prod-${prod.id}`]);

                return (
                  <article
                    key={prod.id}
                    id={`item-${refCode}`}
                    className={`bg-white rounded-xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4 transition ${
                      isDeepLinked
                        ? 'border-champagne ring-2 ring-sunburst bg-sunburst/10'
                        : qtyInCart > 0
                          ? 'border-espresso ring-1 ring-espresso'
                          : 'border-champagne/35 hover:border-champagne'
                    }`}
                  >
                    <div className="flex gap-3.5 min-w-0 flex-1">
                      {prod.imageUrl && (
                        <img
                          src={prod.imageUrl}
                          alt={loc.name}
                          loading="lazy"
                          className="w-20 h-20 rounded-lg object-cover border border-champagne/25 shrink-0"
                        />
                      )}
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-champagne">
                          <button
                            type="button"
                            onClick={() => handleCopyRefCode(refCode)}
                            title="Click to copy Ref Code"
                            className="font-mono bg-cream px-2 py-0.5 rounded border border-champagne/40 text-espresso hover:bg-sunburst/40 inline-flex items-center gap-1 transition"
                          >
                            <span>Ref: {refCode}</span>
                            {isCopiedRef && <Check className="w-3 h-3 text-champagne" />}
                          </button>
                          <span>·</span>
                          <span className="uppercase tracking-wider">{prod.category}</span>
                          {prod.partnerOrigin && (
                            <>
                              <span>·</span>
                              <span className="text-slate font-medium">{prod.partnerOrigin}</span>
                            </>
                          )}
                        </div>

                        <h3 className="text-base font-bold text-espresso">{loc.name}</h3>

                        <p
                          className={`text-xs sm:text-sm text-slate leading-relaxed ${
                            isExpanded ? '' : 'line-clamp-2'
                          }`}
                        >
                          {loc.description}
                        </p>

                        {prod.spec1Opts && prod.spec1Opts.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {prod.spec1Opts.map((opt) => (
                              <span
                                key={opt}
                                className="text-[11px] font-semibold bg-cream border border-champagne/40 px-2.5 py-0.5 rounded-lg text-espresso"
                              >
                                {opt}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                      <div className="text-base font-bold text-espresso tabular-nums">
                        {formatCatalogPrice(
                          prod.basePriceVnd,
                          prod.currency || 'VND',
                          t.common.freeInquiry
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopyItemLink(refCode)}
                          title="Copy Link"
                          className="min-h-[36px] px-2.5 rounded-lg bg-cream border border-champagne/45 hover:border-champagne text-[11px] font-bold text-espresso inline-flex items-center gap-1 transition"
                        >
                          {isCopiedLink ? (
                            <>
                              <Check className="w-3 h-3 text-champagne" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Link2 className="w-3 h-3 text-champagne" />
                              <span>Link</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={soldOut}
                          onClick={() => addProductToCart(prod, refCode)}
                          className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 transition disabled:opacity-45 disabled:cursor-not-allowed ${
                            qtyInCart > 0
                              ? 'bg-espresso text-white'
                              : 'bg-sunburst hover:brightness-95 text-espresso'
                          }`}
                        >
                          {soldOut ? (
                            <span>Sold Out</span>
                          ) : qtyInCart > 0 ? (
                            <span>Added ({qtyInCart})</span>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add to Pre-Order</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      <UpdatesShowcase
        updates={updates}
        initialOpenUpdateId={initialUpdateId}
        onTriggerOffer={handleTriggerOffer}
      />

      <QuickOverviewAndFaq
        brandDoc={brandDoc}
        onSelectService={() => {}}
        onSelectProduct={(id) => {
          const found = activeProducts.find((x) => x.prod.id === id);
          if (found) addProductToCart(found.prod, found.refCode);
          scrollToForm();
        }}
      />

      <ReviewsSection
        brandDoc={brandDoc}
        reviews={reviews}
        initialReviewRefCode={initialReviewCode}
        onSubmitReview={onSubmitReview}
      />
    </div>
  );

  return (
    <>
      <PublicStorefrontShell
        brandDoc={brandDoc}
        lang={activeLang}
        onChangeLang={onChangeLang}
        onOpenChat={(tab) => openDrawer(tab || 'chat')}
        cartSummary={cartSummary}
        hasUpdates={updates.some((u) => isUpdateActive(u))}
        topAnnouncement={
          <PinnedAnnouncementBar
            updates={updates}
            onTriggerOffer={handleTriggerOffer}
            onOpenDetail={() => scrollToForm()}
          />
        }
        leftContent={leftContent}
        rightStickyCard={
          <div id="preorder-panel" className="scroll-mt-28">
            <FourBlockBookingForm
              brandDoc={brandDoc}
              activeMode={activeMode}
              onChangeMode={setActiveMode}
              selectedServiceId=""
              onSelectServiceId={() => {}}
              selectedProductId={selectedProductId}
              onSelectProductId={setSelectedProductId}
              cartItems={cartItems}
              onUpdateCartItems={setCartItems}
              existingBookings={bookings}
              onCreateBooking={onCreateBooking}
              onOpenGuestChat={(code) => openDrawer(code ? 'lookup' : 'chat', code)}
            />
          </div>
        }
      />

      {/* Pre-Order Footer Menu & Interactive Policy Modals */}
      <footer id="contact" className="bg-[#3D2C20] text-[#F4ECE1] border-t border-champagne/30 py-12 px-4 sm:px-6 lg:px-8 mt-16">
        <div className="max-w-7xl mx-auto space-y-8 text-center sm:text-left">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center justify-between">
            <div className="md:col-span-6 space-y-2">
              <h3 className="text-lg font-bold text-white">{brandDoc.businessName}</h3>
              <p className="text-xs text-[#E2C98F]/90 leading-relaxed">
                {brandDoc.businessInfo.location} · {brandDoc.businessInfo.hours}
              </p>
              <div className="text-xs text-slate-300">
                WhatsApp / Zalo / Phone: <span className="font-bold text-white">{whatsappNumber}</span>
              </div>
            </div>

            <div className="md:col-span-6 flex flex-wrap items-center justify-center sm:justify-end gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActivePolicyModal('about')}
                className="hover:text-sunburst transition"
              >
                About Brand
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setActivePolicyModal('terms')}
                className="hover:text-sunburst transition"
              >
                Pre-Order Terms
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setActivePolicyModal('privacy')}
                className="hover:text-sunburst transition"
              >
                Privacy Policy
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setActivePolicyModal('shipping')}
                className="hover:text-sunburst transition"
              >
                Shipping &amp; Delivery Policy
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setActivePolicyModal('return')}
                className="hover:text-sunburst transition"
              >
                Return &amp; Cancellation Policy
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setActivePolicyModal('contact')}
                className="hover:text-sunburst transition"
              >
                Contact
              </button>
            </div>
          </div>

          <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
            <div>
              © {new Date().getFullYear()} {brandDoc.businessName}. Authorized Sales Agent. Powered by HVSlot.
            </div>
            <div className="flex items-center gap-4">
              <a href="#home" className="hover:text-white transition">Back to Top ↑</a>
            </div>
          </div>
        </div>
      </footer>

      {/* Policy Modals */}
      {activePolicyModal && (
        <div
          className="fixed inset-0 z-50 bg-espresso/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-white rounded-3xl border border-champagne/70 p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 border-b border-champagne/30 pb-3">
              <h3 className="text-base font-bold text-espresso">
                {activePolicyModal === 'about' && `About ${brandDoc.businessName}`}
                {activePolicyModal === 'terms' && 'Pre-Order & Zero Upfront Payment Terms'}
                {activePolicyModal === 'privacy' && 'Buyer Privacy Policy'}
                {activePolicyModal === 'shipping' && 'Shipping & Delivery Policy'}
                {activePolicyModal === 'return' && 'Return & Cancellation Policy'}
                {activePolicyModal === 'contact' && 'Sales Agent Contact & Inquiry'}
              </h3>
              <button
                type="button"
                onClick={() => setActivePolicyModal(null)}
                className="w-8 h-8 rounded-xl bg-cream border border-champagne/40 text-espresso flex items-center justify-center font-bold"
              >
                ✕
              </button>
            </div>

            <div className="text-xs text-slate leading-relaxed space-y-3">
              {activePolicyModal === 'about' && (
                <>
                  <p>
                    <strong className="text-espresso">{brandDoc.businessName}</strong> is an authorized sales agent and curator working directly with partner workshops and growers.
                  </p>
                  <p>
                    Every physical product listing is personally verified for authenticity, freshness, and quality before pre-order batch allocation.
                  </p>
                </>
              )}

              {activePolicyModal === 'terms' && (
                <>
                  <p>
                    <strong className="text-espresso">Zero Upfront Payment:</strong> Submit your pre-order instantly with zero advance payment. Payment or COD is settled directly after stock confirmation and dispatch readiness.
                  </p>
                </>
              )}

              {activePolicyModal === 'privacy' && (
                <>
                  <p>
                    Buyer contact data (Name, Phone/WhatsApp, Shipping Address) is used solely for order fulfillment and partner dispatch coordination.
                  </p>
                </>
              )}

              {activePolicyModal === 'shipping' && (
                <>
                  <p>
                    <strong className="text-espresso">Domestic &amp; Cross-Border:</strong> Standard domestic shipping across Vietnam is coordinated via trusted courier partners. For cross-border international orders, contact Henry Vo directly for customs and freight quotes.
                  </p>
                </>
              )}

              {activePolicyModal === 'return' && (
                <>
                  <p>
                    <strong className="text-espresso">Inspection &amp; Returns:</strong> Inspect goods upon delivery. Damaged or non-conforming items reported within 48 hours are eligible for replacement or full refund under partner workshop warranty.
                  </p>
                </>
              )}

              {activePolicyModal === 'contact' && (
                <>
                  <p>
                    For bulk pre-orders, corporate gifting, or cross-border inquiries, reach out via WhatsApp/Zalo at{' '}
                    <strong className="text-espresso">{whatsappNumber}</strong> or email{' '}
                    <strong className="text-espresso">{brandDoc.businessInfo.email}</strong>.
                  </p>
                </>
              )}
            </div>

            <div className="pt-3 border-t border-champagne/20 flex justify-end">
              <button
                type="button"
                onClick={() => setActivePolicyModal(null)}
                className="px-5 py-2.5 rounded-xl bg-sunburst text-espresso font-bold text-xs"
              >
                Close Policy
              </button>
            </div>
          </div>
        </div>
      )}

      <GuestChatDrawer
        open={chatDrawerOpen}
        initialTab={chatInitialTab}
        initialBookingCode={chatBookingCode}
        brandDoc={brandDoc}
        bookings={bookings}
        onClose={() => setChatDrawerOpen(false)}
        onSendBookingMessage={onSendBookingMessage}
        onAddAttachment={onAddAttachment}
        onLookupRemoteCode={onLookupRemoteCode}
      />
    </>
  );
}
