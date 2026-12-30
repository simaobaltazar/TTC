import { useCallback, useEffect, useState } from "react";
import { listReservations } from "../api";
import { today } from "../utils";
import { getToken } from "../session";
import ClientTags from "../components/ClientTags";
import MyReservation from "../components/MyReservation";
import NewReservation from "../components/NewReservation";
import ParcelStatus from "../components/ParcelStatus";
import ReservationList from "../components/ReservationList";

// A reserva em curso; se não houver, a próxima agendada
function pickCurrent(reservations) {
  const running = reservations.find((r) => r.status === "ativa" || r.status === "entregue");
  if (running) return running;

  const next = reservations
    .filter((r) => r.status === "agendada" && r.date >= today())
    .sort((a, b) => a.date.localeCompare(b.date));
  return next[0] || null;
}

function DashboardPage({ user, onUnauthorized }) {
  const [reservations, setReservations] = useState([]);
  const [status, setStatus] = useState("loading");
  const [loadError, setLoadError] = useState("");

  // Um 401 quer dizer que o token expirou: volta ao login
  const handleError = useCallback(
    (error) => {
      if (error.status === 401) onUnauthorized();
      return error.message;
    },
    [onUnauthorized],
  );

  // Carrega as reservas ao abrir a página e depois de cada ação
  const reload = useCallback(async () => {
    try {
      setReservations(await listReservations());
      setStatus("ready");
    } catch (error) {
      setLoadError(handleError(error));
      setStatus("error");
    }
  }, [handleError]);

  useEffect(() => {
    reload();
  }, [reload]);

  // WebSocket: a API avisa quando uma reserva muda de estado
  // (por exemplo, a caixa diz que a encomenda foi entregue) e a lista é recarregada
  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    const socket = new WebSocket(`${protocol}://${window.location.host}/ws?token=${getToken()}`);

    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === "reservation") reload();
    };

    return () => socket.close();
  }, [reload]);

  const current = pickCurrent(reservations);

  return (
    <main className="container">
      {status === "loading" && <p className="muted">A carregar as reservas…</p>}

      {status === "error" && (
        <div className="error" role="alert">
          {loadError}{" "}
          <button type="button" className="link" onClick={reload}>
            Tentar de novo
          </button>
        </div>
      )}

      {status === "ready" && (
        <>
          {user.role === "admin" ? (
            <ClientTags onError={handleError} />
          ) : (
            <>
              <ParcelStatus reservation={current} />
              <MyReservation reservation={current} onError={handleError} />
            </>
          )}
          <NewReservation reservations={reservations} onCreated={reload} onError={handleError} />
          <ReservationList reservations={reservations} onChanged={reload} onError={handleError} />
        </>
      )}
    </main>
  );
}

export default DashboardPage;
