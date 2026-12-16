import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy, Mail, MessageCircle } from 'lucide-react';
import { HVSLOT_LINKS } from '../media';
import type { InquiriesPageContent, MarketingLang } from '../types';

interface InquiriesPageViewProps {
  content: InquiriesPageContent;
  lang: MarketingLang;
  preselectedPlanId?: string;
}

const PLAN_ID_INDEX_MAP: Record<string, number> = {
  subdomain: 0,
  'custom-domain': 1,
  'crm-integration': 2,
  'combo-1': 3,
  'combo-2': 4,
};

export const InquiriesPageView: React.FC<InquiriesPageViewProps> = ({
  content,
  lang,
  preselectedPlanId,
}) => {
  const initialPlanIndex =
    preselectedPlanId && preselectedPlanId in PLAN_ID_INDEX_MAP
      ? PLAN_ID_INDEX_MAP[preselectedPlanId]
      : 0;

  const [businessName, setBusinessName] = useState('');
  const [industry, setIndustry] = useState(content.form.industryOptions[0] || '');
  const [plan, setPlan] = useState(
    content.form.planOptions[initialPlanIndex] || content.form.planOptions[0] || ''
  );
  const [preferredUrl, setPreferredUrl] = useState('');
  const [city, setCity] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  // Sync dropdown defaults when switching language
  useEffect(() => {
    setIndustry(content.form.industryOptions[0] || '');
    const nextPlanIdx =
      preselectedPlanId && preselectedPlanId in PLAN_ID_INDEX_MAP
        ? PLAN_ID_INDEX_MAP[preselectedPlanId]
        : 0;
    setPlan(content.form.planOptions[nextPlanIdx] || content.form.planOptions[0] || '');
  }, [content, preselectedPlanId]);

  const buildBriefText = (): string => {
    const lines =
      lang === 'vi'
        ? [
            'YÊU CẦU CÀI ĐẶT HVSLOT',
            `Cửa hàng: ${businessName.trim()}`,
            `Lĩnh vực: ${industry}`,
            `Gói quan tâm: ${plan}`,
            preferredUrl.trim() ? `Tên miền mong muốn: ${preferredUrl.trim()}` : '',
            city.trim() ? `Khu vực: ${city.trim()}` : '',
            `Người liên hệ: ${contactName.trim()}`,
            `Zalo / WhatsApp: ${phone.trim()}`,
            email.trim() ? `Email: ${email.trim()}` : '',
            notes.trim() ? `Ghi chú / Link Google Maps: ${notes.trim()}` : '',
          ]
        : [
            'HVSLOT SETUP INQUIRY',
            `Business: ${businessName.trim()}`,
            `Industry: ${industry}`,
            `Preferred Plan: ${plan}`,
            preferredUrl.trim() ? `Desired URL: ${preferredUrl.trim()}` : '',
            city.trim() ? `City / Area: ${city.trim()}` : '',
            `Contact Name: ${contactName.trim()}`,
            `WhatsApp / Zalo: ${phone.trim()}`,
            email.trim() ? `Email: ${email.trim()}` : '',
            notes.trim() ? `Notes / Links: ${notes.trim()}` : '',
          ];
    return lines.filter(Boolean).join('\n');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!businessName.trim() || !contactName.trim() || !phone.trim()) {
      setErrorMessage(content.form.validationRequired);
      return;
    }

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorMessage(content.form.validationEmail);
      return;
    }

    setSubmitted(true);
    setCopied(false);
  };

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(buildBriefText());
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      setCopied(false);
    }
  };

  const briefText = submitted ? buildBriefText() : '';
  const whatsappUrl = `${HVSLOT_LINKS.whatsappHref}?text=${encodeURIComponent(briefText)}`;
  const emailSubject =
    lang === 'vi'
      ? `Yêu cầu cài đặt HVSlot — ${businessName.trim()}`
      : `HVSlot Setup Inquiry — ${businessName.trim()}`;
  const emailUrl = `mailto:${HVSLOT_LINKS.email}?subject=${encodeURIComponent(
    emailSubject
  )}&body=${encodeURIComponent(briefText)}`;

  const inputClass =
    'w-full rounded-lg border border-espresso/20 bg-white px-3.5 py-2.5 text-sm text-espresso-dark placeholder:text-slate/70 focus:border-champagne focus:outline-none focus:ring-2 focus:ring-champagne/25 transition-colors';

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-12 sm:pt-16">
      <header className="max-w-3xl space-y-4 pb-10 border-b border-espresso/12">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
          {content.header.eyebrow}
        </p>
        <h1
          className="font-bold tracking-tight text-espresso-dark leading-[1.12]"
          style={{ fontSize: 'clamp(2rem, 3.8vw, 3rem)', textWrap: 'balance' }}
        >
          {content.header.headline}
        </h1>
        <p className="text-base sm:text-lg text-espresso/75 leading-relaxed">
          {content.header.intro}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-10 items-start">
        {/* Form or Confirmation Brief */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-espresso/12 p-6 sm:p-8">
          {submitted ? (
            <div className="space-y-6">
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-champagne">
                  {lang === 'vi' ? 'SẴN SÀNG GỬI ĐI' : 'READY TO SEND'}
                </p>
                <h2 className="text-2xl font-bold text-espresso-dark">
                  {content.form.successHeading}
                </h2>
                <p className="text-sm text-espresso/80 leading-relaxed">
                  {content.form.successBody}
                </p>
              </div>

              <pre className="whitespace-pre-wrap rounded-xl bg-cream border border-espresso/12 p-4 text-xs sm:text-sm font-mono text-espresso-dark leading-relaxed">
                {briefText}
              </pre>

              <div className="flex flex-wrap gap-3">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-sunburst hover:bg-sunburst-hover text-espresso-dark text-sm font-semibold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  {content.form.sendWhatsappButton}
                </a>
                <button
                  type="button"
                  onClick={handleCopyBrief}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-espresso-dark hover:bg-espresso text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? content.form.copiedLabel : content.form.copyBriefButton}
                </button>
                <a
                  href={emailUrl}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-espresso/20 hover:border-espresso text-espresso-dark text-sm font-semibold transition-colors"
                >
                  <Mail className="w-4 h-4" />
                  {content.form.sendEmailButton}
                </a>
              </div>

              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="text-xs font-semibold text-slate hover:text-espresso-dark underline underline-offset-4 cursor-pointer"
              >
                {content.form.editButton}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800"
                >
                  {errorMessage}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="hv-business-name" className="block text-xs font-semibold text-espresso-dark">
                    {content.form.businessNameLabel}
                  </label>
                  <input
                    id="hv-business-name"
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder={content.form.businessNamePlaceholder}
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="hv-industry" className="block text-xs font-semibold text-espresso-dark">
                    {content.form.industryLabel}
                  </label>
                  <select
                    id="hv-industry"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className={inputClass}
                  >
                    {content.form.industryOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="hv-plan" className="block text-xs font-semibold text-espresso-dark">
                  {content.form.planLabel}
                </label>
                <select
                  id="hv-plan"
                  value={plan}
                  onChange={(e) => setPlan(e.target.value)}
                  className={inputClass}
                >
                  {content.form.planOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="hv-url" className="block text-xs font-semibold text-espresso-dark">
                    {content.form.preferredUrlLabel}
                  </label>
                  <input
                    id="hv-url"
                    type="text"
                    value={preferredUrl}
                    onChange={(e) => setPreferredUrl(e.target.value)}
                    placeholder={content.form.preferredUrlPlaceholder}
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="hv-city" className="block text-xs font-semibold text-espresso-dark">
                    {content.form.cityLabel}
                  </label>
                  <input
                    id="hv-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={content.form.cityPlaceholder}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-espresso/10">
                <div className="space-y-1.5">
                  <label htmlFor="hv-contact-name" className="block text-xs font-semibold text-espresso-dark">
                    {content.form.contactNameLabel}
                  </label>
                  <input
                    id="hv-contact-name"
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder={content.form.contactNamePlaceholder}
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="hv-phone" className="block text-xs font-semibold text-espresso-dark">
                    {content.form.phoneLabel}
                  </label>
                  <input
                    id="hv-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={content.form.phonePlaceholder}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="hv-email" className="block text-xs font-semibold text-espresso-dark">
                  {content.form.emailLabel}
                </label>
                <input
                  id="hv-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={content.form.emailPlaceholder}
                  className={inputClass}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="hv-notes" className="block text-xs font-semibold text-espresso-dark">
                  {content.form.notesLabel}
                </label>
                <textarea
                  id="hv-notes"
                  rows={4}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={content.form.notesPlaceholder}
                  className={inputClass}
                />
              </div>

              <button
                type="submit"
                className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3.5 rounded-lg bg-sunburst hover:bg-sunburst-hover text-espresso-dark font-semibold text-sm transition-colors cursor-pointer"
              >
                {content.form.submitButton}
              </button>
            </form>
          )}
        </section>

        {/* Direct Contact Column */}
        <aside className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-espresso/12 p-6 sm:p-7 space-y-5">
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-espresso-dark">
                {content.directChannels.heading}
              </h2>
              <p className="text-sm text-espresso/75 leading-relaxed">
                {content.directChannels.intro}
              </p>
            </div>

            <div className="space-y-4 pt-2 border-t border-espresso/10 text-sm">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-champagne">
                  {content.directChannels.whatsappTitle}
                </p>
                <a
                  href={HVSLOT_LINKS.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono font-semibold text-espresso-dark hover:text-champagne inline-flex items-center gap-1 transition-colors"
                >
                  {HVSLOT_LINKS.phoneDisplay}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
                <p className="text-xs text-espresso/75">{content.directChannels.whatsappDetail}</p>
              </div>

              <div className="space-y-1 pt-3 border-t border-espresso/10">
                <p className="text-xs font-semibold uppercase tracking-wider text-champagne">
                  {content.directChannels.emailTitle}
                </p>
                <a
                  href={HVSLOT_LINKS.emailHref}
                  className="font-mono font-semibold text-espresso-dark hover:text-champagne transition-colors"
                >
                  {HVSLOT_LINKS.email}
                </a>
                <p className="text-xs text-espresso/75">{content.directChannels.emailDetail}</p>
              </div>

              <div className="space-y-1 pt-3 border-t border-espresso/10">
                <p className="text-xs font-semibold uppercase tracking-wider text-champagne">
                  {content.directChannels.timelineTitle}
                </p>
                <p className="text-xs text-espresso/80 leading-relaxed">
                  {content.directChannels.timelineDetail}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-gold-soft/65 border border-champagne/30 rounded-2xl p-6 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-espresso-dark">
              {content.directChannels.portalTitle}
            </p>
            <p className="text-sm text-espresso/80">{content.directChannels.portalDetail}</p>
            <a
              href={HVSLOT_LINKS.ownerPortal}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-espresso-dark hover:text-champagne pt-1 transition-colors"
            >
              {content.directChannels.portalLinkLabel}
              <ArrowUpRight className="w-4 h-4" />
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
};
