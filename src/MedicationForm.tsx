import { useState, type FormEvent } from "react";
import {
  newMedication,
  validateMed,
  inputDate,
  fmt,
  type Medication,
} from "./domain";
import Dialog from "./Dialog";
export default function MedicationForm({
  existing,
  close,
  save,
}: {
  existing?: Medication;
  close: () => void;
  save: (m: Medication) => Promise<void>;
}) {
  const [m, setM] = useState<Medication>(
    existing ? { ...existing } : newMedication(),
  );
  const [times, setTimes] = useState(m.times.join(", ")),
    [review, setReview] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  function set<K extends keyof Medication>(k: K, value: Medication[K]) {
    setM((x) => ({ ...x, [k]: value }));
    setReview(false);
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    const next = {
      ...m,
      times: times
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    };
    const message = validateMed(next);
    if (message) {
      setError(message);
      return;
    }
    if (!review) {
      setM(next);
      setReview(true);
      setError("");
      return;
    }
    setBusy(true);
    try {
      await save(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
      setBusy(false);
    }
  }
  function photo(file?: File) {
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 2 * 1024 * 1024
    ) {
      setError("Use PNG, JPEG ou WebP de até 2 MB.");
      return;
    }
    const r = new FileReader();
    r.onload = () => set("photo", String(r.result));
    r.onerror = () => setError("Não foi possível ler a foto.");
    r.readAsDataURL(file);
  }
  return (
    <Dialog
      title={existing ? "Editar tratamento" : "Novo medicamento"}
      close={close}
    >
      <p className="muted">
        Transcreva a orientação recebida. O aplicativo não calcula doses.
      </p>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label>
            Nome do medicamento *
            <input
              required
              maxLength={120}
              autoFocus
              value={m.name}
              onChange={(e) => set("name", e.target.value)}
            />
          </label>
          <label>
            Concentração / apresentação
            <input
              value={m.strength}
              maxLength={120}
              onChange={(e) => set("strength", e.target.value)}
              placeholder="Ex.: 500 mg"
            />
          </label>
          <label>
            Quantidade por uso *
            <input
              required
              maxLength={120}
              value={m.dose}
              onChange={(e) => set("dose", e.target.value)}
              placeholder="Ex.: 1 comprimido"
            />
          </label>
          <label>
            Via de administração
            <select
              value={m.route}
              onChange={(e) => set("route", e.target.value)}
            >
              {["Oral", "Inalatória", "Tópica", "Sublingual", "Outra"].map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </select>
          </label>
          <label>
            Tipo de uso
            <select
              value={m.mode}
              onChange={(e) =>
                set("mode", e.target.value as Medication["mode"])
              }
            >
              <option value="interval">Intervalo em horas</option>
              <option value="fixed">Horários fixos</option>
              <option value="prn">Conforme necessidade</option>
            </select>
          </label>
          {m.mode === "fixed" ? (
            <label>
              Horários separados por vírgula *
              <input
                required
                value={times}
                placeholder="08:00, 20:00"
                onChange={(e) => {
                  setTimes(e.target.value);
                  setReview(false);
                }}
              />
            </label>
          ) : (
            <label>
              Intervalo em horas *
              <input
                required
                type="number"
                min="1"
                max="720"
                step="0.5"
                value={m.hours}
                onChange={(e) => set("hours", Number(e.target.value))}
              />
            </label>
          )}
          <label>
            {m.mode === "interval"
              ? "Primeiro horário previsto *"
              : "Início do tratamento *"}
            <input
              required
              type="datetime-local"
              value={inputDate(m.start)}
              onChange={(e) => {
                if (e.target.value)
                  set("start", new Date(e.target.value).toISOString());
              }}
            />
          </label>
          <label>
            Encerramento (opcional)
            <input
              type="datetime-local"
              value={m.end ? inputDate(m.end) : ""}
              onChange={(e) =>
                set(
                  "end",
                  e.target.value ? new Date(e.target.value).toISOString() : "",
                )
              }
            />
          </label>
          <label>
            Total de doses prescrito (opcional)
            <input
              type="number"
              min="1"
              max="1000"
              value={m.total ?? ""}
              onChange={(e) =>
                set("total", e.target.value ? Number(e.target.value) : null)
              }
            />
          </label>
          <label>
            Doses anteriores ao primeiro horário cadastrado
            <input
              type="number"
              min="0"
              max="1000"
              value={m.prior}
              onChange={(e) => set("prior", Number(e.target.value))}
            />
          </label>
          {m.mode === "prn" && (
            <>
              <label>
                Sintoma / condição para usar *
                <input
                  required
                  value={m.symptom}
                  maxLength={120}
                  onChange={(e) => set("symptom", e.target.value)}
                  placeholder="Ex.: tosse"
                />
              </label>
              <label>
                Limite de utilizações em 24 horas (se prescrito)
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={m.dailyMax ?? ""}
                  onChange={(e) =>
                    set(
                      "dailyMax",
                      e.target.value ? Number(e.target.value) : null,
                    )
                  }
                />
              </label>
              <label>
                Último uso anterior (opcional)
                <input
                  type="datetime-local"
                  max={inputDate()}
                  value={m.lastUse ? inputDate(m.lastUse) : ""}
                  onChange={(e) =>
                    set(
                      "lastUse",
                      e.target.value
                        ? new Date(e.target.value).toISOString()
                        : "",
                    )
                  }
                />
              </label>
            </>
          )}
        </div>
        <label>
          Instruções adicionais
          <textarea
            value={m.notes}
            maxLength={2000}
            onChange={(e) => set("notes", e.target.value)}
            placeholder="Observações da prescrição."
          />
        </label>
        <label>
          Foto opcional — até 2 MB
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => photo(e.target.files?.[0])}
          />
        </label>
        {m.photo && (
          <div className="photo-preview">
            <img src={m.photo} alt="Foto selecionada" />
            <button type="button" onClick={() => set("photo", "")}>
              Remover foto
            </button>
          </div>
        )}
        {existing && (
          <p className="notice">
            Ao alterar a programação, a nova revisão começa a partir de agora.
            Os registros confirmados e a configuração anterior ficam no
            histórico. Pendências anteriores não são transferidas para a nova
            rodada.
          </p>
        )}
        {review && (
          <div className="review">
            <strong>Confira antes de salvar</strong>
            <p>
              {m.name} · {m.dose}
            </p>
            <p>
              {m.mode === "fixed"
                ? "Horários: " + m.times.join(" e ")
                : m.mode === "prn"
                  ? `Somente se ${m.symptom}. Intervalo de ${m.hours} h.`
                  : `A cada ${m.hours} horas, a partir de ${fmt(m.start)}.`}
            </p>
            <p>
              {m.end ? "Até " + fmt(m.end) : "Sem data final"}
              {m.total !== null ? ` · ${m.total} doses no total` : ""}
            </p>
            <p>Use a orientação recebida para conferir estes dados.</p>
          </div>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button className="primary" disabled={busy}>
            {busy
              ? "Salvando…"
              : review
                ? "Confirmar e salvar"
                : "Revisar horários"}
          </button>
          <button type="button" onClick={close}>
            Cancelar
          </button>
        </div>
      </form>
    </Dialog>
  );
}
