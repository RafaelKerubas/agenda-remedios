import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  empty,
  uid,
  newMedication,
  HOUR,
  occurrences,
  addEntry,
  correctEntry,
  parseBackup,
  prnReady,
  usesIn24Hours,
  validateMed,
  reviseMedication,
  type Medication,
} from "../src/domain";
const start = "2026-12-02T21:00:00.000Z";
const med = (over: Partial<Medication> = {}): Medication => ({
  ...newMedication(),
  id: uid(),
  name: "Exemplo fictício",
  dose: "Uma unidade fictícia",
  start,
  total: 8,
  hours: 6,
  ...over,
});
beforeEach(() => vi.setSystemTime(new Date("2026-12-10T12:00:00Z")));
afterEach(() => vi.useRealTimers());
describe("programação e registros", () => {
  it("atravessa meia-noite e atraso não desloca o próximo horário", () => {
    const d = empty(),
      m = med(),
      t = Date.parse(start);
    d.medications = [m];
    const slots = occurrences(d, m, t);
    expect(slots[1].at).toBe(t + 6 * HOUR);
    const next = addEntry(
      d,
      m,
      "taken",
      new Date(t + HOUR).toISOString(),
      "",
      slots[0],
    );
    expect(occurrences(next, m, t)[1].at).toBe(t + 6 * HOUR);
  });
  it("impede dose duplicada na mesma ocorrência", () => {
    const d = empty(),
      m = med();
    d.medications = [m];
    const slot = occurrences(d, m, Date.parse(start))[0];
    const next = addEntry(d, m, "taken", start, "", slot);
    expect(() => addEntry(next, m, "taken", start, "", slot)).toThrow(
      /já tem registro/,
    );
  });
  it("uma ocorrência não tomada não prolonga a prescrição", () => {
    const d = empty(),
      m = med({ total: 2 });
    d.medications = [m];
    const slots = occurrences(d, m, Date.parse(start));
    expect(
      occurrences(
        addEntry(d, m, "missed", start, "", slots[0]),
        m,
        Date.parse(start),
      ),
    ).toHaveLength(2);
  });
  it("respeita data final, pausa e encerramento", () => {
    const d = empty(),
      m = med({ end: start });
    expect(occurrences(d, m, Date.parse(start))).toHaveLength(1);
    expect(
      occurrences(d, { ...m, status: "paused" }, Date.parse(start)),
    ).toEqual([]);
    expect(
      occurrences(d, { ...m, status: "archived" }, Date.parse(start)),
    ).toEqual([]);
  });
  it("horários fixos seguem dias do calendário", () => {
    const m = med({
      mode: "fixed",
      times: ["08:00", "20:00"],
      start: "2026-12-02T00:00",
      total: 3,
    });
    const slots = occurrences(empty(), m, Date.parse("2026-12-02T08:00"));
    expect(slots).toHaveLength(3);
    expect(new Date(slots[2].at).getHours()).toBe(8);
    expect(new Date(slots[2].at).getDate()).toBe(3);
  });
  it("limita tratamentos antigos sem iterar todos os dias passados", () => {
    const m = med({
      mode: "fixed",
      times: ["08:00", "20:00"],
      start: "2000-01-01T00:00",
      total: null,
    });
    expect(
      occurrences(empty(), m, Date.parse(start)).length,
    ).toBeLessThanOrEqual(20);
  });
  it("ausência de sintomas não altera última dose nem conta como uso", () => {
    const d = empty(),
      m = med({ mode: "prn", symptom: "tosse fictícia", lastUse: start });
    d.medications = [m];
    const next = addEntry(d, m, "no-symptom", start, "");
    expect(next.medications[0].excluded).toBe(true);
    expect(next.entries[0].type).toBe("no-symptom");
    expect(prnReady(next, m)).toBe(Date.parse(start) + 6 * HOUR);
  });
  it("uso eventual não gera dose obrigatória", () =>
    expect(
      occurrences(empty(), med({ mode: "prn" }), Date.parse(start)),
    ).toEqual([]));
  it("rejeita intervalo inválido e horários duplicados", () => {
    expect(validateMed(med({ hours: 0 }))).not.toBe("");
    expect(
      validateMed(med({ mode: "fixed", times: ["08:00", "08:00"] })),
    ).not.toBe("");
  });
  it("preserva backup e rejeita estrutura inválida", () => {
    const d = empty();
    d.medications = [med()];
    expect(parseBackup(JSON.stringify(d))).toEqual(d);
    expect(() => parseBackup('{"version":1}')).toThrow();
    const broken = structuredClone(d);
    broken.medications[0].hours = 0;
    expect(() => parseBackup(JSON.stringify(broken))).toThrow();
  });
  it("backup rejeita duplicação de eventos", () => {
    const d = empty(),
      m = med();
    d.medications = [m];
    const next = addEntry(d, m, "taken", start, "");
    next.entries.push(next.entries[0]);
    expect(() => parseBackup(JSON.stringify(next))).toThrow();
  });
  it("conta doses anteriores uma única vez", () =>
    expect(
      occurrences(empty(), med({ prior: 6, total: 8 }), Date.parse(start)),
    ).toHaveLength(2));
  it("usa janela móvel de 24 horas para medicamentos eventuais", () => {
    const d = empty(),
      m = med({ mode: "prn", lastUse: "2026-12-02T05:00:00Z" });
    d.medications = [m];
    const next = addEntry(d, m, "taken", "2026-12-02T11:00:00Z", "");
    expect(usesIn24Hours(next, m, Date.parse("2026-12-02T12:00:00Z"))).toBe(2);
    expect(usesIn24Hours(next, m, Date.parse("2026-12-03T05:00:00Z"))).toBe(1);
  });
  it("nova revisão desconta doses de revisões anteriores sem duplicar", () => {
    const d = empty(),
      m = med({ revision: 2, prior: 1, total: 4 });
    d.medications = [m];
    d.entries = [
      {
        id: uid(),
        medId: m.id,
        medName: m.name,
        type: "taken",
        at: start,
        occurrence: `${m.id}:1:${Date.parse(start)}`,
        note: "",
      },
    ];
    expect(occurrences(d, m, Date.parse(start))).toHaveLength(2);
  });
  it("correção mantém evento de auditoria e a ocorrência original", () => {
    const d = empty(),
      m = med();
    d.medications = [m];
    const s = occurrences(d, m, Date.parse(start))[0],
      first = addEntry(d, m, "taken", start, "", s);
    const next = correctEntry(
      first,
      first.entries[0],
      "missed",
      start,
      "Correção",
    );
    expect(next.entries[0].occurrence).toBe(s.key);
    expect(next.entries[0].type).toBe("missed");
    expect(next.entries[1].note).toContain('"type":"taken"');
  });
  it("mudança apenas de nome preserva os horários e registros", () => {
    const d = empty(),
      m = med();
    d.medications = [m];
    const next = reviseMedication(d, { ...m, name: "Novo nome" });
    expect(next.medications[0].revision).toBe(1);
    expect(next.medications[0].start).toBe(start);
  });
});
