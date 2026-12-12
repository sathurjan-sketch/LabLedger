export type CsvCellValue =
  | string
  | number
  | boolean
  | Date
  | null
  | undefined;

const FORMULA_PREFIX_PATTERN = /^[=+\-@\t\r]/;
const NEEDS_QUOTING_PATTERN = /[",\r\n]/;

/**
 * Escapes a single CSV cell per RFC 4180 and neutralizes spreadsheet
 * formula injection by prefixing dangerous leading characters with `'`.
 */
export function escapeCsvCell(value: CsvCellValue): string {
  if (value === null || value === undefined) {
    return "";
  }

  let text: string;
  if (value instanceof Date) {
    text = value.toISOString();
  } else if (typeof value === "string") {
    text = value;
  } else {
    text = String(value);
  }

  const sanitized = FORMULA_PREFIX_PATTERN.test(text) ? `'${text}` : text;

  if (NEEDS_QUOTING_PATTERN.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }

  return sanitized;
}

export function toCsvString(
  headers: readonly string[],
  rows: ReadonlyArray<ReadonlyArray<CsvCellValue>>
): string {
  const headerLine = headers.map((header) => escapeCsvCell(header)).join(",");
  const dataLines = rows.map((row) =>
    row.map((cell) => escapeCsvCell(cell)).join(",")
  );
  return [headerLine, ...dataLines].join("\r\n");
}
