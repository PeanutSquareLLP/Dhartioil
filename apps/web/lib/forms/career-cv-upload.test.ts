import { describe, expect, it } from "vitest";

import {
  CAREER_CV_PRIVATE_PREFIX,
  careerCvBytesMatchExt,
  isStoredCareerCvRef,
  resolveCareerCvDiskPath,
} from "./career-cv-upload";

const PDF = Buffer.from("%PDF-1.7\n");
const DOC = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00]);
const DOCX = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00]);

describe("career CV storage", () => {
  it("accepts PDF, DOC, and DOCX signatures for the matching extension", () => {
    expect(careerCvBytesMatchExt(".pdf", PDF)).toBe(true);
    expect(careerCvBytesMatchExt(".doc", DOC)).toBe(true);
    expect(careerCvBytesMatchExt(".docx", DOCX)).toBe(true);
  });

  it("rejects a renamed file whose bytes do not match the extension", () => {
    expect(careerCvBytesMatchExt(".pdf", DOCX)).toBe(false);
    expect(careerCvBytesMatchExt(".docx", PDF)).toBe(false);
    expect(careerCvBytesMatchExt(".doc", Buffer.from("not a document"))).toBe(false);
  });

  it("accepts private and legacy stored references", () => {
    expect(isStoredCareerCvRef(`${CAREER_CV_PRIVATE_PREFIX}2026/10/15/cv-abc.pdf`)).toBe(true);
    expect(isStoredCareerCvRef("/uploads/career-cvs/2026/10/15/cv.pdf")).toBe(true);
    expect(isStoredCareerCvRef("/uploads/career-cvs/../secret.pdf")).toBe(false);
    expect(isStoredCareerCvRef("https://example.com/cv.pdf")).toBe(false);
  });

  it("keeps resolved paths inside the CV directories", () => {
    const legacy = resolveCareerCvDiskPath("/uploads/career-cvs/2026/10/15/cv.pdf");
    const stored = resolveCareerCvDiskPath(`${CAREER_CV_PRIVATE_PREFIX}2026/10/15/cv.pdf`);
    expect(legacy?.replace(/\\/g, "/")).toMatch(/public\/uploads\/career-cvs\/2026\/10\/15\/cv\.pdf$/);
    expect(stored?.replace(/\\/g, "/")).toMatch(/private\/career-cvs\/2026\/10\/15\/cv\.pdf$/);
    expect(resolveCareerCvDiskPath("/uploads/career-cvs/../../.env")).toBeNull();
    expect(resolveCareerCvDiskPath(`${CAREER_CV_PRIVATE_PREFIX}../../.env`)).toBeNull();
  });
});
