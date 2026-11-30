import { describe, expect, it } from "vitest";
import { isCronRequestAuthorized } from "./cron";

const secret = "s3kret-do-testow-1234";

describe("isCronRequestAuthorized", () => {
  it("przepuszcza tylko dokładnie „Bearer <sekret>”", () => {
    expect(isCronRequestAuthorized(`Bearer ${secret}`, secret)).toBe(true);
    expect(isCronRequestAuthorized(secret, secret)).toBe(false);
    expect(isCronRequestAuthorized(`Bearer ${secret}x`, secret)).toBe(false);
    expect(isCronRequestAuthorized(null, secret)).toBe(false);
  });

  it("bez sekretu albo z za krótkim sekretem nie wpuszcza nikogo", () => {
    expect(isCronRequestAuthorized("Bearer ", undefined)).toBe(false);
    expect(isCronRequestAuthorized("Bearer ", "")).toBe(false);
    expect(isCronRequestAuthorized("Bearer krotki", "krotki")).toBe(false);
  });
});
