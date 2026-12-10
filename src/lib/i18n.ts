export type Language = 'es' | 'en';

export interface AppStrings {
  brand: string;
  navWishlist: string;
  navHowItWorks: string;
  navOrganizer: string;
  navLinksTab: string;
  navRosterTab: string;
  navExportCsv: string;
  signIn: string;
  signInWithGoogle: string;
  signOut: string;
  connectGmail: string;
  gmailConnected: string;
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  heroSelectCta: string;
  wishlistFormTitle: string;
  wishlistFormSubtitle: string;
  selectTeamMember: string;
  customNameOption: string;
  step2Label: string;
  nameLabel: string;
  namePlaceholder: string;
  wishLabel: string;
  wishPlaceholder: string;
  emailLabel: string;
  emailHelper: string;
  emailPlaceholder: string;
  submitWish: string;
  savingWish: string;
  noSelfGuaranteeNote: string;
  slotAlreadyClaimedError: string;
  matchReadyNote: (giverName: string, email: string) => string;
  customRegisteredNote: (name: string, email: string) => string;
  checkAnotherNameBtn: string;
  copyPersonalLinkBtn: string;
  wishSavedMessage: (email: string, hasWish: boolean) => string;
  publicListTitle: string;
  publicListSubtitle: string;
  searchWishlistPlaceholder: string;
  noWishlistItems: string;
  wishlistCountLabel: (n: number) => string;
  updatedLabel: string;
  organizerLoginTitle: string;
  organizerLoginSubtitle: string;
  loadTeamBtn: string;
  loadingTeamBtn: string;
  randomizeBtn: string;
  reRandomizeBtn: string;
  randomizingBtn: string;
  exportCsvBtn: string;
  copyAllLinksBtn: string;
  copiedAllLinksBtn: string;
  showMatchesBtn: string;
  hideMatchesBtn: string;
  sendEmailsBtn: string;
  sendingEmailsBtn: string;
  participantsMetric: string;
  oddRuleNote: (name: string) => string;
  evenRuleNote: string;
  drawStatusMetric: string;
  activeStatus: string;
  draftStatus: string;
  lastDrawnPrefix: string;
  readyToDrawNote: string;
  linksOpenedMetric: string;
  linksOpenedSub: string;
  emailsSentMetric: string;
  emailsSentSub: string;
  colParticipant: string;
  colRole: string;
  colEmail: string;
  colAssignedTo: string;
  colLinkStatus: string;
  colActions: string;
  hiddenMatch: (count: number) => string;
  openedPrefix: string;
  notOpenedYet: string;
  emailedPrefix: string;
  copyLink: string;
  copied: string;
  sendEmailOne: string;
  previewCard: string;
  addPersonTitle: string;
  addPersonBtn: string;
  addingPersonBtn: string;
  restoreTeamBtn: string;
  specialRuleCol: string;
  specialRuleOdd: string;
  specialRuleStandard: string;
  removeCol: string;
  missingEmailLabel: string;
  editEmailPlaceholder: string;
  saveEmailBtn: string;
  confirmSendTitle: string;
  confirmSendBody: (count: number) => string;
  confirmSendSingleBody: (name: string, email: string) => string;
  confirmSendAction: string;
  cancelAction: string;
  revealPrivateLinkTag: string;
  revealPreviewTag: string;
  revealBackToOrganizer: string;
  revealHello: (name: string) => string;
  revealSealedCopy: string;
  revealOpenedCopy: (isDouble: boolean) => string;
  revealButton: string;
  revealingButton: string;
  revealPrivateNote: string;
  revealTwoTitle: string;
  revealOneTitle: string;
  revealRecipientLabel: (index: number) => string;
  revealRecipientWishTitle: (name: string) => string;
  revealNoWishYet: string;
  revealAddYourWishLink: string;
  revealSurpriseNote: string;
  revealEmailPromptTitle: string;
  revealEmailPromptBody: string;
  revealEmailSavedNote: string;
  revealInvalidTitle: string;
  revealInvalidBody: string;
  rule1Title: string;
  rule1Body: string;
  rule2Title: string;
  rule2Body: string;
  rule3Title: string;
  rule3Body: string;
}

export const STRINGS: Record<Language, AppStrings> = {
  es: {
    brand: 'Pangea Bocas',
    navWishlist: 'Elegir Nombre y Deseos',
    navHowItWorks: 'Cómo Funciona',
    navOrganizer: 'Organizador',
    navLinksTab: 'Asignaciones y Enlaces',
    navRosterTab: 'Equipo y Correos',
    navExportCsv: 'Exportar CSV',
    signIn: 'Organizador',
    signInWithGoogle: 'Acceder como Organizador con Google',
    signOut: 'Cerrar sesión',
    connectGmail: 'Conectar Gmail para enviar',
    gmailConnected: 'Gmail conectado',
    heroKicker: 'Bocas del Toro · Intercambio de Regalos',
    heroTitle: 'Intercambio de regalos de Pangea Bocas',
    heroSubtitle:
      'Haz clic en el botón con tu nombre, escribe tu correo (sin contraseña) y descubre al instante a quién te tocó regalarle.',
    heroSelectCta: 'Seleccionar mi nombre',
    wishlistFormTitle: '1. Selecciona tu nombre',
    wishlistFormSubtitle:
      'Elige tu nombre abajo, escribe tu correo para notificarte y ve en pantalla quién te tocó (nunca te toca tu mismo nombre).',
    selectTeamMember: 'Toca tu nombre en la lista',
    customNameOption: 'Otro nombre',
    step2Label: '2. Tu correo (sin contraseña) y lo que te gustaría recibir',
    nameLabel: 'Tu nombre (primer y segundo nombre)',
    namePlaceholder: 'Ej. Aron Jamal',
    wishLabel: '¿Qué te gustaría recibir? (opcional, visible para todos)',
    wishPlaceholder:
      'Ej. Camisa talla M, botella térmica, chocolates oscuros, accesorios de playa...',
    emailLabel: 'Tu correo electrónico (obligatorio, sin contraseña)',
    emailHelper:
      'No necesitas contraseña. Solo lo usamos para enviarte notificación con el nombre que te tocó.',
    emailPlaceholder: 'tu.correo@ejemplo.com',
    submitWish: 'Ver quién me tocó',
    savingWish: 'Buscando tu asignación...',
    noSelfGuaranteeNote:
      'Garantizado: nunca te puede tocar tu propio nombre ni se repiten personas.',
    slotAlreadyClaimedError:
      'Este nombre ya fue consultado con otro correo electrónico. Usa el mismo correo con el que te registraste o pide tu enlace al organizador.',
    matchReadyNote: (giverName: string, email: string) =>
      `Tu correo (${email}) quedó registrado para notificación. Verificado: a ${giverName} nunca se le asigna su propio nombre.`,
    customRegisteredNote: (name: string, email: string) =>
      `¡Registro guardado para ${name} (${email})! El organizador te incluirá en el próximo sorteo y te enviará tu enlace al correo.`,
    checkAnotherNameBtn: 'Cambiar o consultar otro nombre',
    copyPersonalLinkBtn: 'Copiar mi enlace privado',
    wishSavedMessage: (email: string, hasWish: boolean) =>
      hasWish
        ? `¡Listo! Tu correo (${email}) quedó registrado para recibir tu notificación y tu deseo ya aparece en la lista.`
        : `¡Listo! Tu correo (${email}) quedó registrado para recibir la notificación con el nombre que te tocó.`,
    publicListTitle: 'Lista de Deseos de Pangea Bocas',
    publicListSubtitle:
      'Visible para todo el equipo para que encuentres el regalo ideal.',
    searchWishlistPlaceholder: 'Buscar por nombre o regalo...',
    noWishlistItems:
      'Todavía no hay deseos publicados. ¡Sé la primera persona en agregar el tuyo!',
    wishlistCountLabel: (n: number) =>
      `${n} ${n === 1 ? 'deseo publicado' : 'deseos publicados'}`,
    updatedLabel: 'Actualizado',
    organizerLoginTitle: 'Acceso solo para el Organizador',
    organizerLoginSubtitle:
      'Los participantes no necesitan iniciar sesión ni crear contraseña. Solo el organizador (info@pangeabocas.com) entra con Google para sortear, exportar CSV y enviar los correos.',
    loadTeamBtn: 'Cargar Equipo Pangea Bocas (16)',
    loadingTeamBtn: 'Cargando equipo...',
    randomizeBtn: 'Sortear y Generar Enlaces',
    reRandomizeBtn: 'Volver a Sortear',
    randomizingBtn: 'Sorteando...',
    exportCsvBtn: 'Exportar CSV',
    copyAllLinksBtn: 'Copiar Todos los Enlaces',
    copiedAllLinksBtn: 'Enlaces Copiados',
    showMatchesBtn: 'Mostrar Asignaciones',
    hideMatchesBtn: 'Ocultar Asignaciones',
    sendEmailsBtn: 'Enviar Notificaciones por Gmail',
    sendingEmailsBtn: 'Enviando correos...',
    participantsMetric: 'Participantes',
    oddRuleNote: (name: string) =>
      `Número impar · ${name} recibe 2 nombres`,
    evenRuleNote: 'Número par · Sorteo 1 a 1 sin repetidos',
    drawStatusMetric: 'Estado del Sorteo',
    activeStatus: 'Activo',
    draftStatus: 'Borrador',
    lastDrawnPrefix: 'Último sorteo:',
    readyToDrawNote: 'Listo para sortear nombres',
    linksOpenedMetric: 'Enlaces Abiertos',
    linksOpenedSub: 'Seguimiento de quién ya abrió su enlace',
    emailsSentMetric: 'Correos Enviados',
    emailsSentSub: 'Notificaciones enviadas con Gmail',
    colParticipant: 'Participante',
    colRole: 'Área / Rol',
    colEmail: 'Correo de Notificación',
    colAssignedTo: 'Le tocó regalar a',
    colLinkStatus: 'Estado',
    colActions: 'Acciones',
    hiddenMatch: (count: number) =>
      `Oculto (${count} ${count === 1 ? 'nombre' : 'nombres'})`,
    openedPrefix: 'Abierto',
    notOpenedYet: 'Sin abrir',
    emailedPrefix: 'Correo enviado',
    copyLink: 'Copiar Enlace',
    copied: 'Copiado',
    sendEmailOne: 'Enviar correo',
    previewCard: 'Ver tarjeta',
    addPersonTitle: 'Agregar Participante al Sorteo',
    addPersonBtn: 'Agregar Persona',
    addingPersonBtn: 'Agregando...',
    restoreTeamBtn: 'Restaurar los 16 Originales',
    specialRuleCol: 'Regla Especial',
    specialRuleOdd: 'Recibe 2 nombres si el total es impar',
    specialRuleStandard: '1 asignación única',
    removeCol: 'Quitar',
    missingEmailLabel: 'Sin correo',
    editEmailPlaceholder: 'correo@ejemplo.com',
    saveEmailBtn: 'Guardar',
    confirmSendTitle: 'Confirmar envío de correos por Gmail',
    confirmSendBody: (count: number) =>
      `Se enviarán ${count} correo(s) desde tu cuenta de Gmail con el nombre asignado, la lista de deseos de su compañero/a y su enlace personal:`,
    confirmSendSingleBody: (name: string, email: string) =>
      `¿Enviar notificación por Gmail a ${name} (${email}) con su asignación y enlace personal?`,
    confirmSendAction: 'Confirmar y Enviar Correos',
    cancelAction: 'Cancelar',
    revealPrivateLinkTag: 'Enlace Privado',
    revealPreviewTag: 'Vista previa del organizador',
    revealBackToOrganizer: 'Volver al Organizador',
    revealHello: (name: string) => `Hola, ${name}`,
    revealSealedCopy:
      'Tu asignación confidencial para el intercambio de Pangea Bocas está lista para abrir.',
    revealOpenedCopy: (isDouble: boolean) =>
      isDouble
        ? 'Como el grupo tiene un número impar de participantes, tienes dos compañeros distintos asignados para este intercambio.'
        : 'Esta es la persona que te tocó en el intercambio de regalos de Pangea Bocas.',
    revealButton: 'Revelar Mi Amigo Secreto',
    revealingButton: 'Abriendo...',
    revealPrivateNote: 'Solo visible desde tu enlace personal.',
    revealTwoTitle: 'Tus 2 personas asignadas',
    revealOneTitle: 'Te tocó regalarle a',
    revealRecipientLabel: (index: number) => `Persona ${index + 1}`,
    revealRecipientWishTitle: (name: string) => `Lo que le gustaría a ${name}`,
    revealNoWishYet: 'Aún no ha publicado qué le gustaría recibir.',
    revealAddYourWishLink: '¿Ya anotaste qué te gustaría recibir? Agrégalo aquí',
    revealSurpriseNote:
      'Mantén tu asignación en secreto hasta el día del intercambio.',
    revealEmailPromptTitle: '¿Quieres recibir también este resultado por correo?',
    revealEmailPromptBody:
      'Escribe tu correo (sin contraseña) y opcionalmente lo que te gustaría recibir para que el organizador te envíe la notificación.',
    revealEmailSavedNote:
      '¡Correo guardado! El organizador te enviará la notificación a tu correo.',
    revealInvalidTitle: 'Este enlace no es válido o fue reemplazado',
    revealInvalidBody:
      'Es posible que el organizador haya realizado un nuevo sorteo. Solicita tu enlace actualizado al organizador de Pangea Bocas.',
    rule1Title: 'Sin Nombres Repetidos',
    rule1Body:
      'Algoritmo criptográfico que garantiza que nadie se saque a sí mismo y ningún nombre se repita.',
    rule2Title: 'Presupuesto del Regalo',
    rule2Body:
      'El regalo debe tener un valor de $25 mínimo a $40 máximo.',
    rule3Title: 'Solo Nombre y Correo',
    rule3Body:
      'Nadie necesita crear contraseña: solo seleccionas tu nombre, anotas tu correo y ves en pantalla quién te tocó.',
  },
  en: {
    brand: 'Pangea Bocas',
    navWishlist: 'Pick Name & Wishlist',
    navHowItWorks: 'How It Works',
    navOrganizer: 'Organizer',
    navLinksTab: 'Assignments & Links',
    navRosterTab: 'Team & Emails',
    navExportCsv: 'Export CSV',
    signIn: 'Organizer',
    signInWithGoogle: 'Organizer Sign in with Google',
    signOut: 'Sign Out',
    connectGmail: 'Connect Gmail to Send',
    gmailConnected: 'Gmail Connected',
    heroKicker: 'Bocas del Toro · Company Gift Exchange',
    heroTitle: 'Pangea Bocas Gift Exchange',
    heroSubtitle:
      'Click the button with your name, enter your email (no password), and immediately see who you got on screen.',
    heroSelectCta: 'Select my name',
    wishlistFormTitle: '1. Select your name',
    wishlistFormSubtitle:
      'Tap your name below, enter your email to get notified, and see your match right on screen (you can never draw yourself).',
    selectTeamMember: 'Tap your name on the team list',
    customNameOption: 'Other name',
    step2Label: '2. Your email (no password) & gift wishlist',
    nameLabel: 'Your name (first & second name)',
    namePlaceholder: 'e.g. Aron Jamal',
    wishLabel: 'What would you like? (optional, shared with everyone)',
    wishPlaceholder:
      'e.g. Size M shirt, insulated bottle, dark chocolate, beach gear...',
    emailLabel: 'Your email address (required, no password)',
    emailHelper:
      'No password needed. Used only to email you the name you got.',
    emailPlaceholder: 'you@example.com',
    submitWish: 'See Who I Got',
    savingWish: 'Finding your match...',
    noSelfGuaranteeNote:
      'Guaranteed: you can never draw your own name and no name appears twice.',
    slotAlreadyClaimedError:
      'This name was already claimed with a different email address. Please use the same email you registered with or ask your organizer for your personal link.',
    matchReadyNote: (giverName: string, email: string) =>
      `Your email (${email}) is registered for notifications. Verified: ${giverName} can never be matched with themselves.`,
    customRegisteredNote: (name: string, email: string) =>
      `Registration saved for ${name} (${email})! The organizer will include you in the next draw and email your match link.`,
    checkAnotherNameBtn: 'Select another name',
    copyPersonalLinkBtn: 'Copy my private link',
    wishSavedMessage: (email: string, hasWish: boolean) =>
      hasWish
        ? `Saved! Your email (${email}) is registered for notifications and your wish is now on the team board.`
        : `Saved! Your email (${email}) is registered so you will be notified with your match.`,
    publicListTitle: 'Pangea Bocas Wishlist',
    publicListSubtitle:
      'Shared with everyone on the team so you can pick the right gift.',
    searchWishlistPlaceholder: 'Search by name or gift idea...',
    noWishlistItems:
      'No wishes posted yet. Be the first person on the team to add yours!',
    wishlistCountLabel: (n: number) =>
      `${n} ${n === 1 ? 'wish posted' : 'wishes posted'}`,
    updatedLabel: 'Updated',
    organizerLoginTitle: 'Organizer Access Only',
    organizerLoginSubtitle:
      'Team members do not need a password or sign-in. Only the organizer (info@pangeabocas.com) opens this panel with Google to run the draw, export CSV, and send Gmail notifications.',
    loadTeamBtn: 'Load Pangea Bocas Team (16)',
    loadingTeamBtn: 'Loading team...',
    randomizeBtn: 'Randomize & Generate Links',
    reRandomizeBtn: 'Re-Randomize Draw',
    randomizingBtn: 'Randomizing...',
    exportCsvBtn: 'Export CSV',
    copyAllLinksBtn: 'Copy All Links',
    copiedAllLinksBtn: 'Copied All Links',
    showMatchesBtn: 'Show Matches',
    hideMatchesBtn: 'Hide Matches',
    sendEmailsBtn: 'Send Gmail Notifications',
    sendingEmailsBtn: 'Sending emails...',
    participantsMetric: 'Participants',
    oddRuleNote: (name: string) =>
      `Odd count · ${name} gets 2 names`,
    evenRuleNote: 'Even count · 1-to-1 unique match',
    drawStatusMetric: 'Draw Status',
    activeStatus: 'Active',
    draftStatus: 'Draft',
    lastDrawnPrefix: 'Last drawn:',
    readyToDrawNote: 'Ready to randomize names',
    linksOpenedMetric: 'Links Opened',
    linksOpenedSub: 'Tracks who opened their card',
    emailsSentMetric: 'Emails Sent',
    emailsSentSub: 'Notifications sent via Gmail',
    colParticipant: 'Participant',
    colRole: 'Role',
    colEmail: 'Notification Email',
    colAssignedTo: 'Assigned Recipient',
    colLinkStatus: 'Status',
    colActions: 'Actions',
    hiddenMatch: (count: number) =>
      `Hidden (${count} ${count === 1 ? 'name' : 'names'})`,
    openedPrefix: 'Opened',
    notOpenedYet: 'Not opened yet',
    emailedPrefix: 'Emailed',
    copyLink: 'Copy Link',
    copied: 'Copied',
    sendEmailOne: 'Send email',
    previewCard: 'Preview card',
    addPersonTitle: 'Add Participant to Draw',
    addPersonBtn: 'Add Person',
    addingPersonBtn: 'Adding...',
    restoreTeamBtn: 'Restore Original 16',
    specialRuleCol: 'Special Rule',
    specialRuleOdd: 'Gets 2 names if total count is odd',
    specialRuleStandard: 'Standard 1 match',
    removeCol: 'Remove',
    missingEmailLabel: 'No email',
    editEmailPlaceholder: 'email@example.com',
    saveEmailBtn: 'Save',
    confirmSendTitle: 'Confirm sending Gmail notifications',
    confirmSendBody: (count: number) =>
      `This will send ${count} email(s) from your Gmail account with each person's assigned match, their recipient's wishlist, and personal link:`,
    confirmSendSingleBody: (name: string, email: string) =>
      `Send a Gmail notification to ${name} (${email}) with their assigned match and personal reveal link?`,
    confirmSendAction: 'Confirm & Send Emails',
    cancelAction: 'Cancel',
    revealPrivateLinkTag: 'Private Link',
    revealPreviewTag: 'Organizer preview',
    revealBackToOrganizer: 'Back to Organizer',
    revealHello: (name: string) => `Hello, ${name}`,
    revealSealedCopy:
      'Your personal Pangea Bocas gift exchange match is sealed and ready to open.',
    revealOpenedCopy: (isDouble: boolean) =>
      isDouble
        ? 'Because the group has an odd number of participants, you have two unique colleagues assigned for this exchange.'
        : 'Here is your confidential gift exchange match for Pangea Bocas.',
    revealButton: 'Reveal My Match',
    revealingButton: 'Opening...',
    revealPrivateNote: 'Only visible on your personal link.',
    revealTwoTitle: 'Your 2 assigned recipients',
    revealOneTitle: 'You are giving a gift to',
    revealRecipientLabel: (index: number) => `Recipient ${index + 1}`,
    revealRecipientWishTitle: (name: string) => `What ${name} would like`,
    revealNoWishYet: 'Has not posted a wishlist item yet.',
    revealAddYourWishLink: 'Haven’t posted what you would like? Add your wish here',
    revealSurpriseNote:
      'Keep your match a surprise until the Pangea Bocas exchange.',
    revealEmailPromptTitle: 'Also get this match by email',
    revealEmailPromptBody:
      'Enter your email (no password) and optionally what you would like so the organizer can email you your match.',
    revealEmailSavedNote:
      'Email saved! The organizer will send your notification to your inbox.',
    revealInvalidTitle: 'This gift exchange link is invalid or expired',
    revealInvalidBody:
      'The organizer may have run a new draw. Please ask your Pangea Bocas organizer for your updated link.',
    rule1Title: 'Zero Duplicates',
    rule1Body:
      'Cryptographic derangement ensures nobody draws themselves and no name appears twice.',
    rule2Title: 'Gift Budget',
    rule2Body:
      'Gifts must be between $25 and $40 maximum.',
    rule3Title: 'Name & Email Only',
    rule3Body:
      'No password required: just click your name, enter your email, and see who you got right on screen.',
  },
};
