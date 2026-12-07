import { describe, expect, it } from "vitest";
import { buildIcs, googleCalendarUrl } from "../calendar";

const ev = { title: "Volume brasileiro", start: "2026-12-10T12:00:00.000Z", end: "2026-12-10T14:30:00.000Z", location: "Novo Mundo, Curitiba", details: "Chegue 5 min antes; traga os olhos sem maquiagem" };

describe("calendário", () => {
  it("gera link do Google Agenda em UTC", () => {
    const url = googleCalendarUrl(ev);
    expect(url).toContain("dates=20261210T120000Z%2F20261210T143000Z");
    expect(url).toContain("Volume+brasileiro");
  });
  it("gera .ics válido", () => {
    const ics = buildIcs({ ...ev, uid: "abc" });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART:20261210T120000Z");
    expect(ics).toMatch(/\r\n/);
    expect(ics).toContain("antes\\; traga");
  });
});
