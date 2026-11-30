import { describe, expect, it } from "vitest";
import { checkFormStart, clientIp, FORM_GUARD, hashIp, signFormStart } from "./public-form";

const secret = "sekret-testowy-do-podpisow";
const openedAt = new Date("2026-12-01T09:00:00Z");
const after = (ms: number) => new Date(openedAt.getTime() + ms);

describe("checkFormStart", () => {
  const token = signFormStart(openedAt, secret);

  it("przepuszcza formularz wypełniony w normalnym tempie", () => {
    expect(checkFormStart(token, after(20_000), secret)).toBe("ok");
    expect(checkFormStart(token, after(FORM_GUARD.minFillMs), secret)).toBe("ok");
  });

  it("odrzuca wysłanie szybsze niż człowiek", () => {
    expect(checkFormStart(token, after(FORM_GUARD.minFillMs - 1), secret)).toBe("too_fast");
    // Podpis z przyszłości (np. spreparowany) też nie przechodzi.
    expect(checkFormStart(token, after(-60_000), secret)).toBe("too_fast");
  });

  it("odrzuca formularz otwarty dawniej niż dobę temu", () => {
    expect(checkFormStart(token, after(FORM_GUARD.maxAgeMs + 1), secret)).toBe("expired");
  });

  it("odrzuca podrobiony albo uszkodzony podpis", () => {
    const [issuedAt] = token.split(".");
    const earlier = signFormStart(after(-3_600_000), secret).split(".")[1];
    expect(checkFormStart(`${issuedAt}.${earlier}`, after(20_000), secret)).toBe("invalid");
    expect(checkFormStart(signFormStart(openedAt, "inny-sekret"), after(20_000), secret)).toBe("invalid");
    expect(checkFormStart("", after(20_000), secret)).toBe("invalid");
    expect(checkFormStart(`${issuedAt}.abc`, after(20_000), secret)).toBe("invalid");
  });
});

describe("clientIp", () => {
  it("bierze pierwszy adres z x-forwarded-for", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
  });

  it("bez x-forwarded-for sięga po x-real-ip, a bez obu zwraca wspólny worek", () => {
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIp(new Headers())).toBe("unknown");
  });

  it("przycina absurdalnie długi nagłówek", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "1".repeat(500) }))).toHaveLength(64);
  });
});

describe("hashIp", () => {
  it("daje stały skrót zależny od sekretu, bez samego adresu", () => {
    const hash = hashIp("203.0.113.7", secret);
    expect(hash).toBe(hashIp("203.0.113.7", secret));
    expect(hash).not.toBe(hashIp("203.0.113.8", secret));
    expect(hash).not.toBe(hashIp("203.0.113.7", "inny-sekret"));
    expect(hash).not.toContain("203.0.113.7");
  });
});
