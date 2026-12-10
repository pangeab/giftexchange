export interface GiftNotificationPayload {
  toEmail: string;
  giverName: string;
  recipients: Array<{
    name: string;
    wishlist?: string;
  }>;
  personalLink: string;
}

function encodeBase64Utf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function toBase64Url(input: string): string {
  return encodeBase64Utf8(input)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function encodeMimeHeader(value: string): string {
  return `=?UTF-8?B?${encodeBase64Utf8(value)}?=`;
}

export async function sendGiftMatchEmail(
  accessToken: string,
  payload: GiftNotificationPayload,
): Promise<void> {
  const recipientNamesEs = payload.recipients.map((r) => r.name).join(' y ');
  const recipientNamesEn = payload.recipients.map((r) => r.name).join(' and ');

  const wishlistLinesEs = payload.recipients
    .map((r) =>
      r.wishlist
        ? `• ${r.name} desea: ${r.wishlist}`
        : `• ${r.name}: aún no ha publicado su lista de deseos`,
    )
    .join('\n');

  const wishlistLinesEn = payload.recipients
    .map((r) =>
      r.wishlist
        ? `• ${r.name} would like: ${r.wishlist}`
        : `• ${r.name}: has not posted a wishlist item yet`,
    )
    .join('\n');

  const subject = `Pangea Bocas — Tu Amigo Secreto / Your Gift Exchange Match`;

  const body = [
    `Hola ${payload.giverName},`,
    ``,
    `¡Ya se realizó el sorteo del Intercambio de Regalos de Pangea Bocas!`,
    ``,
    `Te tocó regalarle a: ${recipientNamesEs}`,
    ``,
    `Lista de deseos:`,
    wishlistLinesEs,
    ``,
    `Tu enlace personal (puedes revisarlo cuando quieras):`,
    payload.personalLink,
    ``,
    `---`,
    ``,
    `Hello ${payload.giverName},`,
    ``,
    `The Pangea Bocas Gift Exchange draw is complete!`,
    ``,
    `You have been matched with: ${recipientNamesEn}`,
    ``,
    `Wishlist:`,
    wishlistLinesEn,
    ``,
    `Your personal link:`,
    payload.personalLink,
  ].join('\r\n');

  const rawEmail = [
    `To: ${payload.toEmail}`,
    `Subject: ${encodeMimeHeader(subject)}`,
    `MIME-Version: 1.0`,
    `Content-Type: text/plain; charset="UTF-8"`,
    `Content-Transfer-Encoding: base64`,
    ``,
    encodeBase64Utf8(body),
  ].join('\r\n');

  const response = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        raw: toBase64Url(rawEmail),
      }),
    },
  );

  if (!response.ok) {
    const errorData = await response.text();
    throw new Error(
      `Gmail API error (${response.status}): ${errorData || 'Unable to send email'}`,
    );
  }
}
