import { useEffect, useState } from "react";
import { createReservation, getBusyDays, listBoxes } from "../api";
import { formatDate, freeDays } from "../utils";

function NewReservation({ reservations, onCreated, onError }) {
  const [boxes, setBoxes] = useState([]);
  const [boxId, setBoxId] = useState("");
  const [days, setDays] = useState([]);
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  // Caixas: só uma vez
  useEffect(() => {
    const controller = new AbortController();
    listBoxes(controller.signal)
      .then((data) => {
        setBoxes(data);
        if (data.length > 0) setBoxId(String(data[0].id));
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setIsError(true);
        setMessage(onError(error));
      });
    return () => controller.abort();
  }, [onError]);

  // Dias livres: sempre que muda a caixa ou as reservas
  useEffect(() => {
    if (!boxId) return;
    const controller = new AbortController();
    getBusyDays(boxId, controller.signal)
      .then((busy) => {
        const free = freeDays(busy);
        setDays(free);
        setDate((current) => (free.includes(current) ? current : free[0] || ""));
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setIsError(true);
        setMessage(onError(error));
      });
    return () => controller.abort();
  }, [boxId, reservations, onError]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!boxId || !date) return;

    setSaving(true);
    setMessage("");
    try {
      const created = await createReservation({ boxId: Number(boxId), date });
      setIsError(false);
      setMessage(`Reserva feita para ${formatDate(created.date)}. Código: ${created.code}`);
      onCreated();
    } catch (error) {
      setIsError(true);
      setMessage(onError(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="box">
      <h2>Nova reserva</h2>
      <form className="row" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="box">Caixa</label>
          <select id="box" value={boxId} onChange={(event) => setBoxId(event.target.value)}>
            {boxes.map((box) => (
              <option key={box.id} value={box.id}>
                {box.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="date">Dia livre</label>
          <select id="date" value={date} onChange={(event) => setDate(event.target.value)}>
            {days.length === 0 && <option value="">Sem dias livres</option>}
            {days.map((day) => (
              <option key={day} value={day}>
                {formatDate(day)}
              </option>
            ))}
          </select>
        </div>

        <button type="submit" className="btn" disabled={saving || !date}>
          {saving ? "A reservar…" : "Reservar"}
        </button>
      </form>

      {message && (
        <p className={isError ? "error" : "success"} role="status">
          {message}
        </p>
      )}
    </section>
  );
}

export default NewReservation;
