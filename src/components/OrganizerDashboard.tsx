import { useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  LogOut,
  Mail,
  Plus,
  RotateCcw,
  Send,
  Shuffle,
  Trash2,
} from 'lucide-react';
import {
  ODD_RULE_RECIPIENT_LABEL,
  PANGEA_BOCAS_TEAM,
  normalizeParticipantName,
} from '../data/pangeaRoster';
import { buildExchangeCsv, downloadCsvFile } from '../lib/csv';
import {
  addParticipant,
  executeAndSaveDraw,
  initializePangeaExchange,
  markTokenEmailed,
  removeParticipant,
  restoreDefaultPangeaRoster,
  updateParticipantEmail,
  type OrganizerWorkspaceData,
  type TokenRecord,
} from '../lib/exchangeService';
import {
  getAccessToken,
  googleSignInWithGmail,
} from '../lib/firebase';
import { sendGiftMatchEmail } from '../lib/gmail';
import type { AppStrings, Language } from '../lib/i18n';
import { WishlistSection } from './WishlistSection';

interface OrganizerDashboardProps {
  user: User;
  hasGmailToken: boolean;
  onGmailConnected: () => void;
  workspace: OrganizerWorkspaceData;
  loadingWorkspace: boolean;
  onRefresh: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onPreviewToken: (tokenId: string) => void;
  lang: Language;
  onChangeLang: (lang: Language) => void;
  t: AppStrings;
}

interface EmailTarget {
  token: TokenRecord;
  email: string;
}

export function OrganizerDashboard({
  user,
  hasGmailToken,
  onGmailConnected,
  workspace,
  loadingWorkspace,
  onRefresh,
  onSignOut,
  onPreviewToken,
  lang,
  onChangeLang,
  t,
}: OrganizerDashboardProps) {
  const { exchange, participants, tokens, wishlists } = workspace;

  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showRecipients, setShowRecipients] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'links' | 'roster' | 'wishlist'>(
    'links',
  );
  const [editingEmails, setEditingEmails] = useState<Record<string, string>>(
    {},
  );
  const [pendingEmailTargets, setPendingEmailTargets] = useState<
    EmailTarget[] | null
  >(null);

  const isOddCount = participants.length % 2 === 1;
  const openedCount = tokens.filter((tk) => tk.revealedAt !== null).length;
  const emailedCount = tokens.filter((tk) => tk.emailedAt !== null).length;

  const participantById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of participants) {
      map.set(p.id, p.email);
      map.set(p.normalizedName, p.email);
    }
    return map;
  }, [participants]);

  const wishlistByNormName = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of wishlists) {
      map.set(w.normalizedName, w.wishlist);
    }
    return map;
  }, [wishlists]);

  function getEmailForToken(token: TokenRecord): string {
    return (
      participantById.get(token.giverId) ||
      participantById.get(normalizeParticipantName(token.giverName)) ||
      ''
    );
  }

  const filteredTokens = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tokens;
    return tokens.filter(
      (tk) =>
        tk.giverName.toLowerCase().includes(q) ||
        tk.giverRole.toLowerCase().includes(q) ||
        (showRecipients &&
          tk.recipients.some((r) => r.toLowerCase().includes(q))),
    );
  }, [tokens, searchQuery, showRecipients]);

  const filteredParticipants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return participants;
    return participants.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q),
    );
  }, [participants, searchQuery]);

  function getPersonalUrl(tokenId: string): string {
    return `${window.location.origin}/?token=${encodeURIComponent(tokenId)}`;
  }

  async function copyToClipboard(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      setFeedback({
        type: 'error',
        text: 'Clipboard access was blocked by the browser.',
      });
    }
  }

  async function handleInitializeTeam() {
    setBusyAction('init');
    setFeedback(null);
    try {
      await initializePangeaExchange(user);
      await onRefresh();
      setFeedback({
        type: 'success',
        text:
          lang === 'es'
            ? `Se cargaron ${PANGEA_BOCAS_TEAM.length} participantes de Pangea Bocas.`
            : `Loaded ${PANGEA_BOCAS_TEAM.length} Pangea Bocas participants.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to initialize exchange.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAddPerson(event: FormEvent) {
    event.preventDefault();
    if (!exchange) return;
    setBusyAction('add');
    setFeedback(null);
    try {
      await addParticipant(exchange, participants, newName, newRole, newEmail);
      setNewName('');
      setNewRole('');
      setNewEmail('');
      await onRefresh();
      setFeedback({
        type: 'success',
        text:
          lang === 'es'
            ? 'Participante agregado. Vuelve a sortear para generar nuevos enlaces.'
            : 'Participant added. Run Randomize Draw to include them in new links.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to add participant.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSaveEmail(participantId: string, currentEmail: string) {
    if (!exchange) return;
    const draftEmail = editingEmails[participantId] ?? currentEmail;
    setBusyAction(`email-${participantId}`);
    setFeedback(null);
    try {
      await updateParticipantEmail(exchange, participantId, draftEmail);
      await onRefresh();
      setFeedback({
        type: 'success',
        text:
          lang === 'es'
            ? 'Correo actualizado correctamente.'
            : 'Email updated successfully.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update email.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRemovePerson(participantId: string, name: string) {
    if (!exchange) return;
    setBusyAction(`remove-${participantId}`);
    setFeedback(null);
    try {
      await removeParticipant(exchange, participants, participantId);
      await onRefresh();
      setFeedback({
        type: 'success',
        text:
          lang === 'es'
            ? `Se quitó a ${name}. Vuelve a sortear para actualizar los enlaces.`
            : `Removed ${name}. Run Randomize Draw to regenerate links.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'Unable to remove participant.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRestoreTeam() {
    if (!exchange) return;
    setBusyAction('restore');
    setFeedback(null);
    try {
      await restoreDefaultPangeaRoster(exchange, participants, tokens);
      await onRefresh();
      setFeedback({
        type: 'success',
        text:
          lang === 'es'
            ? `Se restauraron los ${PANGEA_BOCAS_TEAM.length} participantes originales.`
            : `Restored the original ${PANGEA_BOCAS_TEAM.length} Pangea Bocas team members.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'Unable to restore roster.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRunDraw() {
    if (!exchange) return;
    setBusyAction('draw');
    setFeedback(null);
    try {
      const summary = await executeAndSaveDraw(exchange, participants, tokens);
      await onRefresh();
      setActiveTab('links');
      setFeedback({
        type: 'success',
        text:
          summary.isOddCount && summary.doubleGiverName
            ? lang === 'es'
              ? `Sorteo listo para ${summary.totalParticipants} personas. Al ser impar, ${summary.doubleGiverName} recibió 2 nombres únicos.`
              : `Draw complete for ${summary.totalParticipants} participants. Odd count: ${summary.doubleGiverName} received 2 unique names.`
            : lang === 'es'
              ? `Sorteo completado para ${summary.totalParticipants} participantes sin nombres repetidos.`
              : `Draw complete for ${summary.totalParticipants} participants with zero duplicate names.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to run draw.',
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConnectGmail(): Promise<string | null> {
    setBusyAction('gmail-auth');
    setFeedback(null);
    try {
      const { accessToken } = await googleSignInWithGmail();
      if (accessToken) {
        onGmailConnected();
        return accessToken;
      }
      setFeedback({
        type: 'error',
        text:
          lang === 'es'
            ? 'No se obtuvo permiso de envío de Gmail.'
            : 'Gmail send permission was not granted.',
      });
      return null;
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to authorize Gmail access.',
      });
      return null;
    } finally {
      setBusyAction(null);
    }
  }

  async function requestEmailConfirmation(targets: EmailTarget[]) {
    if (targets.length === 0) {
      setFeedback({
        type: 'error',
        text:
          lang === 'es'
            ? 'Ningún participante tiene correo registrado aún. Agrégalos en el formulario o en la pestaña Equipo y Correos.'
            : 'No participants have an email address recorded yet. Add emails via the form or Team & Emails tab.',
      });
      return;
    }

    let token = getAccessToken();
    if (!token) {
      token = await handleConnectGmail();
      if (!token) return;
    }

    setPendingEmailTargets(targets);
  }

  async function handleConfirmSendEmails() {
    if (!pendingEmailTargets || pendingEmailTargets.length === 0) return;
    const accessToken = getAccessToken();
    if (!accessToken) {
      setPendingEmailTargets(null);
      setFeedback({
        type: 'error',
        text:
          lang === 'es'
            ? 'Tu sesión de Gmail expiró. Haz clic en Conectar Gmail para continuar.'
            : 'Gmail token unavailable. Click Connect Gmail to continue.',
      });
      return;
    }

    const targets = pendingEmailTargets;
    setPendingEmailTargets(null);
    setBusyAction('send-emails');
    setFeedback(null);

    let sentCount = 0;
    const failedNames: string[] = [];

    for (const target of targets) {
      try {
        await sendGiftMatchEmail(accessToken, {
          toEmail: target.email,
          giverName: target.token.giverName,
          recipients: target.token.recipients.map((recName) => ({
            name: recName,
            wishlist: wishlistByNormName.get(normalizeParticipantName(recName)),
          })),
          personalLink: getPersonalUrl(target.token.tokenId),
        });
        await markTokenEmailed(target.token.tokenId);
        sentCount++;
      } catch (err) {
        console.error(`Failed sending email to ${target.email}:`, err);
        failedNames.push(target.token.giverName);
      }
    }

    await onRefresh();
    setBusyAction(null);

    if (failedNames.length > 0) {
      setFeedback({
        type: 'error',
        text:
          lang === 'es'
            ? `Se enviaron ${sentCount} correo(s), pero falló el envío para: ${failedNames.join(', ')}.`
            : `Sent ${sentCount} email(s), but failed for: ${failedNames.join(', ')}.`,
      });
    } else {
      setFeedback({
        type: 'success',
        text:
          lang === 'es'
            ? `Se enviaron ${sentCount} correo(s) con sus asignaciones por Gmail.`
            : `Successfully sent ${sentCount} match notification email(s) via Gmail.`,
      });
    }
  }

  function handleExportCsv() {
    if (tokens.length === 0) {
      setFeedback({
        type: 'error',
        text:
          lang === 'es'
            ? 'Primero ejecuta el sorteo antes de exportar el CSV.'
            : 'Run the randomizer draw first before exporting results to CSV.',
      });
      return;
    }

    const csvText = buildExchangeCsv(
      tokens.map((token) => ({
        giverName: token.giverName,
        giverRole: token.giverRole,
        giverEmail: getEmailForToken(token),
        recipients: token.recipients,
        linkUrl: getPersonalUrl(token.tokenId),
        openedAtText: token.revealedAt
          ? `${t.openedPrefix} ${token.revealedAt.toLocaleString()}`
          : t.notOpenedYet,
        emailedAtText: token.emailedAt
          ? `${t.emailedPrefix} ${token.emailedAt.toLocaleString()}`
          : '-',
      })),
    );

    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(`pangea-bocas-gift-exchange-${dateStamp}.csv`, csvText);
    setFeedback({
      type: 'success',
      text:
        lang === 'es'
          ? `Se exportaron ${tokens.length} asignaciones y enlaces a CSV.`
          : `Exported ${tokens.length} assignments and personal links to CSV.`,
    });
  }

  function handleCopyAllLinks() {
    if (tokens.length === 0) return;
    const message = tokens
      .map((tk) => `${tk.giverName}: ${getPersonalUrl(tk.tokenId)}`)
      .join('\n');
    void copyToClipboard('all-links', message);
  }

  function formatDateTime(date: Date | null): string {
    if (!date) return t.notOpenedYet;
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  const allEmailTargets: EmailTarget[] = useMemo(
    () =>
      tokens
        .map((tk) => ({ token: tk, email: getEmailForToken(tk) }))
        .filter((item) => Boolean(item.email)),
    [tokens, participantById],
  );

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#161817] flex flex-col">
      {/* Top Bar Contract */}
      <header className="w-full border-b border-[#E5E2DC] bg-white">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="/"
            className="font-display text-xl font-semibold tracking-tight text-[#161817] whitespace-nowrap shrink-0 underline decoration-[#FFB519] decoration-2 underline-offset-4"
          >
            {t.brand}
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4A4E4C]">
            <button
              type="button"
              onClick={() => setActiveTab('links')}
              className={`hover:text-[#161817] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'links' ? 'text-[#161817] underline' : ''
              }`}
            >
              {t.navLinksTab}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('roster')}
              className={`hover:text-[#161817] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'roster' ? 'text-[#161817] underline' : ''
              }`}
            >
              {t.navRosterTab}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('wishlist')}
              className={`hover:text-[#161817] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'wishlist' ? 'text-[#161817] underline' : ''
              }`}
            >
              {t.navWishlist}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={tokens.length === 0}
              className="hover:text-[#161817] hover:underline underline-offset-4 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.navExportCsv}
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={exchange ? handleRunDraw : handleInitializeTeam}
              disabled={busyAction !== null || loadingWorkspace}
              className="px-4 py-2 text-xs font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
              {exchange
                ? busyAction === 'draw'
                  ? t.randomizingBtn
                  : tokens.length > 0
                    ? t.reRandomizeBtn
                    : t.randomizeBtn
                : busyAction === 'init'
                  ? t.loadingTeamBtn
                  : t.loadTeamBtn}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8">
        {/* Organizer Header Strip */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#E5E2DC]">
          <div>
            <p className="text-xs text-[#606562] mb-1">
              {t.organizerLoginTitle} · {user.email ?? ''}
            </p>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[#161817] text-balance">
              {t.brand} · {t.heroKicker}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-[#EFECE5] rounded-lg">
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

            {!hasGmailToken ? (
              <button
                type="button"
                onClick={() => void handleConnectGmail()}
                disabled={busyAction === 'gmail-auth'}
                className="px-3 py-2 text-xs font-medium text-[#855800] bg-white border border-[#FFB519] hover:bg-[#FFF9E8] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
              >
                <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                {t.connectGmail}
              </button>
            ) : (
              <span className="text-xs text-[#166534] font-medium px-2 whitespace-nowrap">
                {t.gmailConnected}
              </span>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={tokens.length === 0}
              className="px-4 py-2 text-xs font-medium text-[#161817] bg-white border border-[#D8D4CC] hover:bg-[#F3F1EC] disabled:opacity-40 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {t.exportCsvBtn}
            </button>

            <button
              type="button"
              onClick={() => void onSignOut()}
              className="px-3 py-2 text-xs font-medium text-[#4A4E4C] hover:text-[#161817] transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              {t.signOut}
            </button>
          </div>
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            role="status"
            className={`mt-6 px-4 py-3 rounded-lg border text-sm flex flex-wrap items-center justify-between gap-4 ${
              feedback.type === 'error'
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                : 'bg-[#FFF9E8] border-[#F3D37A] text-[#734E00]'
            }`}
          >
            <span>{feedback.text}</span>
            <div className="flex items-center gap-3 shrink-0">
              {feedback.type === 'success' &&
                tokens.length > 0 &&
                allEmailTargets.length > 0 &&
                emailedCount < allEmailTargets.length && (
                  <button
                    type="button"
                    onClick={() => void requestEmailConfirmation(allEmailTargets)}
                    disabled={busyAction === 'send-emails'}
                    className="px-3 py-1 text-xs font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] rounded-md transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3 h-3" aria-hidden="true" />
                    {t.sendEmailsBtn} ({allEmailTargets.length - emailedCount})
                  </button>
                )}
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-xs font-medium underline cursor-pointer whitespace-nowrap"
              >
                OK
              </button>
            </div>
          </div>
        )}

        {loadingWorkspace ? (
          <div className="mt-8 bg-white border border-[#E5E2DC] rounded-xl p-8">
            <div className="h-5 w-48 bg-[#ECEAE4] rounded mb-4 animate-pulse" />
            <div className="space-y-3">
              <div className="h-10 w-full bg-[#F3F1EC] rounded animate-pulse" />
              <div className="h-10 w-full bg-[#F3F1EC] rounded animate-pulse" />
              <div className="h-10 w-full bg-[#F3F1EC] rounded animate-pulse" />
            </div>
          </div>
        ) : !exchange ? (
          <section className="mt-8 bg-white border border-[#E5E2DC] rounded-xl p-8 max-w-2xl">
            <h2 className="font-display text-2xl font-semibold text-[#161817] mb-3">
              {t.loadTeamBtn}
            </h2>
            <p className="text-sm text-[#4A4E4C] leading-relaxed mb-6">
              {t.organizerLoginSubtitle}
            </p>
            <button
              type="button"
              onClick={handleInitializeTeam}
              disabled={busyAction === 'init'}
              className="px-5 py-2.5 text-sm font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {busyAction === 'init' ? t.loadingTeamBtn : t.loadTeamBtn}
            </button>
          </section>
        ) : (
          <>
            {/* 4-Column Metric Strip */}
            <section
              aria-label="Summary"
              className="mt-6 grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E2DC] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#E5E2DC]"
            >
              <div className="p-5">
                <p className="text-xs text-[#606562] mb-1">
                  {t.participantsMetric}
                </p>
                <p className="font-mono text-2xl font-medium tabular-nums text-[#161817]">
                  {participants.length}
                </p>
                <p className="text-xs text-[#4A4E4C] mt-1">
                  {isOddCount
                    ? t.oddRuleNote(ODD_RULE_RECIPIENT_LABEL)
                    : t.evenRuleNote}
                </p>
              </div>

              <div className="p-5">
                <p className="text-xs text-[#606562] mb-1">
                  {t.drawStatusMetric}
                </p>
                <p className="font-display text-2xl font-semibold text-[#161817]">
                  {tokens.length > 0 ? t.activeStatus : t.draftStatus}
                </p>
                <p className="text-xs text-[#4A4E4C] mt-1 tabular-nums">
                  {tokens.length > 0
                    ? `${t.lastDrawnPrefix} ${formatDateTime(exchange.lastDrawnAt)}`
                    : t.readyToDrawNote}
                </p>
              </div>

              <div className="p-5">
                <p className="text-xs text-[#606562] mb-1">
                  {t.linksOpenedMetric}
                </p>
                <p className="font-mono text-2xl font-medium tabular-nums text-[#161817]">
                  {openedCount} / {tokens.length}
                </p>
                <p className="text-xs text-[#4A4E4C] mt-1">
                  {t.linksOpenedSub}
                </p>
              </div>

              <div className="p-5">
                <p className="text-xs text-[#606562] mb-1">
                  {t.emailsSentMetric}
                </p>
                <p className="font-mono text-2xl font-medium tabular-nums text-[#855800]">
                  {emailedCount} / {tokens.length}
                </p>
                <p className="text-xs text-[#4A4E4C] mt-1">
                  {t.emailsSentSub}
                </p>
              </div>
            </section>

            {/* Workspace Toolbar */}
            <div className="mt-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="inline-flex items-center gap-1 p-1 bg-[#EFECE5] rounded-lg w-fit overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setActiveTab('links')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'links'
                      ? 'bg-white text-[#161817] shadow-2xs'
                      : 'text-[#4A4E4C] hover:text-[#161817]'
                  }`}
                >
                  {t.navLinksTab} ({tokens.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('roster')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'roster'
                      ? 'bg-white text-[#161817] shadow-2xs'
                      : 'text-[#4A4E4C] hover:text-[#161817]'
                  }`}
                >
                  {t.navRosterTab} ({participants.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('wishlist')}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeTab === 'wishlist'
                      ? 'bg-white text-[#161817] shadow-2xs'
                      : 'text-[#4A4E4C] hover:text-[#161817]'
                  }`}
                >
                  {t.navWishlist} ({wishlists.length})
                </button>
              </div>

              {activeTab !== 'wishlist' && (
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.searchWishlistPlaceholder}
                    aria-label={t.searchWishlistPlaceholder}
                    className="px-3 py-1.5 text-sm bg-white border border-[#D8D4CC] rounded-lg focus:outline-none focus:border-[#FFB519] w-56"
                  />

                  {activeTab === 'links' && tokens.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setShowRecipients((v) => !v)}
                        className="px-3 py-1.5 text-xs font-medium text-[#161817] bg-white border border-[#D8D4CC] hover:bg-[#F3F1EC] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                      >
                        {showRecipients ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                            {t.hideMatchesBtn}
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            {t.showMatchesBtn}
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyAllLinks}
                        className="px-3 py-1.5 text-xs font-medium text-[#161817] bg-white border border-[#D8D4CC] hover:bg-[#F3F1EC] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                      >
                        {copiedKey === 'all-links' ? (
                          <>
                            <Check
                              className="w-3.5 h-3.5 text-[#855800]"
                              aria-hidden="true"
                            />
                            {t.copiedAllLinksBtn}
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            {t.copyAllLinksBtn}
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => void requestEmailConfirmation(allEmailTargets)}
                        disabled={busyAction === 'send-emails'}
                        className="px-3.5 py-1.5 text-xs font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        {busyAction === 'send-emails'
                          ? t.sendingEmailsBtn
                          : `${t.sendEmailsBtn} (${allEmailTargets.length})`}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {activeTab === 'links' ? (
              <section className="mt-4 bg-white border border-[#E5E2DC] rounded-xl overflow-hidden">
                {tokens.length === 0 ? (
                  <div className="p-10 text-center">
                    <h2 className="font-display text-xl font-semibold text-[#161817] mb-2">
                      {t.readyToDrawNote}
                    </h2>
                    <p className="text-sm text-[#4A4E4C] max-w-md mx-auto mb-6">
                      {participants.length} {t.participantsMetric.toLowerCase()}
                    </p>
                    <button
                      type="button"
                      onClick={handleRunDraw}
                      disabled={busyAction === 'draw' || participants.length < 3}
                      className="px-5 py-2.5 text-sm font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-2"
                    >
                      <Shuffle className="w-4 h-4" aria-hidden="true" />
                      {busyAction === 'draw'
                        ? t.randomizingBtn
                        : t.randomizeBtn}
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-xs font-medium text-[#606562]">
                          <th className="py-3 px-4 w-12">#</th>
                          <th className="py-3 px-4">{t.colParticipant}</th>
                          <th className="py-3 px-4">{t.colEmail}</th>
                          <th className="py-3 px-4">{t.colAssignedTo}</th>
                          <th className="py-3 px-4">{t.colLinkStatus}</th>
                          <th className="py-3 px-4 text-right">{t.colActions}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E2DC] text-sm">
                        {filteredTokens.map((token, idx) => {
                          const personalUrl = getPersonalUrl(token.tokenId);
                          const isCopied = copiedKey === token.tokenId;
                          const email = getEmailForToken(token);
                          return (
                            <tr
                              key={token.tokenId}
                              className="hover:bg-[#FAF9F6] transition-colors"
                            >
                              <td className="py-3 px-4 font-mono text-xs text-[#606562] tabular-nums">
                                {String(idx + 1).padStart(2, '0')}
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-medium text-[#161817]">
                                  {token.giverName}
                                </div>
                                <div className="text-xs text-[#606562]">
                                  {token.giverRole || 'Team'}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-xs text-[#4A4E4C]">
                                {email || (
                                  <span className="text-[#9CA3AF]">
                                    {t.missingEmailLabel}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                {showRecipients ? (
                                  <span className="font-semibold text-[#855800]">
                                    {token.recipients.join(' · ')}
                                  </span>
                                ) : (
                                  <span className="text-xs text-[#606562]">
                                    {t.hiddenMatch(token.recipients.length)}
                                  </span>
                                )}
                              </td>
                              <td className="py-3 px-4 text-xs tabular-nums">
                                <div>
                                  {token.revealedAt ? (
                                    <span className="text-[#166534]">
                                      {t.openedPrefix}{' '}
                                      {formatDateTime(token.revealedAt)}
                                    </span>
                                  ) : (
                                    <span className="text-[#606562]">
                                      {t.notOpenedYet}
                                    </span>
                                  )}
                                </div>
                                {token.emailedAt && (
                                  <div className="text-[#855800]">
                                    {t.emailedPrefix}{' '}
                                    {formatDateTime(token.emailedAt)}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <div className="inline-flex items-center justify-end gap-2">
                                  {email && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void requestEmailConfirmation([
                                          { token, email },
                                        ])
                                      }
                                      title={t.sendEmailOne}
                                      aria-label={`${t.sendEmailOne}: ${token.giverName}`}
                                      className="px-2.5 py-1 text-xs font-medium text-[#855800] bg-white border border-[#FFB519] hover:bg-[#FFF9E8] rounded-md transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
                                    >
                                      <Mail
                                        className="w-3 h-3"
                                        aria-hidden="true"
                                      />
                                      {t.sendEmailOne}
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() =>
                                      void copyToClipboard(
                                        token.tokenId,
                                        personalUrl,
                                      )
                                    }
                                    className="px-2.5 py-1 text-xs font-medium text-[#161817] bg-white border border-[#D8D4CC] hover:bg-[#F3F1EC] rounded-md transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
                                  >
                                    {isCopied ? (
                                      <>
                                        <Check
                                          className="w-3 h-3 text-[#855800]"
                                          aria-hidden="true"
                                        />
                                        {t.copied}
                                      </>
                                    ) : (
                                      <>
                                        <Copy
                                          className="w-3 h-3"
                                          aria-hidden="true"
                                        />
                                        {t.copyLink}
                                      </>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => onPreviewToken(token.tokenId)}
                                    title={t.previewCard}
                                    aria-label={`${t.previewCard}: ${token.giverName}`}
                                    className="p-1.5 text-[#4A4E4C] hover:text-[#855800] rounded-md hover:bg-[#F3F1EC] transition-colors cursor-pointer"
                                  >
                                    <ExternalLink
                                      className="w-3.5 h-3.5"
                                      aria-hidden="true"
                                    />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ) : activeTab === 'roster' ? (
              <section className="mt-4 space-y-6">
                <form
                  onSubmit={handleAddPerson}
                  className="bg-white border border-[#E5E2DC] rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 items-end gap-4"
                >
                  <div className="md:col-span-4">
                    <label
                      htmlFor="participant-name"
                      className="block text-xs font-medium text-[#4A4E4C] mb-1.5"
                    >
                      {t.nameLabel}
                    </label>
                    <input
                      id="participant-name"
                      type="text"
                      required
                      maxLength={80}
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder={t.namePlaceholder}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D8D4CC] rounded-lg focus:outline-none focus:border-[#FFB519]"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label
                      htmlFor="participant-role"
                      className="block text-xs font-medium text-[#4A4E4C] mb-1.5"
                    >
                      {t.colRole}
                    </label>
                    <input
                      id="participant-role"
                      type="text"
                      maxLength={60}
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value)}
                      placeholder="Capitan 2"
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D8D4CC] rounded-lg focus:outline-none focus:border-[#FFB519]"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label
                      htmlFor="participant-email"
                      className="block text-xs font-medium text-[#4A4E4C] mb-1.5"
                    >
                      {t.colEmail}
                    </label>
                    <input
                      id="participant-email"
                      type="email"
                      maxLength={200}
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder={t.editEmailPlaceholder}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#D8D4CC] rounded-lg focus:outline-none focus:border-[#FFB519]"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <button
                      type="submit"
                      disabled={busyAction === 'add'}
                      className="w-full px-4 py-2 text-sm font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap inline-flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      {busyAction === 'add' ? t.addingPersonBtn : t.addPersonBtn}
                    </button>
                  </div>
                </form>

                <div className="bg-white border border-[#E5E2DC] rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#E5E2DC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-semibold text-[#161817]">
                        {t.navRosterTab}
                      </h2>
                      <p className="text-xs text-[#606562]">
                        {t.oddRuleNote(ODD_RULE_RECIPIENT_LABEL)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleRestoreTeam}
                      disabled={busyAction === 'restore'}
                      className="px-3 py-1.5 text-xs font-medium text-[#4A4E4C] hover:text-[#161817] border border-[#D8D4CC] hover:bg-[#F3F1EC] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      {t.restoreTeamBtn}
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-xs font-medium text-[#606562]">
                          <th className="py-3 px-4 w-12">#</th>
                          <th className="py-3 px-4">{t.colParticipant}</th>
                          <th className="py-3 px-4">{t.colRole}</th>
                          <th className="py-3 px-4">{t.colEmail}</th>
                          <th className="py-3 px-4">{t.specialRuleCol}</th>
                          <th className="py-3 px-4 text-right">{t.removeCol}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E2DC] text-sm">
                        {filteredParticipants.map((person, index) => {
                          const currentDraft =
                            editingEmails[person.id] ?? person.email;
                          const isEmailDirty = currentDraft !== person.email;
                          return (
                            <tr
                              key={person.id}
                              className="hover:bg-[#FAF9F6] transition-colors"
                            >
                              <td className="py-3 px-4 font-mono text-xs text-[#606562] tabular-nums">
                                {String(index + 1).padStart(2, '0')}
                              </td>
                              <td className="py-3 px-4 font-medium text-[#161817]">
                                {person.name}
                              </td>
                              <td className="py-3 px-4 text-xs text-[#606562]">
                                {person.role || 'Team'}
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2">
                                  <input
                                    type="email"
                                    value={currentDraft}
                                    onChange={(e) =>
                                      setEditingEmails((prev) => ({
                                        ...prev,
                                        [person.id]: e.target.value,
                                      }))
                                    }
                                    placeholder={t.editEmailPlaceholder}
                                    aria-label={`${t.colEmail}: ${person.name}`}
                                    className="px-2.5 py-1 text-xs bg-white border border-[#D8D4CC] rounded-md focus:outline-none focus:border-[#FFB519] w-48"
                                  />
                                  {isEmailDirty && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleSaveEmail(
                                          person.id,
                                          person.email,
                                        )
                                      }
                                      disabled={
                                        busyAction === `email-${person.id}`
                                      }
                                      className="px-2.5 py-1 text-xs font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                                    >
                                      {t.saveEmailBtn}
                                    </button>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-4 text-xs text-[#4A4E4C]">
                                {person.normalizedName.includes(
                                  'davis marshall',
                                )
                                  ? t.specialRuleOdd
                                  : t.specialRuleStandard}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleRemovePerson(
                                      person.id,
                                      person.name,
                                    )
                                  }
                                  disabled={
                                    busyAction === `remove-${person.id}` ||
                                    participants.length <= 3
                                  }
                                  aria-label={`${t.removeCol}: ${person.name}`}
                                  className="p-1.5 text-[#606562] hover:text-[#991B1B] disabled:opacity-30 rounded-md hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                                >
                                  <Trash2
                                    className="w-4 h-4"
                                    aria-hidden="true"
                                  />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            ) : (
              <div className="mt-6">
                <WishlistSection
                  t={t}
                  wishlists={wishlists}
                  loadingWishlists={loadingWorkspace}
                  onWishSubmitted={onRefresh}
                />
              </div>
            )}
          </>
        )}
      </main>

      {/* Mandatory User Confirmation Dialog before sending Gmail notifications */}
      {pendingEmailTargets && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-send-title"
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-6"
        >
          <div className="w-full max-w-lg bg-white border border-[#E5E2DC] rounded-xl p-6 space-y-4">
            <h2
              id="confirm-send-title"
              className="font-display text-xl font-semibold text-[#161817]"
            >
              {t.confirmSendTitle}
            </h2>

            <p className="text-sm text-[#4A4E4C] leading-relaxed">
              {pendingEmailTargets.length === 1
                ? t.confirmSendSingleBody(
                    pendingEmailTargets[0].token.giverName,
                    pendingEmailTargets[0].email,
                  )
                : t.confirmSendBody(pendingEmailTargets.length)}
            </p>

            {pendingEmailTargets.length > 1 && (
              <ul className="max-h-52 overflow-y-auto border border-[#E5E2DC] rounded-lg divide-y divide-[#E5E2DC] text-xs">
                {pendingEmailTargets.map((item) => (
                  <li
                    key={item.token.tokenId}
                    className="px-3 py-2 flex items-center justify-between gap-3"
                  >
                    <span className="font-medium text-[#161817]">
                      {item.token.giverName}
                    </span>
                    <span className="text-[#606562] truncate">{item.email}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingEmailTargets(null)}
                className="px-4 py-2 text-xs font-medium text-[#4A4E4C] bg-white border border-[#D8D4CC] hover:bg-[#F3F1EC] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {t.cancelAction}
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmSendEmails()}
                className="px-4 py-2 text-xs font-semibold text-[#161817] bg-[#FFB519] hover:bg-[#E5A00E] rounded-lg transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                {t.confirmSendAction}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
