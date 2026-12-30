import { useState } from "react";
import { openBox } from "../api";
import { formatDate, STATUS_LABELS } from "../utils";

function MyReservation({ reservation, onError }) {
  const [opening, setOpening] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function handleOpen() {
    setOpening(true);
    setMessage("");
    try {
      await openBox(reservation.boxId);
      setIsError(false);
      setMessage("Pedido enviado. A porta vai abrir.");
    } catch (error) {
      setIsError(true);
      setMessage(onError(error));
    } finally {
      setOpening(false);
    }
  }

  if (!reservation) {
    return (
      <section className="box">
        <h2>A minha reserva</h2>
        <p className="muted">Não tem nenhuma reserva para hoje nem agendada.</p>
      </section>
    );
  }

  // Só se pode abrir a porta com a reserva em curso (a API devolve 403 nos outros casos)
  const canOpen = reservation.status === "ativa" || reservation.status === "entregue";

  return (
    <section className="box">
      <h2>A minha reserva</h2>
      <div className="reserva">
        <dl>
          <div>
            <dt>Dia</dt>
            <dd>{formatDate(reservation.date)}</dd>
          </div>
          <div>
            <dt>Caixa</dt>
            <dd>{reservation.box}</dd>
          </div>
          <div>
            <dt>Estado</dt>
            <dd className={`estado-${reservation.status}`}>{STATUS_LABELS[reservation.status]}</dd>
          </div>
          <div>
            <dt>Código</dt>
            <dd className="code">{reservation.code}</dd>
          </div>
        </dl>

        {canOpen && (
          <button type="button" className="btn" onClick={handleOpen} disabled={opening}>
            {opening ? "A abrir…" : "Abrir porta"}
          </button>
        )}
      </div>

      {!canOpen && <p className="muted">O botão para abrir a porta aparece no dia da reserva.</p>}
      {message && (
        <p className={isError ? "error" : "success"} role="status">
          {message}
        </p>
      )}
    </section>
  );
}

export default MyReservation;
