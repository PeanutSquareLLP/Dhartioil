import { describe, expect, it } from "vitest";

import { normalizeRecipientEmail, resolveMailFrom } from "./mail-from";

describe("resolveMailFrom", () => {
  it("uses fromEmail as envelope when domains match SMTP username", () => {
    const result = resolveMailFrom({
      fromEmail: "noreply@peanutsquare.com",
      fromName: "PeanutSquare",
      username: "noreply@peanutsquare.com",
    } as never);

    expect(result.envelopeFrom).toBe("noreply@peanutsquare.com");
    expect(result.from).toBe('"PeanutSquare" <noreply@peanutsquare.com>');
  });

  it("uses SMTP username as envelope when from domain differs", () => {
    const result = resolveMailFrom({
      fromEmail: "noreply@peanutsquare.com",
      fromName: "PeanutSquare",
      username: "relay@gmail.com",
    } as never);

    expect(result.envelopeFrom).toBe("relay@gmail.com");
    expect(result.from).toBe('"PeanutSquare" <noreply@peanutsquare.com>');
  });
});

describe("normalizeRecipientEmail", () => {
  it("trims and lowercases", () => {
    expect(normalizeRecipientEmail("  User@Gmail.COM ")).toBe("user@gmail.com");
  });
});
