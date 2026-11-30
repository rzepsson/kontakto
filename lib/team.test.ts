import { describe, expect, it } from "vitest";
import { describeInviteExpiry, formatLastActive, inviteExpiresAt, memberChangeBlocked, type MemberGuardInput } from "./team";

const now = new Date("2026-11-30T12:00:00.000Z"); // 13:00 w Warszawie

describe("describeInviteExpiry", () => {
  it("świeże zaproszenie jest ważne 72 h", () => {
    expect(describeInviteExpiry(inviteExpiresAt(now), now)).toEqual({ expired: false, label: "link ważny jeszcze 72 h" });
  });

  it("godziny zaokrąglone, ostatnia godzina w minutach", () => {
    const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
    expect(describeInviteExpiry(at(72 * 60 - 1), now).label).toBe("link ważny jeszcze 72 h");
    expect(describeInviteExpiry(at(47 * 60 + 20), now).label).toBe("link ważny jeszcze 47 h");
    expect(describeInviteExpiry(at(60), now).label).toBe("link ważny jeszcze 1 h");
    expect(describeInviteExpiry(at(59), now).label).toBe("link ważny jeszcze 59 min");
    expect(describeInviteExpiry(new Date(now.getTime() + 10_000), now).label).toBe("link ważny jeszcze 1 min");
  });

  it("po terminie link wygasł", () => {
    expect(describeInviteExpiry(now, now)).toEqual({ expired: true, label: "link wygasł" });
    expect(describeInviteExpiry(new Date(now.getTime() - 1), now).expired).toBe(true);
  });
});

describe("formatLastActive", () => {
  it("dla siebie zawsze „teraz”", () => {
    expect(formatLastActive(null, now, { isSelf: true })).toBe("teraz");
  });

  it("dziś i wczoraj z godziną, starsze samą datą", () => {
    expect(formatLastActive(new Date("2026-11-30T08:12:00.000Z"), now)).toBe("dziś, 9:12");
    expect(formatLastActive(new Date("2026-11-29T16:30:00.000Z"), now)).toBe("wczoraj, 17:30");
    expect(formatLastActive(new Date("2026-10-12T10:00:00.000Z"), now)).toBe("12.10.2026");
  });

  it("bez żadnej aktywności kreska", () => {
    expect(formatLastActive(null, now)).toBe("—");
  });
});

describe("memberChangeBlocked", () => {
  const rep: MemberGuardInput = { role: "rep", active: true, isSelf: false, activeManagers: 1, demoProtected: false };
  const manager: MemberGuardInput = { ...rep, role: "manager", activeManagers: 2 };

  it("handlowca można dezaktywować i awansować", () => {
    expect(memberChangeBlocked("deactivate", rep)).toBeNull();
    expect(memberChangeBlocked("change_role", rep)).toBeNull();
  });

  it("własnego konta nie można zmienić", () => {
    expect(memberChangeBlocked("deactivate", { ...manager, isSelf: true })).toBe("Nie możesz dezaktywować własnego konta.");
    expect(memberChangeBlocked("change_role", { ...manager, isSelf: true })).toBe("Nie możesz zmienić własnej roli.");
  });

  it("zespół nie może zostać bez aktywnego szefa", () => {
    expect(memberChangeBlocked("deactivate", manager)).toBeNull();
    expect(memberChangeBlocked("change_role", { ...manager, activeManagers: 1 })).toBe("To jedyny aktywny szef zespołu.");
    expect(memberChangeBlocked("deactivate", { ...manager, activeManagers: 1 })).toBe("To jedyny aktywny szef zespołu.");
    // Nieaktywny szef nie jest „ostatnim aktywnym”, więc można mu zmienić rolę.
    expect(memberChangeBlocked("change_role", { ...manager, active: false, activeManagers: 1 })).toBeNull();
  });

  it("konta logowania demo zostają bez zmian", () => {
    expect(memberChangeBlocked("deactivate", { ...rep, demoProtected: true })).toMatch(/wersja demo/);
    expect(memberChangeBlocked("change_role", { ...rep, demoProtected: true })).toMatch(/wersja demo/);
  });

  it("link do zmiany hasła: także dla siebie, ale nie dla kont demo i nieaktywnych", () => {
    expect(memberChangeBlocked("password_link", rep)).toBeNull();
    expect(memberChangeBlocked("password_link", { ...manager, isSelf: true, activeManagers: 1 })).toBeNull();
    expect(memberChangeBlocked("password_link", { ...rep, demoProtected: true })).toMatch(/wersja demo/);
    expect(memberChangeBlocked("password_link", { ...rep, active: false })).toMatch(/Najpierw aktywuj/);
  });

  it("nieaktywnego nie dezaktywujemy drugi raz", () => {
    expect(memberChangeBlocked("deactivate", { ...rep, active: false })).toBe("To konto jest już nieaktywne.");
  });
});
