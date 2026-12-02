import { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  empty,
  demonstration,
  uid,
  timezone,
  fmt,
  time,
  inputDate,
  countdown,
  allOccurrences,
  countDoses,
  lastTaken,
  prnReady,
  prnEnded,
  usesIn24Hours,
  addEntry,
  correctEntry,
  reviseMedication,
  parseBackup,
  type Agenda,
  type Medication,
  type Entry,
  type Slot,
  type EventType,
} from "./domain";
import { load, save } from "./storage";
import MedicationForm from "./MedicationForm";
import Dialog from "./Dialog";
import "./style.css";
const eventName: Record<EventType, string> = {
  taken: "Dose tomada",
  missed: "Não tomada",
  "no-symptom": "Ausência de sintoma",
  change: "Alteração",
};
type Recording = {
  med: Medication;
  type: EventType;
  slot?: Slot;
  entry?: Entry;
};
function App() {
  const [data, setData] = useState<Agenda>(empty),
    [loaded, setLoaded] = useState(false),
    [failed, setFailed] = useState(false),
    [busy, setBusy] = useState(false),
    [owner, setOwner] = useState(true),
    [now, setNow] = useState(Date.now());
  const [view, setView] = useState("agenda"),
    [message, setMessage] = useState(""),
    [editing, setEditing] = useState<Medication | null | undefined>(),
    [isDemo, setDemo] = useState(false);
  const [recording, setRecording] = useState<Recording>(),
    [recordAt, setRecordAt] = useState(inputDate()),
    [note, setNote] = useState(""),
    [recordError, setRecordError] = useState(""),
    [ack, setAck] = useState(false);
  const [filter, setFilter] = useState(""),
    [day, setDay] = useState(""),
    [snoozes, setSnoozes] = useState<Record<string, number>>({});
  const demoRef = useRef(false),
    writing = useRef(false),
    audio = useRef<AudioContext | null>(null),
    notified = useRef(new Set<string>()),
    importRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let alive = true;
    load()
      .then((d) => {
        if (alive) {
          setData(d);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (alive) {
          setFailed(true);
          setLoaded(true);
          setMessage(
            "Não foi possível abrir os registros. Nada será substituído. Tente recarregar ou usar outro navegador.",
          );
        }
      });
    const tick = () => setNow(Date.now()),
      timer = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  useEffect(() => {
    if (!navigator.locks) return;
    let release: () => void = () => {};
    const waiting = new Promise<void>((r) => {
      release = r;
    });
    void navigator.locks.request(
      "agenda-remedios-writer",
      { ifAvailable: true },
      async (lock) => {
        if (!lock) {
          setOwner(false);
          return;
        }
        await waiting;
      },
    );
    return () => release();
  }, []);
  async function commit(next: Agenda) {
    if (writing.current) throw Error("Aguarde o salvamento atual.");
    if (!owner) throw Error("Use a outra aba para alterar a agenda.");
    writing.current = true;
    setBusy(true);
    try {
      if (!demoRef.current) await save(next);
      setData(next);
    } catch (e) {
      setMessage(
        e instanceof Error
          ? e.message
          : "Não foi possível salvar. Os dados anteriores foram preservados.",
      );
      throw e;
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  async function action(next: Agenda, success = "") {
    try {
      await commit(next);
      if (success) setMessage(success);
    } catch {
      /* commit displays the failure without discarding earlier data */
    }
  }
  function beep() {
    try {
      if (!audio.current) return;
      void audio.current.resume();
      const o = audio.current.createOscillator(),
        gain = audio.current.createGain();
      o.connect(gain);
      gain.connect(audio.current.destination);
      gain.gain.value = 0.08;
      o.frequency.value = 680;
      o.start();
      o.stop(audio.current.currentTime + 0.6);
    } catch {
      /* visual alert stays available */
    }
  }
  function notify(text: string) {
    if (data.settings.sound) beep();
    if (
      data.settings.notifications &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      try {
        new Notification("Agenda Remédios", {
          body: text,
          tag: "agenda-remedios",
        });
      } catch {
        /* unsupported platform */
      }
    }
  }
  const zoneChanged = data.timezone !== timezone();
  const slots = allOccurrences(data, now),
    pending = slots.filter((s) => !s.entry && s.at <= now),
    future = slots.filter((s) => !s.entry && s.at > now),
    next = future[0],
    nextGroup = next ? future.filter((s) => s.at === next.at) : [];
  useEffect(() => {
    if (!loaded || !owner || failed || zoneChanged) return;
    const reminders = Object.entries(snoozes).filter(
      ([key, at]) =>
        at <= now && !data.entries.some((e) => e.occurrence === key),
    );
    if (reminders.length) {
      notify("Lembrete adiado: confira os horários pendentes no painel.");
      setMessage(
        "Lembrete adiado: confira os registros pendentes. Nenhum horário de dose foi alterado.",
      );
      setSnoozes((p) =>
        Object.fromEntries(
          Object.entries(p).filter(
            ([k]) => !reminders.some(([key]) => key === k),
          ),
        ),
      );
    }
    const due = allOccurrences(data, now).filter(
      (s) =>
        !s.entry &&
        s.at <= now + data.settings.lead * 60000 &&
        s.at >= now - 60000 &&
        !notified.current.has(s.key),
    );
    if (due.length) {
      due.forEach((s) => notified.current.add(s.key));
      notify(due.map((s) => s.med.name).join(", ") + ". Confira o painel.");
    }
  }, [now, data, loaded, owner, failed, snoozes, zoneChanged]);
  function openRecord(
    med: Medication,
    type: EventType,
    slot?: Slot,
    entry?: Entry,
  ) {
    setRecording({ med, type, slot, entry });
    setRecordAt(inputDate(entry?.at || Date.now()));
    setNote(entry?.note || "");
    setRecordError("");
    setAck(false);
  }
  async function submitRecord() {
    if (!recording) return;
    const r = recording,
      at = Date.parse(recordAt);
    if (!Number.isFinite(at) || at > Date.now() + 1000) {
      setRecordError("Informe o horário real, sem data futura.");
      return;
    }
    if (r.type === "taken" && r.med.mode === "prn" && !ack) {
      const last = lastTaken(data, r.med, r.entry?.id);
      if (last !== null && at < last + r.med.hours * 3600000) {
        setRecordError(
          "O horário está dentro do intervalo cadastrado. Se o uso já aconteceu, confirme abaixo para registrar fielmente. Não é orientação para nova dose.",
        );
        return;
      }
      if (
        r.med.dailyMax &&
        usesIn24Hours(data, r.med, at, r.entry?.id) >= r.med.dailyMax
      ) {
        setRecordError(
          "Este uso ultrapassa o limite cadastrado em 24 horas. Confirme somente para registrar algo que já aconteceu.",
        );
        return;
      }
    }
    try {
      const stamp = new Date(at).toISOString();
      const updated = r.entry
        ? correctEntry(data, r.entry, r.type, stamp, note)
        : addEntry(data, r.med, r.type, stamp, note, r.slot);
      await commit(updated);
      setRecording(undefined);
      setMessage("Registro salvo.");
    } catch (e) {
      setRecordError(
        e instanceof Error ? e.message : "Não foi possível salvar.",
      );
    }
  }
  async function saveMed(m: Medication) {
    await commit(reviseMedication(data, m));
    setEditing(undefined);
    setMessage("Tratamento salvo.");
  }
  async function changeStatus(m: Medication, status: Medication["status"]) {
    if (
      !confirm(
        status === "active"
          ? "Retomar a partir de agora? Confira a programação com a orientação recebida."
          : status === "paused"
            ? "Pausar os próximos avisos?"
            : "Encerrar o tratamento e retirar os próximos avisos?",
      )
    )
      return;
    const updated = {
      ...m,
      status,
      ...(status === "active"
        ? { revision: m.revision + 1, start: new Date().toISOString() }
        : {}),
    };
    await action({
      ...data,
      medications: data.medications.map((x) => (x.id === m.id ? updated : x)),
      entries: [
        ...data.entries,
        {
          id: uid(),
          medId: m.id,
          medName: m.name,
          type: "change",
          at: new Date().toISOString(),
          note:
            status === "active"
              ? "Tratamento retomado a partir deste horário."
              : status === "paused"
                ? "Tratamento pausado."
                : "Tratamento encerrado.",
        },
      ],
    });
  }
  async function enableAlerts() {
    try {
      audio.current ??= new AudioContext();
      await audio.current.resume();
      beep();
      const granted =
        "Notification" in window &&
        (await Notification.requestPermission()) === "granted";
      await action(
        {
          ...data,
          settings: { ...data.settings, sound: true, notifications: granted },
        },
        granted
          ? "Som e notificações ativados."
          : "Som ativado. Notificações indisponíveis ou não autorizadas; os avisos visuais continuam disponíveis.",
      );
    } catch {
      setMessage(
        "O navegador não permitiu ativar os avisos. Use os avisos visuais.",
      );
    }
  }
  function download() {
    const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      ),
      a = document.createElement("a");
    a.href = url;
    a.download =
      "agenda-remedios-backup-" +
      new Date().toISOString().slice(0, 10) +
      ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function importFile(file?: File) {
    if (!file) return;
    try {
      if (file.size > 25 * 1024 * 1024) throw Error("O backup excede 25 MB.");
      const d = parseBackup(await file.text());
      if (
        confirm(
          `Substituir a agenda por ${d.medications.length} tratamentos e ${d.entries.length} registros? Exporte seu backup antes de continuar.`,
        )
      )
        await action(d, "Backup importado.");
    } catch (e) {
      setMessage(
        e instanceof Error
          ? e.message
          : "Backup inválido. Os dados anteriores foram preservados.",
      );
    }
    if (importRef.current) importRef.current.value = "";
  }
  async function exitDemo() {
    setBusy(true);
    try {
      const d = await load();
      demoRef.current = false;
      setData(d);
      setDemo(false);
      setMessage("");
      setSnoozes({});
    } catch {
      setMessage("Não foi possível recuperar sua agenda.");
    } finally {
      setBusy(false);
    }
  }
  const active = data.medications.filter((m) => m.status === "active"),
    occasional = active.filter(
      (m) => m.mode === "prn" && !prnEnded(data, m, now),
    );
  const locked = failed || busy || !owner;
  if (!loaded) return <main className="loading">Abrindo sua agenda…</main>;
  const slotCard = (s: Slot) => (
    <article key={s.key} className="slot">
      <time dateTime={new Date(s.at).toISOString()}>
        <strong>{time(s.at)}</strong>
        <small>
          {new Date(s.at).toLocaleDateString("pt-BR", {
            day: "2-digit",
            month: "2-digit",
          })}
        </small>
      </time>
      <div className="slot-name">
        <h3>{s.med.name}</h3>
        <p>
          {s.med.dose} <span className="muted">· {s.med.route}</span>
        </p>
      </div>
      {s.at <= now ? (
        <div className="actions">
          <button
            className="primary"
            onClick={() => openRecord(s.med, "taken", s)}
          >
            Registrar dose tomada
          </button>
          <button onClick={() => openRecord(s.med, "missed", s)}>
            Não tomei
          </button>
          <button
            onClick={() => {
              setSnoozes((p) => ({ ...p, [s.key]: Date.now() + 10 * 60000 }));
              setMessage(
                "Lembrete adiado por 10 minutos nesta sessão. O horário da dose não mudou.",
              );
            }}
          >
            {snoozes[s.key] > now
              ? "Lembrete às " + time(snoozes[s.key])
              : "Lembrar em 10 min"}
          </button>
        </div>
      ) : (
        <span className="pill">Programado</span>
      )}
    </article>
  );
  return (
    <>
      <header>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setView("agenda");
          }}
        >
          <span className="brand-icon">✚</span>Agenda Remédios
          <small>PROTÓTIPO · 0.1</small>
        </a>
        <span className="local-badge">● Dados neste navegador</span>
      </header>
      <main>
        <div className="intro">
          <div>
            <span className="eyebrow">UM HORÁRIO DE CADA VEZ</span>
            <h1>
              {view === "agenda"
                ? "Sua agenda de cuidados."
                : view === "treatments"
                  ? "Seus tratamentos."
                  : view === "history"
                    ? "Cada registro, no seu tempo."
                    : "Sua agenda, seus dados."}
            </h1>
            <p className="muted">
              {new Date(now).toLocaleDateString("pt-BR", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
              <span className="clock">
                {new Date(now).toLocaleTimeString("pt-BR")}
              </span>
            </p>
          </div>
          <button
            className="primary"
            disabled={locked}
            onClick={() => setEditing(null)}
          >
            ＋ Novo medicamento
          </button>
        </div>
        <nav aria-label="Navegação principal">
          {[
            ["agenda", "Agenda"],
            ["treatments", "Tratamentos"],
            ["history", "Histórico"],
            ["settings", "Dados e avisos"],
          ].map(([v, name]) => (
            <button
              key={v}
              className={view === v ? "selected" : ""}
              aria-current={view === v ? "page" : undefined}
              onClick={() => setView(v)}
            >
              {name}
            </button>
          ))}
        </nav>
        <div className="limit">
          <span aria-hidden="true">ⓘ</span>
          <p>
            <strong>Avisos com a página aberta.</strong> Mantenha o dispositivo
            acordado. O navegador pode limitar alertas em segundo plano. Confira
            a programação com a orientação recebida.
          </p>
        </div>
        {!owner && (
          <p className="notice">
            Outra aba está usando esta agenda. Esta aba está em modo de leitura.
            Use a outra para registrar alterações ou feche-a e recarregue esta.
          </p>
        )}
        {isDemo && (
          <p className="demo-banner">
            Demonstração com dados fictícios. Nada aqui altera sua agenda.{" "}
            <button disabled={busy} onClick={() => void exitDemo()}>
              Sair da demonstração
            </button>
          </p>
        )}
        {zoneChanged && (
          <p className="notice">
            O fuso mudou de {data.timezone} para {timezone()}. Os avisos estão
            suspensos até você revisar os horários.{" "}
            <button onClick={() => setView("treatments")}>
              Revisar tratamentos
            </button>
            <button
              disabled={locked}
              onClick={() =>
                void action(
                  { ...data, timezone: timezone() },
                  "Fuso confirmado. Confira os horários atualizados.",
                )
              }
            >
              Confirmar fuso atual
            </button>
          </p>
        )}
        {message && (
          <div className="message" role="status">
            <span>{message}</span>
            <button aria-label="Fechar mensagem" onClick={() => setMessage("")}>
              ×
            </button>
          </div>
        )}
        <fieldset className="app-content" disabled={locked}>
          {view === "agenda" && (
            <>
              {!data.medications.length ? (
                <section className="empty">
                  <span className="empty-icon">✚</span>
                  <h2>Um lugar para organizar seus horários.</h2>
                  <p>
                    Cadastre o primeiro medicamento com as informações da sua
                    receita. Você também pode conhecer o painel com exemplos
                    fictícios.
                  </p>
                  <div className="actions">
                    <button
                      className="primary"
                      onClick={() => setEditing(null)}
                    >
                      Começar minha agenda
                    </button>
                    <button
                      onClick={() => {
                        demoRef.current = true;
                        setDemo(true);
                        setData(demonstration());
                      }}
                    >
                      Experimentar demonstração
                    </button>
                  </div>
                  <small>
                    Sem cadastro de usuário. Sem envio dos seus registros.
                  </small>
                </section>
              ) : (
                <>
                  <section className="next-panel">
                    <div>
                      <span className="eyebrow">
                        PRÓXIMO HORÁRIO PROGRAMADO
                      </span>
                      <h2>
                        {next
                          ? nextGroup.map((s) => s.med.name).join(" + ")
                          : "Nenhum horário futuro nesta janela"}
                      </h2>
                      <p>
                        {next
                          ? fmt(next.at)
                          : "Confira os tratamentos e os registros pendentes abaixo. O painel mostra os próximos dois dias."}
                      </p>
                    </div>
                    <div className="countdown">
                      <span>{next ? time(next.at) : "—"}</span>
                      <small>
                        {next
                          ? "Faltam " + countdown(next.at - now)
                          : "Tudo no seu tempo"}
                      </small>
                    </div>
                  </section>
                  <div className="stats">
                    <div>
                      <strong>{active.length}</strong>
                      <span>tratamentos ativos</span>
                    </div>
                    <div>
                      <strong>{pending.length}</strong>
                      <span>horários sem registro*</span>
                    </div>
                    <div>
                      <strong>
                        {
                          data.entries.filter(
                            (e) =>
                              e.type === "taken" &&
                              new Date(e.at).toDateString() ===
                                new Date(now).toDateString(),
                          ).length
                        }
                      </strong>
                      <span>doses registradas hoje</span>
                    </div>
                  </div>
                  {pending.length > 0 && (
                    <section>
                      <div className="section-head">
                        <h2>Pendentes de registro</h2>
                        <span className="pill amber">{pending.length}</span>
                      </div>
                      <p className="muted">
                        *O horário passou sem confirmação. Confira o que
                        aconteceu antes de registrar. Não compense doses por
                        conta própria.
                      </p>
                      <div className="schedule-list">
                        {pending.slice(-12).map(slotCard)}
                      </div>
                      {pending.length > 12 && (
                        <p className="muted">
                          Exibindo os 12 mais recentes de {pending.length}{" "}
                          horários na janela dos últimos sete dias.
                        </p>
                      )}
                    </section>
                  )}
                  <section>
                    <div className="section-head">
                      <h2>Próximos horários</h2>
                      <span className="muted">Próximos dois dias</span>
                    </div>
                    {future.length ? (
                      <div className="schedule-list">
                        {future.slice(0, 12).map(slotCard)}
                      </div>
                    ) : (
                      <p className="muted">
                        Nenhum horário futuro nesta janela.
                      </p>
                    )}
                  </section>
                  {!!occasional.length && (
                    <section>
                      <div className="section-head">
                        <h2>Somente se precisar</h2>
                        <span className="pill">Uso conforme necessidade</span>
                      </div>
                      <p className="muted">
                        O intervalo cumprido não representa recomendação de uso.
                      </p>
                      <div className="med-grid">
                        {occasional.map((m) => (
                          <article className="med-card" key={m.id}>
                            <MedTitle m={m} />
                            <p>
                              <strong>Condição:</strong> {m.symptom}
                            </p>
                            <p className="muted">
                              {lastTaken(data, m)
                                ? "Último uso: " + fmt(lastTaken(data, m)!)
                                : "Nenhum uso registrado."}
                            </p>
                            <p className="pill">
                              {now >= prnReady(data, m)
                                ? "Intervalo cadastrado cumprido"
                                : "Intervalo até " + fmt(prnReady(data, m))}
                            </p>
                            {m.dailyMax && (
                              <p>
                                {usesIn24Hours(data, m, now)} de {m.dailyMax}{" "}
                                utilizações registradas em 24 horas.
                              </p>
                            )}
                            <p className="muted">
                              {m.excluded
                                ? "Ausência de sintoma registrada. Fora da rodada atual."
                                : `Intervalo informado: ${m.hours} horas.`}
                            </p>
                            <div className="actions">
                              <button onClick={() => openRecord(m, "taken")}>
                                Registrar uso
                              </button>
                              <button
                                onClick={() => openRecord(m, "no-symptom")}
                              >
                                Não houve {m.symptom}
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}
            </>
          )}
          {view === "treatments" && (
            <section>
              <div className="section-head">
                <h2>Todos os tratamentos</h2>
                <span className="muted">
                  {data.medications.length} cadastrados
                </span>
              </div>
              {!data.medications.length && (
                <p>Nenhum medicamento cadastrado.</p>
              )}
              <div className="med-grid">
                {data.medications.map((m) => (
                  <article className="med-card" key={m.id}>
                    <div className="section-head">
                      <span className="pill">
                        {m.status === "active"
                          ? "Ativo"
                          : m.status === "paused"
                            ? "Pausado"
                            : "Encerrado"}
                      </span>
                      <small>{countDoses(data, m)} doses registradas</small>
                    </div>
                    <MedTitle m={m} />
                    <p>
                      {m.mode === "fixed"
                        ? "Às " + m.times.join(" e ")
                        : m.mode === "prn"
                          ? `Se ${m.symptom} · intervalo ${m.hours} h`
                          : `A cada ${m.hours} horas`}
                    </p>
                    <p className="muted">
                      Início: {fmt(m.start)}
                      <br />
                      {m.end ? "Fim: " + fmt(m.end) : "Sem data final"}
                      {m.total !== null ? ` · ${m.total} doses previstas` : ""}
                    </p>
                    {m.notes && <p className="instructions">{m.notes}</p>}
                    <div className="actions">
                      <button onClick={() => setEditing(m)}>Editar</button>
                      {m.status === "active" ? (
                        <button onClick={() => void changeStatus(m, "paused")}>
                          Pausar
                        </button>
                      ) : (
                        <button onClick={() => void changeStatus(m, "active")}>
                          Retomar
                        </button>
                      )}
                      {m.status !== "archived" && (
                        <button
                          onClick={() => void changeStatus(m, "archived")}
                        >
                          Encerrar
                        </button>
                      )}
                      <button
                        className="text-danger"
                        onClick={() => {
                          if (
                            confirm(
                              "Excluir este tratamento e todos os seus registros? Exporte um backup antes.",
                            )
                          )
                            void action({
                              ...data,
                              medications: data.medications.filter(
                                (x) => x.id !== m.id,
                              ),
                              entries: data.entries.filter(
                                (e) => e.medId !== m.id,
                              ),
                            });
                        }}
                      >
                        Excluir
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
          {view === "history" && (
            <section>
              <div className="section-head">
                <h2>Histórico de registros</h2>
                <button onClick={download}>Exportar backup</button>
              </div>
              <div className="filters">
                <label>
                  Medicamento
                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="">Todos</option>
                    {data.medications.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Dia
                  <input
                    type="date"
                    value={day}
                    onChange={(e) => setDay(e.target.value)}
                  />
                </label>
                <button
                  onClick={() => {
                    setFilter("");
                    setDay("");
                  }}
                >
                  Limpar filtros
                </button>
              </div>
              <div>
                {[...data.entries]
                  .filter(
                    (e) =>
                      (!filter || e.medId === filter) &&
                      (!day || inputDate(e.at).slice(0, 10) === day),
                  )
                  .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
                  .map((e) => (
                    <article key={e.id} className="history-row">
                      <div>
                        <span
                          className={
                            "pill " + (e.type === "missed" ? "amber" : "")
                          }
                        >
                          {eventName[e.type]}
                        </span>
                        <h3>{e.medName}</h3>
                        <p>
                          {fmt(e.at)}
                          {e.planned ? " · Previsto: " + fmt(e.planned) : ""}
                        </p>
                        {e.note && (
                          <details>
                            <summary>Observação</summary>
                            <p className="instructions">{e.note}</p>
                          </details>
                        )}
                        {e.correctedAt && (
                          <small>
                            Corrigido em {fmt(e.correctedAt)}. O registro
                            anterior foi preservado no evento de alteração.
                          </small>
                        )}
                      </div>
                      {e.type !== "change" && (
                        <button
                          onClick={() =>
                            openRecord(
                              data.medications.find((m) => m.id === e.medId)!,
                              e.type,
                              undefined,
                              e,
                            )
                          }
                        >
                          Corrigir
                        </button>
                      )}
                    </article>
                  ))}
              </div>
              {!data.entries.length && (
                <p className="muted">Os registros aparecerão aqui.</p>
              )}
            </section>
          )}
          {view === "settings" && (
            <div className="settings-grid">
              <section className="med-card">
                <h2>Avisos</h2>
                <p>
                  Funcionam com esta página aberta e o dispositivo acordado.
                </p>
                <button className="primary" onClick={() => void enableAlerts()}>
                  Ativar som e notificações
                </button>
                <p className="muted">
                  Som{" "}
                  {data.settings.sound
                    ? "habilitado — reative após reabrir a página"
                    : "desativado"}
                  . Notificações:{" "}
                  {"Notification" in window
                    ? Notification.permission
                    : "indisponíveis"}
                  .
                </p>
                <label>
                  Antecedência do lembrete
                  <select
                    value={data.settings.lead}
                    onChange={(e) =>
                      void action({
                        ...data,
                        settings: {
                          ...data.settings,
                          lead: Number(e.target.value),
                        },
                      })
                    }
                  >
                    {[0, 5, 10, 15, 30, 60].map((v) => (
                      <option key={v} value={v}>
                        {v === 0 ? "No horário" : v + " minutos antes"}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="actions">
                  <button
                    onClick={() => {
                      beep();
                      setMessage(
                        "Teste do aviso visual. Nenhuma dose foi registrada.",
                      );
                      if (
                        "Notification" in window &&
                        Notification.permission === "granted"
                      ) {
                        try {
                          new Notification("Teste — Agenda Remédios", {
                            body: "Nenhuma dose foi registrada.",
                          });
                        } catch {
                          /* visual test remains */
                        }
                      }
                    }}
                  >
                    Testar aviso
                  </button>
                  <button
                    onClick={() =>
                      void action({
                        ...data,
                        settings: {
                          ...data.settings,
                          sound: false,
                          notifications: false,
                        },
                      })
                    }
                  >
                    Desativar avisos
                  </button>
                </div>
              </section>
              <section className="med-card">
                <h2>Seus dados</h2>
                <p>
                  A agenda fica neste navegador, sem conta e sem sincronização.
                  Limpar os dados do navegador pode apagar os registros.
                </p>
                <p className="muted">
                  O backup contém informações pessoais de saúde. Guarde-o em
                  local protegido. Não use navegação privada para preservar a
                  agenda.
                </p>
                <div className="actions">
                  <button onClick={download}>Exportar backup JSON</button>
                  <button onClick={() => importRef.current?.click()}>
                    Importar backup
                  </button>
                </div>
                <input
                  hidden
                  ref={importRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => void importFile(e.target.files?.[0])}
                />
                <hr />
                <button
                  className="text-danger"
                  onClick={() => {
                    if (
                      confirm(
                        "Apagar todos os tratamentos e registros deste navegador? Exporte um backup antes.",
                      )
                    )
                      void action(empty(), "Dados apagados.");
                  }}
                >
                  Apagar todos os dados
                </button>
              </section>
            </div>
          )}
        </fieldset>
        <footer>
          <strong>Agenda Remédios</strong> · Protótipo aberto 0.1
          <p>
            Organização pessoal conforme a prescrição. Não recomenda tratamentos
            nem substitui a orientação de profissionais de saúde. Sem
            rastreadores e sem envio de dados de medicamentos.
          </p>
        </footer>
      </main>
      {editing !== undefined && (
        <MedicationForm
          existing={editing || undefined}
          save={saveMed}
          close={() => setEditing(undefined)}
        />
      )}
      {recording && (
        <Dialog
          title={
            recording.entry ? "Corrigir registro" : eventName[recording.type]
          }
          close={() => setRecording(undefined)}
        >
          <h3>{recording.med.name}</h3>
          <p>{recording.med.dose}</p>
          {recording.entry && (
            <label>
              Estado do registro
              <select
                value={recording.type}
                onChange={(e) =>
                  setRecording({
                    ...recording,
                    type: e.target.value as EventType,
                  })
                }
              >
                <option value="taken">Dose tomada</option>
                <option value="missed">Não tomada</option>
                {recording.med.mode === "prn" && (
                  <option value="no-symptom">Ausência de sintoma</option>
                )}
              </select>
            </label>
          )}
          <label>
            Horário real do registro
            <input
              autoFocus
              type="datetime-local"
              max={inputDate()}
              value={recordAt}
              onChange={(e) => {
                setRecordAt(e.target.value);
                setAck(false);
              }}
            />
          </label>
          <label>
            Observação (opcional)
            <textarea
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          {recording.type === "no-symptom" && (
            <p className="notice">
              Registra a ausência de {recording.med.symptom}. Não conta como
              dose e não altera a última utilização.
            </p>
          )}
          {recordError && (
            <p className="error" role="alert">
              {recordError}
            </p>
          )}
          {(recordError.includes("intervalo") ||
            recordError.includes("limite")) && (
            <label className="checkbox">
              <input
                type="checkbox"
                checked={ack}
                onChange={(e) => setAck(e.target.checked)}
              />
              Confirmo que este uso já aconteceu e quero registrar o horário
              real.
            </label>
          )}
          <div className="actions">
            <button
              className="primary"
              disabled={busy}
              onClick={() => void submitRecord()}
            >
              Confirmar registro
            </button>
            <button onClick={() => setRecording(undefined)}>Cancelar</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
function MedTitle({ m }: { m: Medication }) {
  return (
    <div className="med-title">
      {m.photo ? (
        <img src={m.photo} alt={"Foto de " + m.name} />
      ) : (
        <span className="med-icon" aria-hidden="true">
          ✚
        </span>
      )}
      <div>
        <h3>{m.name}</h3>
        <p className="muted">{m.strength}</p>
        <p>
          {m.dose} · {m.route}
        </p>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
