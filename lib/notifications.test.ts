import { describe, expect, it } from "vitest";
import { describeNotification, formatNotificationTime, groupByDay } from "./notifications";

// Wtorek 1 grudnia 2026, 12:00 czasu polskiego.
const now = new Date("2026-12-01T11:00:00Z");
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

describe("describeNotification", () => {
  it("nowy lead z formularza prowadzi do karty i mówi, że czeka na przypisanie", () => {
    expect(
      describeNotification(
        { type: "new_form_lead", leadId: "lead-1", data: { leadName: "Łukasz Fikcyjny", interest: "Pompa ciepła", city: "Oława" } },
        now,
      ),
    ).toEqual({
      title: "Nowy lead z formularza: Łukasz Fikcyjny",
      detail: "Pompa ciepła · Oława · czeka na przypisanie",
      tone: "brand",
      href: "/leady/lead-1",
    });
  });

  it("po przeczytaniu (albo przypisaniu leada) nie twierdzi już, że lead czeka", () => {
    const { detail } = describeNotification(
      { type: "new_form_lead", leadId: "lead-1", readAt: now, data: { leadName: "Jan", interest: "Fotowoltaika", city: "Oława" } },
      now,
    );
    expect(detail).toBe("Fotowoltaika · Oława");
  });

  it("pomija puste pola w opisie", () => {
    const { detail } = describeNotification(
      { type: "new_form_lead", leadId: "lead-1", data: { leadName: "Jan", interest: null, city: null } },
      now,
    );
    expect(detail).toBe("czeka na przypisanie");
  });

  it("przypisanie jednego leada podaje autora bez czasownika z rodzajem", () => {
    const view = describeNotification(
      { type: "assigned", leadId: "lead-2", data: { leadName: "Henryk Wzorowy", interest: "Fotowoltaika", actorName: "Ewa Demo" } },
      now,
    );
    expect(view).toMatchObject({ title: "Nowy lead dla Ciebie: Henryk Wzorowy", detail: "Od: Ewa Demo · Fotowoltaika", href: "/leady/lead-2" });
  });

  it("zbiorcze przypisanie mówi, skąd są leady, i prowadzi do listy", () => {
    expect(
      describeNotification({ type: "assigned", leadId: null, data: { count: 12, actorName: "Ewa Demo", fileName: "leady.xlsx" } }, now),
    ).toMatchObject({ title: "Nowe leady dla Ciebie: 12", detail: "z importu pliku leady.xlsx · od: Ewa Demo", href: "/leady" });
    expect(
      describeNotification({ type: "assigned", leadId: null, data: { count: 3, actorName: "Ewa Demo", previousOwner: "Marek Były" } }, now)
        .detail,
    ).toBe("przejęte po koncie Marek Były · od: Ewa Demo");
  });

  it("termin kontaktu podaje godzinę w polskim czasie", () => {
    const view = describeNotification(
      {
        type: "contact_due",
        leadId: "lead-3",
        data: { leadName: "Maria Demo", at: "2026-12-01T13:00:00.000Z", interest: "Magazyn energii", city: "Świdnica" },
      },
      now,
    );
    expect(view).toMatchObject({
      title: "Czas zadzwonić: Maria Demo",
      detail: "Kontakt zaplanowany na 14:00 · Magazyn energii · Świdnica",
      tone: "accent",
    });
  });

  it("zaległy kontakt mówi, kiedy minął termin", () => {
    const data = { leadName: "Anna Przykładowa", at: "2026-11-30T09:30:00.000Z", interest: "Pompa ciepła", city: "Oleśnica" };
    expect(describeNotification({ type: "contact_overdue", leadId: "lead-4", data }, now)).toMatchObject({
      title: "Zaległy kontakt: Anna Przykładowa",
      detail: "Termin minął wczoraj o 10:30 · Pompa ciepła",
      tone: "danger",
    });
    const older = { ...data, at: "2026-11-27T08:00:00.000Z" };
    expect(describeNotification({ type: "contact_overdue", leadId: "lead-4", data: older }, now).detail).toBe(
      "Termin minął 27.11 o 9:00 · Pompa ciepła",
    );
  });

  it("podsumowanie dnia szefa liczy leady do przypisania, a handlowca swoje nowe", () => {
    expect(
      describeNotification({ type: "daily_digest", leadId: null, data: { scope: "team", today: 4, overdue: 2, fresh: 3 } }, now),
    ).toMatchObject({ title: "Podsumowanie dnia", detail: "Dziś do kontaktu: 4 · zaległe: 2 · do przypisania: 3", href: "/leady?widok=dzis" });
    expect(
      describeNotification({ type: "daily_digest", leadId: null, data: { scope: "own", today: 2, overdue: 1, fresh: 1 } }, now).detail,
    ).toBe("Dziś do kontaktu: 2 · zaległe: 1 · nowe: 1");
  });
});

describe("formatNotificationTime", () => {
  it("świeże powiadomienia w minutach", () => {
    expect(formatNotificationTime(minutesAgo(0), now)).toBe("teraz");
    expect(formatNotificationTime(minutesAgo(10), now)).toBe("10 min temu");
    expect(formatNotificationTime(minutesAgo(59), now)).toBe("59 min temu");
  });

  it("dzisiejsze starsze niż godzina tylko z godziną, wczorajsze ze słowem „wczoraj”", () => {
    expect(formatNotificationTime(new Date("2026-12-01T07:00:00Z"), now)).toBe("8:00");
    expect(formatNotificationTime(new Date("2026-11-30T15:20:00Z"), now)).toBe("wczoraj, 16:20");
  });

  it("z ostatniego tygodnia z dniem tygodnia, starsze z samą datą", () => {
    expect(formatNotificationTime(new Date("2026-11-27T10:00:00Z"), now)).toBe("pt., 27 lis");
    expect(formatNotificationTime(new Date("2026-11-10T10:00:00Z"), now)).toBe("10.11");
  });

  it("chwila z przyszłości (np. przesunięty zegar) to po prostu „teraz”", () => {
    expect(formatNotificationTime(minutesAgo(-5), now)).toBe("teraz");
  });
});

describe("groupByDay", () => {
  it("dzieli na dziś i wcześniej, bez pustych grup", () => {
    const items = [{ createdAt: minutesAgo(5) }, { createdAt: new Date("2026-11-30T20:00:00Z") }, { createdAt: minutesAgo(90) }];
    expect(groupByDay(items, now)).toEqual([
      { label: "Dziś", items: [items[0], items[2]] },
      { label: "Wcześniej", items: [items[1]] },
    ]);
    expect(groupByDay([items[1]], now).map((group) => group.label)).toEqual(["Wcześniej"]);
  });

  it("północ liczy się po polskim czasie, nie po UTC", () => {
    // 23:30 UTC 30 listopada to już 0:30 1 grudnia w Polsce, czyli „dziś”.
    expect(groupByDay([{ createdAt: new Date("2026-11-30T23:30:00Z") }], now)[0].label).toBe("Dziś");
  });
});
