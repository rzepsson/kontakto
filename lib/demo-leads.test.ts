import { describe, expect, it } from "vitest";
import { DEMO_USERS } from "./demo";
import { buildDemoActivity, buildDemoLeads, buildDemoNotifications } from "./demo-leads";

// Reset demo odpala się o każdej porze (przy wejściu do demo i w nocy), więc dane muszą być spójne niezależnie od tego,
// kiedy jest „teraz”: w środku dnia, w nocy, tuż przed północą i w dniu zmiany czasu.
const moments = {
  "w południe": new Date("2026-11-30T11:00:00Z"),
  "o 3 w nocy": new Date("2026-11-30T02:00:00Z"),
  "tuż przed północą": new Date("2026-11-30T22:50:00Z"),
  "w dniu zmiany czasu": new Date("2026-03-29T10:00:00Z"),
};

const userIds = Object.fromEntries(DEMO_USERS.map((demo, index) => [demo.email, `user-${index}`]));

describe.each(Object.entries(moments))("dane demo wgrane %s", (_, now) => {
  const leads = buildDemoLeads(userIds, now).map((lead, index) => ({ ...lead, id: `lead-${index}` }));
  const activity = buildDemoActivity(leads, userIds, now);

  it("historia każdego leada zaczyna się od utworzenia i idzie po kolei", () => {
    for (const lead of leads) {
      const own = activity.filter((entry) => entry.leadId === lead.id);
      expect(own[0]).toMatchObject({ type: "created", createdAt: lead.createdAt });
      for (let i = 1; i < own.length; i++) {
        expect(own[i].createdAt.getTime()).toBeGreaterThan(own[i - 1].createdAt.getTime());
      }
    }
  });

  it("nic nie dzieje się w przyszłości", () => {
    for (const entry of activity) expect(entry.createdAt.getTime()).toBeLessThanOrEqual(now.getTime());
  });

  it("termin kontaktu jest ustawiany przed swoją datą", () => {
    for (const entry of activity.filter((item) => item.type === "next_contact_set")) {
      const due = new Date((entry.data as { at: string }).at);
      expect(entry.createdAt.getTime()).toBeLessThan(due.getTime());
    }
  });

  it("leady nieprzypisane nie mają handlowca, a przypisane mają wpis o przypisaniu", () => {
    for (const lead of leads) {
      const assigned = activity.some((entry) => entry.leadId === lead.id && entry.type === "owner_changed");
      expect(assigned).toBe(lead.ownerId !== null);
    }
  });

  const notifications = buildDemoNotifications(leads, activity, userIds, now);

  it("powiadomienia zgadzają się z historią: ten sam czas, adresat to szef albo opiekun leada", () => {
    expect(notifications.length).toBeGreaterThan(0);
    for (const item of notifications) {
      const lead = leads.find((candidate) => candidate.id === item.leadId)!;
      const event = activity.find(
        (entry) => entry.leadId === item.leadId && entry.type === (item.type === "assigned" ? "owner_changed" : "created"),
      )!;
      expect(item.createdAt).toEqual(event.createdAt);
      expect(item.createdAt.getTime()).toBeLessThanOrEqual(now.getTime());
      expect(item.userId).toBe(item.type === "assigned" ? lead.ownerId : userIds[DEMO_USERS[0].email]);
      // Przeczytane w chwili zdarzenia albo wcale; nigdy „przeczytane, zanim przyszło”.
      if (item.readAt) expect(item.readAt.getTime()).toBeGreaterThanOrEqual(item.createdAt.getTime());
    }
  });

  it("lead z formularza wciąż w puli czeka na szefa jako nieprzeczytany", () => {
    const pooled = leads.filter((lead) => lead.source === "form" && lead.ownerId === null && lead.createdAt.getTime() > now.getTime() - 86_400_000);
    expect(pooled.length).toBeGreaterThan(0);
    for (const lead of pooled) {
      expect(notifications.find((item) => item.leadId === lead.id)).toMatchObject({ type: "new_form_lead", readAt: null });
    }
  });
});
