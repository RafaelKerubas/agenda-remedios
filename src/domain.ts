export type Mode = "interval" | "fixed" | "prn";
export type Medication = {
  id: string;
  name: string;
  strength: string;
  dose: string;
  route: string;
  mode: Mode;
  hours: number;
  times: string[];
  start: string;
  end: string;
  total: number | null;
  prior: number;
  symptom: string;
  dailyMax: number | null;
  lastUse: string;
  photo: string;
  notes: string;
  status: "active" | "paused" | "archived";
  revision: number;
  excluded: boolean;
};
export type EventType = "taken" | "missed" | "no-symptom" | "change";
export type Entry = {
  id: string;
  medId: string;
  medName: string;
  type: EventType;
  at: string;
  note: string;
  occurrence?: string;
  planned?: string;
  correctedAt?: string;
};
export type Agenda = {
  version: 1;
  medications: Medication[];
  entries: Entry[];
  timezone: string;
  settings: { sound: boolean; notifications: boolean; lead: number };
};
export type Slot = { key: string; med: Medication; at: number; entry?: Entry };
export const HOUR = 3_600_000;
export const uid = () => crypto.randomUUID();
export const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export const empty = (): Agenda => ({
  version: 1,
  medications: [],
  entries: [],
  timezone: timezone(),
  settings: { sound: false, notifications: false, lead: 0 },
});
export function inputDate(value: string | number = Date.now()) {
  const d = new Date(value);
  return new Date(+d - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export const fmt = (v: string | number) =>
  new Date(v).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
export const time = (v: number) =>
  new Date(v).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
export function countdown(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
export function newMedication(): Medication {
  return {
    id: uid(),
    name: "",
    strength: "",
    dose: "",
    route: "Oral",
    mode: "interval",
    hours: 8,
    times: ["08:00"],
    start: new Date().toISOString(),
    end: "",
    total: null,
    prior: 0,
    symptom: "",
    dailyMax: null,
    lastUse: "",
    photo: "",
    notes: "",
    status: "active",
    revision: 1,
    excluded: false,
  };
}
export function validateMed(m: Medication) {
  if (!m.name.trim() || !m.dose.trim())
    return "Preencha nome e quantidade por uso.";
  if (m.name.length > 120 || m.dose.length > 120 || m.notes.length > 2000)
    return "Um dos textos excede o tamanho permitido.";
  if (
    !Number.isFinite(Date.parse(m.start)) ||
    new Date(m.start).getFullYear() < 1900 ||
    new Date(m.start).getFullYear() > 2200
  )
    return "Informe uma data de início válida entre 1900 e 2200.";
  if (
    m.end &&
    (!Number.isFinite(Date.parse(m.end)) ||
      Date.parse(m.end) < Date.parse(m.start))
  )
    return "O encerramento deve ser posterior ao início.";
  if (!["interval", "fixed", "prn"].includes(m.mode))
    return "Tipo de uso inválido.";
  if (
    m.mode !== "fixed" &&
    (!Number.isFinite(m.hours) || m.hours < 1 || m.hours > 720)
  )
    return "Informe um intervalo entre 1 e 720 horas.";
  if (
    m.mode === "fixed" &&
    (!m.times.length ||
      m.times.length > 12 ||
      new Set(m.times).size !== m.times.length ||
      m.times.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t)))
  )
    return "Informe até 12 horários diferentes: 08:00, 20:00.";
  if (m.mode === "prn" && !m.symptom.trim())
    return "Informe a condição para o uso eventual.";
  if (
    m.total !== null &&
    (!Number.isInteger(m.total) || m.total < 1 || m.total > 1000)
  )
    return "O total deve estar entre 1 e 1.000 doses.";
  if (
    !Number.isInteger(m.prior) ||
    m.prior < 0 ||
    m.prior > 1000 ||
    (m.total !== null && m.prior > m.total)
  )
    return "Confira a quantidade anterior de doses.";
  if (
    m.dailyMax !== null &&
    (!Number.isInteger(m.dailyMax) || m.dailyMax < 1 || m.dailyMax > 100)
  )
    return "Confira o limite de utilizações em 24 horas.";
  if (
    m.lastUse &&
    (!Number.isFinite(Date.parse(m.lastUse)) ||
      Date.parse(m.lastUse) > Date.now())
  )
    return "O último uso não pode estar no futuro.";
  if (
    m.photo &&
    (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(m.photo) ||
      m.photo.length > 2_800_000)
  )
    return "Use uma foto PNG, JPEG ou WebP de até 2 MB.";
  return "";
}
export const countDoses = (d: Agenda, m: Medication) =>
  m.prior +
  d.entries.filter((e) => e.medId === m.id && e.type === "taken").length;
export function lastTaken(d: Agenda, m: Medication, excludeId?: string) {
  const values = d.entries
    .filter((e) => e.medId === m.id && e.type === "taken" && e.id !== excludeId)
    .map((e) => Date.parse(e.at));
  if (m.lastUse) values.push(Date.parse(m.lastUse));
  return values.length ? Math.max(...values) : null;
}
export function prnReady(d: Agenda, m: Medication) {
  const last = lastTaken(d, m);
  return Math.max(
    Date.parse(m.start),
    last === null ? Date.parse(m.start) : last + m.hours * HOUR,
  );
}
export function usesIn24Hours(
  d: Agenda,
  m: Medication,
  at: number,
  excludeId?: string,
) {
  return (
    d.entries.filter(
      (e) =>
        e.medId === m.id &&
        e.id !== excludeId &&
        e.type === "taken" &&
        Date.parse(e.at) > at - 24 * HOUR &&
        Date.parse(e.at) <= at,
    ).length +
    (m.lastUse &&
    Date.parse(m.lastUse) > at - 24 * HOUR &&
    Date.parse(m.lastUse) <= at
      ? 1
      : 0)
  );
}
export const prnEnded = (d: Agenda, m: Medication, now: number) =>
  !!(m.end && now > Date.parse(m.end)) ||
  (m.total !== null && countDoses(d, m) >= m.total);

/** Intervalos seguem tempo decorrido. Horários fixos seguem o calendário local.
 * Janela limitada: sete dias passados e dois futuros. Não gera compensação de dose. */
export function occurrences(d: Agenda, m: Medication, now: number): Slot[] {
  if (m.mode === "prn" || m.status !== "active") return [];
  const start = Date.parse(m.start),
    end = m.end ? Date.parse(m.end) : Infinity;
  const from = now - 7 * 24 * HOUR,
    to = now + 2 * 24 * HOUR;
  const before =
    m.prior +
    d.entries.filter(
      (e) =>
        e.medId === m.id &&
        e.type === "taken" &&
        !e.occurrence?.startsWith(`${m.id}:${m.revision}:`),
    ).length;
  const limit = m.total === null ? Infinity : Math.max(0, m.total - before);
  const points: { at: number; index: number }[] = [];
  if (m.mode === "interval") {
    const step = m.hours * HOUR;
    let i = Math.max(0, Math.ceil((from - start) / step));
    for (
      let at = start + i * step;
      at <= Math.min(end, to) && i < limit && points.length < 1000;
      at += step, i++
    )
      points.push({ at, index: i });
  } else {
    const anchor = new Date(start);
    anchor.setHours(0, 0, 0, 0);
    const day = new Date(Math.max(start, from));
    day.setHours(0, 0, 0, 0);
    const calendar = (v: Date) =>
      Date.UTC(v.getFullYear(), v.getMonth(), v.getDate());
    const daysBefore = Math.round(
      (calendar(day) - calendar(anchor)) / (24 * HOUR),
    );
    const slotDate = (day: Date, t: string) => {
      const v = new Date(day);
      const [h, min] = t.split(":").map(Number);
      v.setHours(h, min, 0, 0);
      return +v;
    };
    const excludedFirst = m.times.filter(
      (t) => slotDate(anchor, t) < start,
    ).length;
    let i = daysBefore > 0 ? daysBefore * m.times.length - excludedFirst : 0;
    for (
      let days = 0;
      +day <= Math.min(end, to) && days < 12 && i < limit;
      days++, day.setDate(day.getDate() + 1)
    ) {
      for (const t of [...m.times].sort()) {
        const at = slotDate(day, t);
        if (at < start || at > end) continue;
        if (i >= limit) break;
        if (at >= from && at <= to) points.push({ at, index: i });
        i++;
      }
    }
  }
  return points.map((p) => {
    const key = `${m.id}:${m.revision}:${p.at}`;
    return {
      key,
      med: m,
      at: p.at,
      entry: d.entries.find((e) => e.occurrence === key),
    };
  });
}
export const allOccurrences = (d: Agenda, now: number) =>
  d.medications
    .flatMap((m) => occurrences(d, m, now))
    .sort((a, b) => a.at - b.at || a.med.name.localeCompare(b.med.name));
export function addEntry(
  d: Agenda,
  m: Medication,
  type: EventType,
  at: string,
  note: string,
  slot?: Slot,
): Agenda {
  if (!Number.isFinite(Date.parse(at)) || Date.parse(at) > Date.now() + 1000)
    throw Error("Informe um horário válido, sem estar no futuro.");
  if (slot && d.entries.some((e) => e.occurrence === slot.key))
    throw Error("Este horário já tem registro. Corrija pelo histórico.");
  const entry: Entry = {
    id: uid(),
    medId: m.id,
    medName: m.name,
    type,
    at,
    note,
    ...(slot
      ? { occurrence: slot.key, planned: new Date(slot.at).toISOString() }
      : {}),
  };
  return {
    ...d,
    entries: [...d.entries, entry],
    medications: d.medications.map((x) =>
      x.id === m.id
        ? {
            ...x,
            excluded:
              type === "no-symptom"
                ? true
                : type === "taken"
                  ? false
                  : x.excluded,
          }
        : x,
    ),
  };
}
export function correctEntry(
  d: Agenda,
  target: Entry,
  type: EventType,
  at: string,
  note: string,
): Agenda {
  if (!Number.isFinite(Date.parse(at)) || Date.parse(at) > Date.now() + 1000)
    throw Error("Informe um horário válido, sem estar no futuro.");
  const stamp = new Date().toISOString();
  return {
    ...d,
    medications: d.medications.map((m) =>
      m.id === target.medId
        ? {
            ...m,
            excluded:
              type === "no-symptom"
                ? true
                : type === "taken"
                  ? false
                  : m.excluded,
          }
        : m,
    ),
    entries: [
      ...d.entries.map((e) =>
        e.id === target.id ? { ...e, type, at, note, correctedAt: stamp } : e,
      ),
      {
        id: uid(),
        medId: target.medId,
        medName: target.medName,
        type: "change",
        at: stamp,
        note:
          "Correção do registro " +
          target.id +
          ". Antes: " +
          JSON.stringify(target),
      },
    ],
  };
}
export function reviseMedication(d: Agenda, m: Medication): Agenda {
  const old = d.medications.find((x) => x.id === m.id);
  let next = { ...m, name: m.name.trim(), dose: m.dose.trim() };
  const changed =
    old &&
    ["mode", "hours", "times", "start", "end", "total", "prior"].some(
      (k) =>
        JSON.stringify(old[k as keyof Medication]) !==
        JSON.stringify(m[k as keyof Medication]),
    );
  if (changed)
    next = {
      ...next,
      revision: old.revision + 1,
      start: new Date(
        Math.max(Date.parse(next.start), Date.now()),
      ).toISOString(),
    };
  const error = validateMed(next);
  if (error) throw Error(error);
  return {
    ...d,
    medications: old
      ? d.medications.map((x) => (x.id === next.id ? next : x))
      : [...d.medications, next],
    entries: [
      ...d.entries,
      {
        id: uid(),
        medId: m.id,
        medName: m.name,
        type: "change",
        at: new Date().toISOString(),
        note: old
          ? "Tratamento alterado. Programação anterior: " +
            JSON.stringify({ ...old, photo: old.photo ? "[foto]" : "" })
          : "Tratamento cadastrado.",
      },
    ],
  };
}
export function parseBackup(text: string): Agenda {
  const d = JSON.parse(text);
  if (
    d.version !== 1 ||
    !Array.isArray(d.medications) ||
    !Array.isArray(d.entries) ||
    d.medications.length > 200 ||
    d.entries.length > 50000 ||
    typeof d.timezone !== "string" ||
    !d.settings ||
    typeof d.settings.sound !== "boolean" ||
    typeof d.settings.notifications !== "boolean" ||
    !Number.isInteger(d.settings.lead) ||
    d.settings.lead < 0 ||
    d.settings.lead > 60
  )
    throw Error("Backup inválido.");
  const ids = new Set(),
    events = new Set(),
    slots = new Set();
  for (const m of d.medications) {
    if (
      typeof m.id !== "string" ||
      ids.has(m.id) ||
      [
        "name",
        "dose",
        "strength",
        "route",
        "start",
        "end",
        "symptom",
        "lastUse",
        "photo",
        "notes",
      ].some((k) => typeof m[k] !== "string") ||
      !Array.isArray(m.times) ||
      !m.times.every((v: unknown) => typeof v === "string") ||
      !["active", "paused", "archived"].includes(m.status) ||
      !Number.isInteger(m.revision) ||
      m.revision < 1 ||
      typeof m.excluded !== "boolean" ||
      validateMed(m)
    )
      throw Error("Medicamento inválido no backup.");
    ids.add(m.id);
  }
  for (const e of d.entries) {
    if (
      typeof e.id !== "string" ||
      events.has(e.id) ||
      !ids.has(e.medId) ||
      typeof e.medName !== "string" ||
      typeof e.note !== "string" ||
      !["taken", "missed", "no-symptom", "change"].includes(e.type) ||
      !Number.isFinite(Date.parse(e.at)) ||
      (e.occurrence !== undefined &&
        (typeof e.occurrence !== "string" || slots.has(e.occurrence))) ||
      (e.planned !== undefined && !Number.isFinite(Date.parse(e.planned))) ||
      (e.correctedAt !== undefined &&
        !Number.isFinite(Date.parse(e.correctedAt)))
    )
      throw Error("Registro inválido no backup.");
    events.add(e.id);
    if (e.occurrence) slots.add(e.occurrence);
  }
  return d as Agenda;
}
export function demonstration(): Agenda {
  const d = empty(),
    start = new Date();
  start.setHours(8, 0, 0, 0);
  const base = {
    ...newMedication(),
    strength: "Exemplo fictício",
    dose: "Quantidade de demonstração",
    start: start.toISOString(),
    notes: "Demonstração sem indicação de tratamento.",
  };
  d.medications = [
    { ...base, id: uid(), name: "Medicamento de exemplo A" },
    {
      ...base,
      id: uid(),
      name: "Medicamento de exemplo B",
      mode: "fixed",
      times: ["09:00", "21:00"],
    },
    {
      ...base,
      id: uid(),
      name: "Uso eventual de exemplo",
      mode: "prn",
      hours: 6,
      symptom: "Sintoma de exemplo",
    },
  ];
  return d;
}
