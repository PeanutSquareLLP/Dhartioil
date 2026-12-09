import { describe, expect, it } from "vitest";
import { decryptSetting, encryptSetting } from "./smm-crypto";

describe("smm-crypto", () => {
  it("round-trips encrypted settings in test env", () => {
    const enc = encryptSetting("secret-api-value");
    expect(enc).toBeTruthy();
    expect(decryptSetting(enc!)).toBe("secret-api-value");
  });
});
