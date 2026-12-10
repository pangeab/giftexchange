export interface SeedParticipant {
  name: string;
  role: string;
}

export const ODD_RULE_RECIPIENT_LABEL = 'Davis Marshall';

export const PANGEA_BOCAS_TEAM: SeedParticipant[] = [
  { name: 'Adalberto Earlington', role: 'Capitan 1' },
  { name: 'Aron Jamal', role: 'Capitan 2' },
  { name: 'Mario Efrain', role: 'Capitan 2' },
  { name: 'Ricardo Ernesto', role: 'Capitan 2' },
  { name: 'Yeyckel Alberto', role: 'Marinero' },
  { name: 'Juan Carlos', role: 'Dockman' },
  { name: 'Nairobis Naishiri', role: 'Soporte & Recepcion' },
  { name: 'Marisol Jasmileth', role: 'Soporte & Recepcion' },
  { name: 'Luis Carlos', role: 'Ayudante General' },
  { name: 'Holmar Shanon', role: 'Seguridad & Can' },
  { name: 'Irwin Clarence', role: 'Seguridad & Can' },
  { name: 'Maria Fernanda', role: 'Administracion' },
  { name: 'Davis Marshall', role: 'Administracion' },
  { name: 'Samu', role: 'Team' },
  { name: 'Niconel', role: 'Team' },
  { name: 'Deylan', role: 'Team' },
];

export function normalizeParticipantName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isDavisMarshall(name: string): boolean {
  const norm = normalizeParticipantName(name);
  return (
    norm === 'davis marshall' ||
    norm === 'deivis marshall' ||
    norm === 'deivis aristides' ||
    norm.includes('davis marshall') ||
    norm.includes('deivis')
  );
}
