import type { AnnualGameEligibility } from "@/features/go-force/types";

/** Maximum accepted JSON file size: 512 KiB. */
export const ANNUAL_GAME_IMPORT_MAX_BYTES = 524_288;

/** Maximum accepted number of game records in one file. */
export const ANNUAL_GAME_IMPORT_MAX_RECORDS = 500;

export type AnnualGameImportRecord = {
  title: string;
  gotyYear: number;
  genre: string;
  platforms: string[];
  release_date: string;
  developer: string;
  publisher: string;
  eligibilityState: AnnualGameEligibility;
  displayOrder: number;
  cover_art: string | null;
  youtube_video_trailer: string | null;
};

export type AnnualGameImportIssue = {
  /** One-based position of the record in the uploaded array. */
  position: number;
  messages: string[];
};

export type AnnualGameImportDuplicate = {
  /** One-based position of the duplicate record in the uploaded array. */
  position: number;
  title: string;
  reason: "file" | "existing";
};

export type AnnualGameImportFailure = {
  ok: false;
  error: string;
};

export type AnnualGameImportSuccess = {
  ok: true;
  /** The single GOTY year shared by the valid records, or null when none are valid. */
  gotyYear: number | null;
  /** Valid records, including duplicates, in file order. */
  records: AnnualGameImportRecord[];
  /** One-based file positions matching `records`. */
  recordPositions: number[];
  /** Valid, non-duplicate records ready to insert. */
  additions: AnnualGameImportRecord[];
  invalidRecords: AnnualGameImportIssue[];
  duplicateRecords: AnnualGameImportDuplicate[];
  addCount: number;
  skipCount: number;
};

export type AnnualGameImportResult = AnnualGameImportFailure | AnnualGameImportSuccess;

export type AnnualGameImportExisting = {
  goty_year: number;
  title: string;
};

export type AnnualGameImportOptions = {
  /** Annual games already stored, used to report existing-title duplicates. */
  existingGames?: readonly AnnualGameImportExisting[];
  /** File size in bytes; defaults to the UTF-8 length of the submitted text. */
  byteLength?: number;
};

/** Normalizes a title for the case-insensitive, trimmed uniqueness rule. */
export function annualGameImportTitleKey(title: string): string {
  return title.trim().toLocaleLowerCase();
}

function utf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validateRequiredText(
  entry: Record<string, unknown>,
  field: string,
  maxLength: number,
  messages: string[],
): string | null {
  if (!Object.hasOwn(entry, field) || typeof entry[field] !== "string") {
    messages.push(`${field} is required and must be a text value.`);
    return null;
  }
  const trimmed = entry[field].trim();
  if (trimmed.length === 0 || trimmed.length > maxLength) {
    messages.push(`${field} must be 1 to ${maxLength} characters.`);
    return null;
  }
  return trimmed;
}

function validatePlatforms(entry: Record<string, unknown>, messages: string[]): string[] | null {
  if (!Object.hasOwn(entry, "platforms") || !Array.isArray(entry.platforms)) {
    messages.push("platforms is required and must be an array of text values.");
    return null;
  }
  if (entry.platforms.length === 0) {
    messages.push("platforms must contain at least one platform.");
    return null;
  }

  const normalized: string[] = [];
  const seen = new Set<string>();
  let hasInvalidItem = false;
  let hasDuplicate = false;

  for (const item of entry.platforms) {
    if (typeof item !== "string") {
      hasInvalidItem = true;
      continue;
    }
    const trimmed = item.trim();
    if (!trimmed) {
      hasInvalidItem = true;
      continue;
    }
    const key = trimmed.toLocaleLowerCase();
    if (seen.has(key)) {
      hasDuplicate = true;
      continue;
    }
    seen.add(key);
    normalized.push(trimmed);
  }

  if (hasInvalidItem) {
    messages.push("platforms must contain only nonblank text values.");
  }
  if (hasDuplicate) {
    messages.push("platforms must not contain duplicate platform names.");
  }
  if (hasInvalidItem || hasDuplicate) return null;

  return normalized;
}

function validateReleaseDate(entry: Record<string, unknown>, messages: string[]): string | null {
  if (!Object.hasOwn(entry, "release_date") || typeof entry.release_date !== "string") {
    messages.push("release_date is required and must be a YYYY-MM-DD date.");
    return null;
  }
  const trimmed = entry.release_date.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) {
    messages.push("release_date must be a valid calendar date in YYYY-MM-DD format.");
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    messages.push("release_date must be a valid calendar date in YYYY-MM-DD format.");
    return null;
  }

  return trimmed;
}

function parseHttpUrl(value: string): URL | null {
  if (value.length > 2048) return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function isYouTubeHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "youtube.com" ||
    host.endsWith(".youtube.com") ||
    host === "youtu.be" ||
    host.endsWith(".youtu.be")
  );
}

function validateOptionalUrl(
  entry: Record<string, unknown>,
  field: "cover_art" | "youtube_video_trailer",
  messages: string[],
): string | null | undefined {
  if (!Object.hasOwn(entry, field) || typeof entry[field] !== "string") {
    messages.push(`${field} is required (use "" when unavailable).`);
    return undefined;
  }
  const trimmed = entry[field].trim();
  if (trimmed === "") return null;

  const parsed = parseHttpUrl(trimmed);
  if (!parsed) {
    messages.push(`${field} must be blank or a valid http/https URL.`);
    return undefined;
  }

  if (field === "youtube_video_trailer" && !isYouTubeHost(parsed.hostname)) {
    messages.push("youtube_video_trailer must be blank or a YouTube URL (youtube.com or youtu.be).");
    return undefined;
  }

  return trimmed;
}

function validateImportRecord(entry: Record<string, unknown>): {
  record: AnnualGameImportRecord | null;
  messages: string[];
} {
  const messages: string[] = [];

  const title = validateRequiredText(entry, "title", 200, messages);

  let gotyYear: number | null = null;
  if (
    !Object.hasOwn(entry, "gotyYear") ||
    typeof entry.gotyYear !== "number" ||
    !Number.isInteger(entry.gotyYear) ||
    entry.gotyYear < 2000 ||
    entry.gotyYear > 2100
  ) {
    messages.push("gotyYear is required and must be a whole number from 2000 to 2100.");
  } else {
    gotyYear = entry.gotyYear;
  }

  const genre = validateRequiredText(entry, "genre", 120, messages);
  const platforms = validatePlatforms(entry, messages);
  const releaseDate = validateReleaseDate(entry, messages);
  const developer = validateRequiredText(entry, "developer", 160, messages);
  const publisher = validateRequiredText(entry, "publisher", 160, messages);

  let eligibilityState: AnnualGameEligibility | null = null;
  if (
    !Object.hasOwn(entry, "eligibilityState") ||
    (entry.eligibilityState !== "eligible" && entry.eligibilityState !== "ineligible")
  ) {
    messages.push("eligibilityState is required and must be 'eligible' or 'ineligible'.");
  } else {
    eligibilityState = entry.eligibilityState;
  }

  let displayOrder: number | null = null;
  if (
    !Object.hasOwn(entry, "displayOrder") ||
    typeof entry.displayOrder !== "number" ||
    !Number.isInteger(entry.displayOrder) ||
    entry.displayOrder < 0 ||
    entry.displayOrder > 10000
  ) {
    messages.push("displayOrder is required and must be a whole number from 0 to 10000.");
  } else {
    displayOrder = entry.displayOrder;
  }

  const coverArt = validateOptionalUrl(entry, "cover_art", messages);
  const trailer = validateOptionalUrl(entry, "youtube_video_trailer", messages);

  if (
    messages.length > 0 ||
    title === null ||
    gotyYear === null ||
    genre === null ||
    platforms === null ||
    releaseDate === null ||
    developer === null ||
    publisher === null ||
    eligibilityState === null ||
    displayOrder === null ||
    coverArt === undefined ||
    trailer === undefined
  ) {
    return { record: null, messages: Array.from(new Set(messages)) };
  }

  return {
    record: {
      title,
      gotyYear,
      genre,
      platforms,
      release_date: releaseDate,
      developer,
      publisher,
      eligibilityState,
      displayOrder,
      cover_art: coverArt,
      youtube_video_trailer: trailer,
    },
    messages: [],
  };
}

/**
 * Parses and validates one annual-game JSON document for review or server-side
 * revalidation. Structural problems reject the whole file; per-record problems
 * are returned as positioned findings so the admin can correct the file.
 */
export function parseAnnualGameImport(
  rawText: string,
  { existingGames = [], byteLength = utf8ByteLength(rawText) }: AnnualGameImportOptions = {},
): AnnualGameImportResult {
  if (byteLength > ANNUAL_GAME_IMPORT_MAX_BYTES) {
    return { ok: false, error: "Choose a JSON file that is 512 KiB or smaller." };
  }
  if (!rawText.trim()) {
    return { ok: false, error: "The selected JSON file is empty." };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return { ok: false, error: "The selected file is not valid JSON." };
  }

  if (!Array.isArray(parsedJson)) {
    return { ok: false, error: "The JSON file must contain an array of game records." };
  }
  if (parsedJson.length === 0) {
    return { ok: false, error: "The JSON file must contain at least one game record." };
  }
  if (parsedJson.length > ANNUAL_GAME_IMPORT_MAX_RECORDS) {
    return {
      ok: false,
      error: `Import at most ${ANNUAL_GAME_IMPORT_MAX_RECORDS} games at a time.`,
    };
  }

  const records: { record: AnnualGameImportRecord; position: number }[] = [];
  const invalidRecords: AnnualGameImportIssue[] = [];

  parsedJson.forEach((entry, index) => {
    const position = index + 1;
    if (!isRecord(entry)) {
      invalidRecords.push({ position, messages: ["Each record must be a JSON object."] });
      return;
    }

    const { record, messages } = validateImportRecord(entry);
    if (!record) {
      invalidRecords.push({ position, messages });
      return;
    }

    records.push({ position, record });
  });

  const years = Array.from(new Set(records.map(({ record }) => record.gotyYear)));
  if (years.length > 1) {
    return {
      ok: false,
      error: "All records in the file must use the same GOTY year.",
    };
  }
  const gotyYear = years[0] ?? null;

  const existingKeys = new Set(
    existingGames.map((game) => `${game.goty_year}:${annualGameImportTitleKey(game.title)}`),
  );
  const seenKeys = new Set<string>();
  const additions: AnnualGameImportRecord[] = [];
  const duplicateRecords: AnnualGameImportDuplicate[] = [];

  records.forEach(({ record, position }) => {
    const key = annualGameImportTitleKey(record.title);
    const scopedKey = `${record.gotyYear}:${key}`;
    if (existingKeys.has(scopedKey)) {
      duplicateRecords.push({ position, title: record.title, reason: "existing" });
      return;
    }
    if (seenKeys.has(key)) {
      duplicateRecords.push({ position, title: record.title, reason: "file" });
      return;
    }
    seenKeys.add(key);
    additions.push(record);
  });

  return {
    ok: true,
    gotyYear,
    records: records.map(({ record }) => record),
    recordPositions: records.map(({ position }) => position),
    additions,
    invalidRecords,
    duplicateRecords,
    addCount: additions.length,
    skipCount: duplicateRecords.length,
  };
}
