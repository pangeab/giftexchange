import { useMemo, useState, type FormEvent } from 'react';
import { Check, Copy, Gift, RotateCcw, ShieldCheck, UserPlus } from 'lucide-react';
import {
  PANGEA_BOCAS_TEAM,
  normalizeParticipantName,
} from '../data/pangeaRoster';
import {
  SlotAlreadyClaimedError,
  claimOrLookupParticipantMatch,
  type ClaimMatchResult,
  type WishlistEntry,
} from '../lib/exchangeService';
import type { AppStrings } from '../lib/i18n';

interface WishlistSectionProps {
  t: AppStrings;
  wishlists: WishlistEntry[];
  loadingWishlists: boolean;
  onWishSubmitted: () => Promise<void>;
  defaultName?: string;
}

export function WishlistSection({
  t,
  wishlists,
  loadingWishlists,
  onWishSubmitted,
  defaultName = '',
}: WishlistSectionProps) {
  const isPresetName = PANGEA_BOCAS_TEAM.some(
    (m) => normalizeParticipantName(m.name) === normalizeParticipantName(defaultName),
  );

  const [selectedPreset, setSelectedPreset] = useState<string>(
    defaultName ? (isPresetName ? defaultName : '__custom__') : '',
  );
  const [customName, setCustomName] = useState(
    defaultName && !isPresetName ? defaultName : '',
  );
  const [email, setEmail] = useState('');
  const [wishText, setWishText] = useState('');
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [claimResult, setClaimResult] = useState<ClaimMatchResult | null>(null);
  const [copiedPersonalLink, setCopiedPersonalLink] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const effectiveName =
    selectedPreset === '__custom__' ? customName : selectedPreset;

  const filteredWishlists = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return wishlists;
    return wishlists.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.wishlist.toLowerCase().includes(q),
    );
  }, [wishlists, search]);

  function getWishlistForRecipient(recipientName: string): string | null {
    const norm = normalizeParticipantName(recipientName);
    const activeList = claimResult ? claimResult.wishlists : wishlists;
    const match = activeList.find((w) => w.normalizedName === norm);
    return match ? match.wishlist : null;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorText(null);

    if (!effectiveName.trim()) {
      setErrorText(t.selectTeamMember);
      return;
    }

    setSubmitting(true);
    try {
      const result = await claimOrLookupParticipantMatch(
        effectiveName,
        email,
        wishText,
      );
      setClaimResult(result);
      setWishText('');
      await onWishSubmitted();
    } catch (err) {
      if (err instanceof SlotAlreadyClaimedError) {
        setErrorText(t.slotAlreadyClaimedError);
      } else {
        setErrorText(
          err instanceof Error
            ? err.message
            : 'Unable to find your assignment.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetSelection() {
    setClaimResult(null);
    setErrorText(null);
    setCopiedPersonalLink(false);
    setSelectedPreset('');
    setCustomName('');
    setEmail('');
    setWishText('');
  }

  async function handleCopyPersonalLink(tokenId: string) {
    const url = `${window.location.origin}/?token=${encodeURIComponent(tokenId)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedPersonalLink(true);
      window.setTimeout(() => setCopiedPersonalLink(false), 2000);
    } catch {
      // Clipboard blocked by iframe/browser policy
    }
  }

  return (
    <section
      id="wishlist-section"
      className="grid lg:grid-cols-12 gap-8 items-start"
    >
      {/* Left: Clickable Name Selection Buttons + Email + Instant On-Screen Match Reveal */}
      <div className="lg:col-span-7 bg-white border border-[#E5E2DC] rounded-xl p-6 sm:p-7">
        {claimResult && claimResult.matched ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#E5E2DC]">
              <div>
                <p className="text-xs font-semibold text-[#855800] mb-1">
                  {claimResult.token.giverRole || 'Pangea Bocas'} ·{' '}
                  {t.revealPrivateLinkTag}
                </p>
                <h2 className="font-display text-3xl font-semibold text-[#161817]">
                  {t.revealHello(claimResult.token.giverName)}
                </h2>
                <p className="text-sm text-[#4A4E4C] mt-1">
                  {t.revealOpenedCopy(claimResult.token.recipients.length === 2)}
                </p>
              </div>

              <button
                type="button"
                onClick={handleResetSelection}
                className="px-3 py-1.5 text-xs font-medium text-[#4A4E4C] hover:text-[#161817] bg-white border border-[#D8D4CC] hover:bg-[#F3F1EC] rounded-lg transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                {t.checkAnotherNameBtn}
              </button>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#606562] mb-3">
                {claimResult.token.recipients.length === 2
                  ? t.revealTwoTitle
                  : t.revealOneTitle}
              </p>

              <div className="space-y-3">
                {claimResult.token.recipients.map((recipientName, index) => {
                  const recipientWish = getWishlistForRecipient(recipientName);
                  return (
                    <div
                      key={recipientName}
                      className="p-5 rounded-xl bg-[#FFF9E8] border-2 border-[#FFB519]"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          {claimResult.token.recipients.length === 2 && (
                            <p className="text-xs font-medium text-[#734E00] mb-0.5">
                              {t.revealRecipientLabel(index)}
                            </p>
                          )}
                          <p className="font-display text-3xl font-semibold text-[#161817]">
                            {recipientName}
                          </p>
                        </div>
                        <Gift
                          className="w-6 h-6 text-[#855800] shrink-0"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#F3D37A]">
                        <p className="text-xs font-medium text-[#734E00] mb-1">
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
            </div>

            <div className="px-4 py-3 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC] text-xs text-[#4A4E4C] flex items-start gap-2.5">
              <ShieldCheck
                className="w-4 h-4 text-[#855800] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                {t.matchReadyNote(
                  claimResult.token.giverName,
                  claimResult.registeredEmail,
                )}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="text-xs text-[#606562]">{t.revealSurpriseNote}</p>

              <button
                type="button"
                onClick={() =>
                  void handleCopyPersonalLink(claimResult.token.tokenId)
                }
                className="px-3.5 py-2 text-xs font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] rounded-lg transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
              >
                {copiedPersonalLink ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.copied}
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.copyPersonalLinkBtn}
                  </>
                )}
              </button>
            </div>
          </div>
        ) : claimResult && !claimResult.matched ? (
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-[#FFF9E8] border border-[#F3D37A] text-sm text-[#734E00] flex items-start gap-2.5">
              <Check className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {t.customRegisteredNote(
                  claimResult.registeredName,
                  claimResult.registeredEmail,
                )}
              </span>
            </div>
            <button
              type="button"
              onClick={handleResetSelection}
              className="px-4 py-2 text-xs font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] rounded-lg transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              {t.checkAnotherNameBtn}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#161817]">
                {t.wishlistFormTitle}
              </h2>
              <p className="text-sm text-[#4A4E4C] leading-relaxed mt-1">
                {t.wishlistFormSubtitle}
              </p>
            </div>

            {errorText && (
              <div
                role="alert"
                className="px-3.5 py-2.5 rounded-lg border bg-[#FEF2F2] border-[#FECACA] text-[#991B1B] text-xs"
              >
                {errorText}
              </div>
            )}

            {/* Step 1: Clickable Name Buttons Grid */}
            <div>
              <p className="text-xs font-semibold text-[#4A4E4C] mb-2.5">
                {t.selectTeamMember}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {PANGEA_BOCAS_TEAM.map((member) => {
                  const isSelected = selectedPreset === member.name;
                  return (
                    <button
                      key={member.name}
                      type="button"
                      onClick={() => {
                        setSelectedPreset(member.name);
                        setErrorText(null);
                      }}
                      aria-pressed={isSelected}
                      className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'bg-[#FFB519] border-[#B87D00] text-[#161817]'
                          : 'bg-[#FAF9F6] border-[#DFDCD5] text-[#161817] hover:border-[#FFB519] hover:bg-[#FFF9E8]'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block text-xs sm:text-sm font-semibold truncate">
                          {member.name}
                        </span>
                        <span
                          className={`block text-[11px] truncate ${
                            isSelected ? 'text-[#473100]' : 'text-[#606562]'
                          }`}
                        >
                          {member.role}
                        </span>
                      </span>
                      {isSelected && (
                        <Check
                          className="w-4 h-4 text-[#161817] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setSelectedPreset('__custom__');
                    setErrorText(null);
                  }}
                  aria-pressed={selectedPreset === '__custom__'}
                  className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    selectedPreset === '__custom__'
                      ? 'bg-[#FFB519] border-[#B87D00] text-[#161817]'
                      : 'bg-white border-dashed border-[#C7C2B8] text-[#4A4E4C] hover:border-[#FFB519] hover:text-[#161817]'
                  }`}
                >
                  <span className="text-xs sm:text-sm font-medium truncate">
                    {t.customNameOption}
                  </span>
                  <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>

            {selectedPreset === '__custom__' && (
              <div>
                <label
                  htmlFor="wishlist-custom-name"
                  className="block text-xs font-medium text-[#4A4E4C] mb-1.5"
                >
                  {t.nameLabel}
                </label>
                <input
                  id="wishlist-custom-name"
                  type="text"
                  required
                  maxLength={80}
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder={t.namePlaceholder}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8D4CC] rounded-lg focus:outline-none focus:border-[#FFB519]"
                />
              </div>
            )}

            {/* Step 2: Email + Optional Wishlist */}
            <div className="pt-4 border-t border-[#E5E2DC] space-y-4">
              <p className="text-xs font-semibold text-[#4A4E4C]">
                {t.step2Label}
              </p>

              <div>
                <label
                  htmlFor="wishlist-email"
                  className="block text-xs font-medium text-[#4A4E4C] mb-1.5"
                >
                  {t.emailLabel}
                </label>
                <input
                  id="wishlist-email"
                  type="email"
                  required
                  maxLength={200}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.emailPlaceholder}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8D4CC] rounded-lg focus:outline-none focus:border-[#FFB519]"
                />
                <p className="text-xs text-[#606562] mt-1">{t.emailHelper}</p>
              </div>

              <div>
                <label
                  htmlFor="wishlist-wish-text"
                  className="block text-xs font-medium text-[#4A4E4C] mb-1.5"
                >
                  {t.wishLabel}
                </label>
                <textarea
                  id="wishlist-wish-text"
                  rows={2}
                  maxLength={400}
                  value={wishText}
                  onChange={(e) => setWishText(e.target.value)}
                  placeholder={t.wishPlaceholder}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D8D4CC] rounded-lg focus:outline-none focus:border-[#FFB519] resize-y"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="submit"
                disabled={submitting || !effectiveName.trim()}
                className="w-full py-3 px-4 text-sm font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] disabled:opacity-45 rounded-lg transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-2"
              >
                <Gift className="w-4 h-4" aria-hidden="true" />
                {submitting ? t.savingWish : t.submitWish}
              </button>

              <p className="text-xs text-[#606562] flex items-center gap-1.5">
                <ShieldCheck
                  className="w-3.5 h-3.5 text-[#855800] shrink-0"
                  aria-hidden="true"
                />
                <span>{t.noSelfGuaranteeNote}</span>
              </p>
            </div>
          </form>
        )}
      </div>

      {/* Right: Public Shared Wishlist Board */}
      <div className="lg:col-span-5 bg-white border border-[#E5E2DC] rounded-xl overflow-hidden">
        <div className="p-6 border-b border-[#E5E2DC] space-y-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#161817]">
              {t.publicListTitle}
            </h2>
            <p className="text-xs text-[#606562] mt-1 tabular-nums">
              {t.publicListSubtitle} · {t.wishlistCountLabel(wishlists.length)}
            </p>
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchWishlistPlaceholder}
            aria-label={t.searchWishlistPlaceholder}
            className="w-full px-3 py-1.5 text-sm bg-white border border-[#D8D4CC] rounded-lg focus:outline-none focus:border-[#FFB519]"
          />
        </div>

        {loadingWishlists ? (
          <div className="p-6 space-y-3">
            <div className="h-14 bg-[#F3F1EC] rounded-lg animate-pulse" />
            <div className="h-14 bg-[#F3F1EC] rounded-lg animate-pulse" />
            <div className="h-14 bg-[#F3F1EC] rounded-lg animate-pulse" />
          </div>
        ) : filteredWishlists.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#606562]">
            {t.noWishlistItems}
          </div>
        ) : (
          <ul className="divide-y divide-[#E5E2DC] max-h-[600px] overflow-y-auto">
            {filteredWishlists.map((entry) => (
              <li
                key={entry.id}
                className="px-6 py-4 hover:bg-[#FAF9F6] transition-colors"
              >
                <div className="flex items-baseline justify-between gap-4 mb-1">
                  <span className="font-medium text-sm text-[#161817]">
                    {entry.name}
                  </span>
                  {entry.updatedAt && (
                    <span className="text-xs text-[#606562] tabular-nums shrink-0">
                      {t.updatedLabel}{' '}
                      {entry.updatedAt.toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#4A4E4C] leading-relaxed">
                  {entry.wishlist}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
