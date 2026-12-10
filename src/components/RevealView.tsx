import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, Gift, Mail } from 'lucide-react';
import { normalizeParticipantName } from '../data/pangeaRoster';
import {
  fetchPublicWishlists,
  fetchTokenById,
  markTokenRevealed,
  submitWishlistAndOptionalEmail,
  type TokenRecord,
  type WishlistEntry,
} from '../lib/exchangeService';
import type { AppStrings, Language } from '../lib/i18n';

interface RevealViewProps {
  tokenId: string;
  isPreview: boolean;
  lang: Language;
  onChangeLang: (lang: Language) => void;
  t: AppStrings;
  onBackToOrganizer?: () => void;
}

const GIFT_CARD_IMAGE = '/src/assets/images/pangea_gift_card_1796928848869.jpg';

export function RevealView({
  tokenId,
  isPreview,
  lang,
  onChangeLang,
  t,
  onBackToOrganizer,
}: RevealViewProps) {
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<TokenRecord | null>(null);
  const [wishlists, setWishlists] = useState<WishlistEntry[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  const [emailInput, setEmailInput] = useState('');
  const [wishInput, setWishInput] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailStatus, setEmailStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    setEmailStatus(null);

    Promise.all([fetchTokenById(tokenId), fetchPublicWishlists()])
      .then(async ([record, wishlistEntries]) => {
        if (!active) return;
        setToken(record);
        setWishlists(wishlistEntries);

        if (record && !isPreview && !record.revealedAt) {
          try {
            await markTokenRevealed(record.tokenId);
            if (active) {
              setToken((prev) =>
                prev ? { ...prev, revealedAt: new Date() } : prev,
              );
            }
          } catch (revealErr) {
            console.error('Could not record reveal timestamp:', revealErr);
          }
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Could not load your gift assignment.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [tokenId, isPreview]);

  function getWishlistForRecipient(recipientName: string): string | null {
    const norm = normalizeParticipantName(recipientName);
    const match = wishlists.find((w) => w.normalizedName === norm);
    return match ? match.wishlist : null;
  }

  async function handleSaveEmailNotification(event: FormEvent) {
    event.preventDefault();
    if (!token) return;
    setSavingEmail(true);
    setEmailStatus(null);
    try {
      await submitWishlistAndOptionalEmail(
        token.giverName,
        wishInput,
        emailInput,
      );
      setEmailInput('');
      setWishInput('');
      setEmailStatus({
        type: 'success',
        text: t.revealEmailSavedNote,
      });
    } catch (err) {
      setEmailStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save email.',
      });
    } finally {
      setSavingEmail(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#161817] flex flex-col">
      <header className="w-full border-b border-[#E5E2DC] bg-white">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="/"
            className="font-display text-xl font-semibold tracking-tight text-[#161817] whitespace-nowrap shrink-0 underline decoration-[#FFB519] decoration-2 underline-offset-4"
          >
            {t.brand}
          </a>

          <div className="flex items-center gap-1 p-1 bg-[#EFECE5] rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => onChangeLang('es')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                lang === 'es'
                  ? 'bg-white text-[#161817] shadow-2xs'
                  : 'text-[#4A4E4C] hover:text-[#161817]'
              }`}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                lang === 'en'
                  ? 'bg-white text-[#161817] shadow-2xs'
                  : 'text-[#4A4E4C] hover:text-[#161817]'
              }`}
            >
              EN
            </button>
          </div>

          {onBackToOrganizer ? (
            <button
              type="button"
              onClick={onBackToOrganizer}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#855800] hover:text-[#161817] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              {t.revealBackToOrganizer}
            </button>
          ) : (
            <a
              href="/#wishlist-section"
              className="text-xs font-semibold text-[#855800] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              {t.navWishlist}
            </a>
          )}
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        {loading ? (
          <div className="w-full max-w-xl bg-white border border-[#E5E2DC] rounded-xl p-8">
            <div className="h-4 w-32 bg-[#ECEAE4] rounded mb-4 animate-pulse" />
            <div className="h-8 w-64 bg-[#ECEAE4] rounded mb-6 animate-pulse" />
            <div className="h-56 w-full bg-[#F3F1EC] rounded-lg animate-pulse" />
          </div>
        ) : errorMsg ? (
          <div className="w-full max-w-lg bg-white border border-[#E5E2DC] rounded-xl p-8">
            <h1 className="font-display text-2xl font-semibold mb-3">
              {t.revealInvalidTitle}
            </h1>
            <p className="text-sm text-[#4A4E4C] leading-relaxed">{errorMsg}</p>
          </div>
        ) : !token ? (
          <div className="w-full max-w-lg bg-white border border-[#E5E2DC] rounded-xl p-8">
            <h1 className="font-display text-2xl font-semibold mb-3 text-balance">
              {t.revealInvalidTitle}
            </h1>
            <p className="text-sm text-[#4A4E4C] leading-relaxed">
              {t.revealInvalidBody}
            </p>
          </div>
        ) : (
          <div className="w-full max-w-2xl space-y-6">
            <article className="bg-white border border-[#E5E2DC] rounded-xl overflow-hidden">
              <div className="grid md:grid-cols-12 items-stretch">
                <div className="md:col-span-5 relative bg-[#EFECE5] min-h-[240px]">
                  {!imageError ? (
                    <img
                      src={GIFT_CARD_IMAGE}
                      alt="Pangea Bocas gift card"
                      referrerPolicy="no-referrer"
                      onError={() => setImageError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#FFF5D6] to-[#F3E2B3] text-[#161817]">
                      <Gift
                        className="w-10 h-10 mb-3 text-[#855800]"
                        aria-hidden="true"
                      />
                      <span className="font-display text-base font-semibold text-[#161817]">
                        {t.brand}
                      </span>
                    </div>
                  )}
                </div>

                <div className="md:col-span-7 p-8 flex flex-col justify-between gap-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#606562] mb-3">
                      <span>{token.giverRole || 'Team'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t.revealPrivateLinkTag}</span>
                      {isPreview && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#855800] font-medium">
                            {t.revealPreviewTag}
                          </span>
                        </>
                      )}
                    </div>

                    <h1 className="font-display text-3xl font-semibold tracking-tight text-[#161817] text-balance mb-2">
                      {t.revealHello(token.giverName)}
                    </h1>

                    <p className="text-sm text-[#4A4E4C] leading-relaxed">
                      {t.revealOpenedCopy(token.recipients.length === 2)}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-[#E5E2DC]">
                    <p className="text-xs font-medium text-[#606562] mb-3">
                      {token.recipients.length === 2
                        ? t.revealTwoTitle
                        : t.revealOneTitle}
                    </p>

                    <div className="space-y-3">
                      {token.recipients.map((recipientName, index) => {
                        const recipientWish =
                          getWishlistForRecipient(recipientName);
                        return (
                          <div
                            key={recipientName}
                            className="p-4 rounded-lg bg-[#FFF9E8] border border-[#FFB519]"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                {token.recipients.length === 2 && (
                                  <p className="text-xs text-[#734E00] mb-0.5">
                                    {t.revealRecipientLabel(index)}
                                  </p>
                                )}
                                <p className="font-display text-2xl font-semibold text-[#161817]">
                                  {recipientName}
                                </p>
                              </div>
                              <Check
                                className="w-5 h-5 text-[#855800] shrink-0"
                                aria-hidden="true"
                              />
                            </div>

                            <div className="mt-3 pt-2.5 border-t border-[#F3D37A]">
                              <p className="text-xs font-medium text-[#734E00] mb-0.5">
                                {t.revealRecipientWishTitle(recipientName)}
                              </p>
                              <p className="text-sm text-[#161817]">
                                {recipientWish || t.revealNoWishYet}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <p className="text-xs text-[#606562] mt-4">
                      {t.revealSurpriseNote}
                    </p>
                  </div>
                </div>
              </div>
            </article>

            {/* Inline Email & Wishlist quick signup on the reveal page */}
            <form
              onSubmit={handleSaveEmailNotification}
              className="bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4"
            >
              <div>
                <h2 className="font-display text-lg font-semibold text-[#161817]">
                  {t.revealEmailPromptTitle}
                </h2>
                <p className="text-xs text-[#4A4E4C] mt-1">
                  {t.revealEmailPromptBody}
                </p>
              </div>

              {emailStatus && (
                <div
                  role="status"
                  className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-center gap-2 ${
                    emailStatus.type === 'error'
                      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                      : 'bg-[#FFF9E8] border-[#F3D37A] text-[#734E00]'
                  }`}
                >
                  {emailStatus.type === 'success' && (
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{emailStatus.text}</span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reveal-email"
                    className="block text-xs font-medium text-[#4A4E4C] mb-1.5"
                  >
                    {t.emailLabel}
                  </label>
                  <input
                    id="reveal-email"
                    type="email"
                    required
                    maxLength={200}
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder={t.emailPlaceholder}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8D4CC] rounded-lg focus:outline-none focus:border-[#FFB519]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reveal-wish"
                    className="block text-xs font-medium text-[#4A4E4C] mb-1.5"
                  >
                    {t.wishLabel}
                  </label>
                  <input
                    id="reveal-wish"
                    type="text"
                    maxLength={400}
                    value={wishInput}
                    onChange={(e) => setWishInput(e.target.value)}
                    placeholder={t.wishPlaceholder}
                    className="w-full px-3 py-2 text-sm bg-white border border-[#D8D4CC] rounded-lg focus:outline-none focus:border-[#FFB519]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <a
                  href="/#wishlist-section"
                  className="text-xs font-semibold text-[#855800] hover:underline underline-offset-4"
                >
                  {t.publicListTitle}
                </a>

                <button
                  type="submit"
                  disabled={savingEmail}
                  className="px-4 py-2 text-xs font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  {savingEmail ? t.savingWish : t.submitWish}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
