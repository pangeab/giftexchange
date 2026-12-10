import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { Gift } from 'lucide-react';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { OrganizerDashboard } from './components/OrganizerDashboard';
import { RevealView } from './components/RevealView';
import { WishlistSection } from './components/WishlistSection';
import {
  fetchPublicWishlists,
  loadOrganizerWorkspace,
  type OrganizerWorkspaceData,
  type WishlistEntry,
} from './lib/exchangeService';
import {
  googleSignInWithGmail,
  googleSignOut,
  initGoogleAuthListener,
  testConnection,
} from './lib/firebase';
import { STRINGS, type Language } from './lib/i18n';

const HERO_GIFT_IMAGE = '/src/assets/images/pangea_gift_card_1796928848869.jpg';
const LANG_STORAGE_KEY = 'pangea_bocas_lang';

function readTokenParam(): { token: string | null; isPreview: boolean } {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');
  const isPreview = params.get('preview') === '1';
  return { token: token ? token.trim() : null, isPreview };
}

function readInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'es') return saved;
  } catch {
    // Ignore storage access errors
  }
  return 'es';
}

export default function App() {
  const [urlState, setUrlState] = useState(readTokenParam);
  const [lang, setLang] = useState<Language>(readInitialLanguage);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [hasGmailToken, setHasGmailToken] = useState(false);
  const [publicWishlists, setPublicWishlists] = useState<WishlistEntry[]>([]);
  const [loadingWishlists, setLoadingWishlists] = useState(false);
  const [workspace, setWorkspace] = useState<OrganizerWorkspaceData>({
    exchange: null,
    participants: [],
    tokens: [],
    wishlists: [],
  });
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [heroImageFailed, setHeroImageFailed] = useState(false);

  const t = STRINGS[lang];

  function handleChangeLang(nextLang: Language) {
    setLang(nextLang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage access errors
    }
    document.documentElement.lang = nextLang;
  }

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    void testConnection();

    const handlePopState = () => {
      setUrlState(readTokenParam());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const unsubscribe = initGoogleAuthListener((firebaseUser, hasToken) => {
      setUser(firebaseUser);
      setHasGmailToken(hasToken);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const refreshPublicWishlists = useCallback(async () => {
    setLoadingWishlists(true);
    try {
      const items = await fetchPublicWishlists();
      setPublicWishlists(items);
    } finally {
      setLoadingWishlists(false);
    }
  }, []);

  useEffect(() => {
    if (!urlState.token && !user) {
      void refreshPublicWishlists();
    }
  }, [urlState.token, user, refreshPublicWishlists]);

  const refreshWorkspace = useCallback(async () => {
    if (!user) return;
    setLoadingWorkspace(true);
    try {
      const data = await loadOrganizerWorkspace(user);
      setWorkspace(data);
      setPublicWishlists(data.wishlists);
    } finally {
      setLoadingWorkspace(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authReady || !user || urlState.token) return;
    void refreshWorkspace();
  }, [authReady, user, urlState.token, refreshWorkspace]);

  async function handleSignIn() {
    setAuthError(null);
    try {
      const res = await googleSignInWithGmail();
      setHasGmailToken(Boolean(res.accessToken));
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked.',
      );
    }
  }

  async function handleSignOut() {
    await googleSignOut();
    setHasGmailToken(false);
    setWorkspace({
      exchange: null,
      participants: [],
      tokens: [],
      wishlists: [],
    });
  }

  function handlePreviewToken(tokenId: string) {
    const nextUrl = `/?token=${encodeURIComponent(tokenId)}&preview=1`;
    window.history.pushState({}, '', nextUrl);
    setUrlState({ token: tokenId, isPreview: true });
  }

  function handleBackToOrganizer() {
    window.history.pushState({}, '', '/');
    setUrlState({ token: null, isPreview: false });
  }

  if (urlState.token) {
    return (
      <RevealView
        tokenId={urlState.token}
        isPreview={urlState.isPreview}
        lang={lang}
        onChangeLang={handleChangeLang}
        t={t}
        onBackToOrganizer={urlState.isPreview ? handleBackToOrganizer : undefined}
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="text-sm text-[#606562]">Pangea Bocas...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] text-[#161817] flex flex-col">
        <header className="w-full border-b border-[#E5E2DC] bg-white">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
            <a
              href="/"
              className="font-display text-xl font-semibold tracking-tight text-[#161817] whitespace-nowrap shrink-0 underline decoration-[#FFB519] decoration-2 underline-offset-4"
            >
              {t.brand}
            </a>

            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4A4E4C]">
              <a
                href="#wishlist-section"
                className="hover:text-[#161817] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navWishlist}
              </a>
              <a
                href="#how-it-works"
                className="hover:text-[#161817] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navHowItWorks}
              </a>
              <a
                href="#organizer-access"
                className="hover:text-[#161817] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                {t.navOrganizer}
              </a>
            </nav>

            <div className="flex items-center shrink-0">
              <a
                href="#wishlist-section"
                className="px-4 py-2 text-xs font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {t.heroSelectCta}
              </a>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 space-y-14">
          {/* Top Bilingual Switcher + Hero */}
          <section className="grid lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <div className="flex items-center justify-between gap-4 mb-4">
                <p className="text-xs font-semibold text-[#855800]">
                  {t.heroKicker}
                </p>

                <div className="inline-flex items-center gap-1 p-1 bg-[#EFECE5] rounded-lg">
                  <button
                    type="button"
                    onClick={() => handleChangeLang('es')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      lang === 'es'
                        ? 'bg-white text-[#161817] shadow-2xs'
                        : 'text-[#4A4E4C] hover:text-[#161817]'
                    }`}
                  >
                    Español
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeLang('en')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      lang === 'en'
                        ? 'bg-white text-[#161817] shadow-2xs'
                        : 'text-[#4A4E4C] hover:text-[#161817]'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-[#161817] text-balance leading-[1.12] mb-5">
                {t.heroTitle}
              </h1>
              <p className="text-base text-[#4A4E4C] leading-relaxed max-w-xl mb-6">
                {t.heroSubtitle}
              </p>

              <div>
                <a
                  href="#wishlist-section"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] rounded-lg transition-colors whitespace-nowrap"
                >
                  <Gift className="w-4 h-4" aria-hidden="true" />
                  {t.heroSelectCta}
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="h-full min-h-[260px] bg-white border border-[#E5E2DC] rounded-xl overflow-hidden">
                {!heroImageFailed ? (
                  <img
                    src={HERO_GIFT_IMAGE}
                    alt="Pangea Bocas linen gift box"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImageFailed(true)}
                    className="w-full h-full object-cover lg:h-full"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#FFF5D6] to-[#F3E2B3]">
                    <Gift
                      className="w-12 h-12 text-[#855800] mb-3"
                      aria-hidden="true"
                    />
                    <span className="font-display text-lg font-semibold text-[#161817]">
                      {t.brand}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Public Form (Name + Email only, no password + Optional Wish) + Shared Wishlist Board */}
          <WishlistSection
            t={t}
            wishlists={publicWishlists}
            loadingWishlists={loadingWishlists}
            onWishSubmitted={refreshPublicWishlists}
          />

          {/* Rules Strip */}
          <section
            id="how-it-works"
            className="grid sm:grid-cols-3 bg-white border border-[#E5E2DC] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E5E2DC]"
          >
            <div className="p-6">
              <p className="font-mono text-xs font-medium text-[#855800] mb-2">
                01
              </p>
              <h2 className="font-display text-lg font-semibold mb-1.5">
                {t.rule1Title}
              </h2>
              <p className="text-sm text-[#4A4E4C] leading-relaxed">
                {t.rule1Body}
              </p>
            </div>

            <div className="p-6">
              <p className="font-mono text-xs font-medium text-[#855800] mb-2">
                02
              </p>
              <h2 className="font-display text-lg font-semibold mb-1.5">
                {t.rule2Title}
              </h2>
              <p className="text-sm text-[#4A4E4C] leading-relaxed">
                {t.rule2Body}
              </p>
            </div>

            <div className="p-6">
              <p className="font-mono text-xs font-medium text-[#855800] mb-2">
                03
              </p>
              <h2 className="font-display text-lg font-semibold mb-1.5">
                {t.rule3Title}
              </h2>
              <p className="text-sm text-[#4A4E4C] leading-relaxed">
                {t.rule3Body}
              </p>
            </div>
          </section>

          {/* Organizer Login Gate (Clearly marked Organizer-Only) */}
          <section
            id="organizer-access"
            className="bg-white border border-[#E5E2DC] rounded-xl p-8 flex flex-col md:flex-row md:items-center justify-between gap-6"
          >
            <div className="max-w-xl">
              <h2 className="font-display text-xl font-semibold text-[#161817] mb-2">
                {t.organizerLoginTitle}
              </h2>
              <p className="text-sm text-[#4A4E4C] leading-relaxed">
                {t.organizerLoginSubtitle}
              </p>
              {authError && (
                <p className="mt-3 text-xs text-[#991B1B]">{authError}</p>
              )}
            </div>

            <GoogleSignInButton
              label={t.signInWithGoogle}
              onClick={() => void handleSignIn()}
            />
          </section>
        </main>
      </div>
    );
  }

  return (
    <OrganizerDashboard
      user={user}
      hasGmailToken={hasGmailToken}
      onGmailConnected={() => setHasGmailToken(true)}
      workspace={workspace}
      loadingWorkspace={loadingWorkspace}
      onRefresh={refreshWorkspace}
      onSignOut={handleSignOut}
      onPreviewToken={handlePreviewToken}
      lang={lang}
      onChangeLang={handleChangeLang}
      t={t}
    />
  );
}
