export interface CsvAssignmentRow {
  giverName: string;
  giverRole: string;
  giverEmail: string;
  recipients: string[];
  linkUrl: string;
  openedAtText: string;
  emailedAtText: string;
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  if (/[",\n\r]/.test(safe)) {
    return `"${safe}"`;
  }
  return safe;
}

export function buildExchangeCsv(rows: CsvAssignmentRow[]): string {
  const headers = [
    'Giver',
    'Role',
    'Email',
    'Assigned Recipient 1',
    'Assigned Recipient 2',
    'Personal Link',
    'Link Status',
    'Email Notification Status',
  ];

  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const row of rows) {
    const rec1 = row.recipients[0] ?? '';
    const rec2 = row.recipients[1] ?? '';
    const cells = [
      row.giverName,
      row.giverRole,
      row.giverEmail,
      rec1,
      rec2,
      row.linkUrl,
      row.openedAtText,
      row.emailedAtText,
    ];
    lines.push(cells.map(escapeCsvCell).join(','));
  }

  return '\uFEFF' + lines.join('\r\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
