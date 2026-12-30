import { useState } from "react";
import { cancelReservation } from "../api";
import { formatDate, STATUS_LABELS } from "../utils";

function ReservationList({ reservations, onChanged, onError }) {
  const [cancelingId, setCancelingId] = useState(null);
  const [error, setError] = useState("");

  async function handleCancel(reservation) {
    if (!window.confirm(`Cancelar a reserva de ${formatDate(reservation.date)}?`)) return;

    setCancelingId(reservation.id);
    setError("");
    try {
      await cancelReservation(reservation.id);
      onChanged();
    } catch (err) {
      setError(onError(err));
    } finally {
      setCancelingId(null);
    }
  }

  return (
    <section className="box">
      <h2>As minhas reservas</h2>

      {error && <p className="error" role="alert">{error}</p>}

      {reservations.length === 0 ? (
        <p className="muted">Ainda não fez nenhuma reserva.</p>
      ) : (
        <div className="table-box">
          <table>
            <thead>
              <tr>
                <th>Dia</th>
                <th>Caixa</th>
                <th>Código</th>
                <th>Estado</th>
                <th>
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {reservations.map((r) => (
                <tr key={r.id}>
                  <td>{formatDate(r.date)}</td>
                  <td>{r.box}</td>
                  <td>{r.code}</td>
                  <td className={`estado estado-${r.status}`}>{STATUS_LABELS[r.status]}</td>
                  <td className="actions">
                    {r.status === "agendada" && (
                      <button
                        type="button"
                        className="link"
                        onClick={() => handleCancel(r)}
                        disabled={cancelingId === r.id}
                      >
                        {cancelingId === r.id ? "A cancelar…" : "Cancelar"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default ReservationList;
