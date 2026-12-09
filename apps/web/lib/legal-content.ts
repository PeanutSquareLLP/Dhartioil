import fs from "node:fs/promises";
import path from "node:path";
import { existsSync } from "node:fs";

export type LegalSection = {
  heading: string;
  paragraphs: string[];
};

export type LegalDocument = {
  title: string;
  sections: LegalSection[];
};

const NUMBERED_HEADING = /^(?:\d+\.\s+.+|\d+(?:\.\d+)+\s+.+)/;
const INTRO_HEADING = /^(Introduction)$/i;

function resolveDocsFile(filename: string): string {
  const candidates = [
    path.join(process.cwd(), "docs", filename),
    path.join(process.cwd(), "..", "docs", filename),
    path.join(process.cwd(), "..", "..", "docs", filename),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(`Legal doc not found: ${filename} (cwd=${process.cwd()})`);
}

function isHeading(line: string): boolean {
  return NUMBERED_HEADING.test(line) || INTRO_HEADING.test(line);
}

function flushParagraphs(buffer: string[], paragraphs: string[]): void {
  if (buffer.length === 0) return;

  const allShortListish = buffer.every(
    (line) =>
      line.length < 90 &&
      !line.endsWith(".") &&
      !line.includes("@") &&
      !/^Address:/i.test(line) &&
      !/^Email:/i.test(line),
  );

  if (buffer.length > 1 && allShortListish) {
    paragraphs.push(...buffer.map((item) => `• ${item}`));
  } else {
    paragraphs.push(buffer.join(" "));
  }
  buffer.length = 0;
}

function parseLegalMarkdown(raw: string): LegalDocument {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const nonEmptyStart = lines.findIndex((l) => l.trim().length > 0);
  if (nonEmptyStart < 0) {
    return { title: "Untitled", sections: [] };
  }

  const title = lines[nonEmptyStart]!.trim();
  const sections: LegalSection[] = [];
  const lineBuffer: string[] = [];
  let sectionIndex = -1;

  const activeSection = (): LegalSection | null =>
    sectionIndex >= 0 ? sections[sectionIndex]! : null;

  const ensureSection = (heading = "Introduction"): LegalSection => {
    const existing = activeSection();
    if (existing) return existing;
    const created: LegalSection = { heading, paragraphs: [] };
    sections.push(created);
    sectionIndex = sections.length - 1;
    return created;
  };

  const startSection = (heading: string) => {
    const existing = activeSection();
    if (existing) {
      flushParagraphs(lineBuffer, existing.paragraphs);
    } else if (lineBuffer.length > 0) {
      flushParagraphs(lineBuffer, ensureSection().paragraphs);
    }
    const created: LegalSection = { heading, paragraphs: [] };
    sections.push(created);
    sectionIndex = sections.length - 1;
  };

  for (let i = nonEmptyStart + 1; i < lines.length; i++) {
    const line = lines[i]!.trim();

    if (!line) {
      const existing = activeSection();
      if (existing) {
        flushParagraphs(lineBuffer, existing.paragraphs);
      } else if (lineBuffer.length > 0) {
        flushParagraphs(lineBuffer, ensureSection().paragraphs);
      }
      continue;
    }

    if (isHeading(line)) {
      startSection(line);
      continue;
    }

    lineBuffer.push(line);
    ensureSection();
  }

  const finalSection = activeSection();
  if (finalSection) {
    flushParagraphs(lineBuffer, finalSection.paragraphs);
  } else if (lineBuffer.length > 0) {
    flushParagraphs(lineBuffer, ensureSection().paragraphs);
  }

  return { title, sections };
}

async function loadLegalDoc(filename: string): Promise<LegalDocument> {
  const filePath = resolveDocsFile(filename);
  const raw = await fs.readFile(filePath, "utf8");
  return parseLegalMarkdown(raw);
}

export function getPrivacyPolicy(): Promise<LegalDocument> {
  return loadLegalDoc("privacy-policy.md");
}

export function getTermsAndConditions(): Promise<LegalDocument> {
  return loadLegalDoc("terms-and-condition.md");
}

export function getCancellationRefundPolicy(): Promise<LegalDocument> {
  return loadLegalDoc("cancellation-refund.md");
}
