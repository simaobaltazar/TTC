// A API muda a reserva de "ativa" para "entregue" quando a balança da caixa deteta peso
function ParcelStatus({ reservation }) {
  // Só há encomenda para acompanhar no dia da reserva
  if (reservation?.status !== "ativa" && reservation?.status !== "entregue") return null;

  const arrived = reservation.status === "entregue";

  return (
    <section className="box">
      <h2>A minha encomenda</h2>
      <div className={arrived ? "encomenda chegou" : "encomenda"} role="status">
        <strong>{arrived ? "Chegou" : "Está a chegar"}</strong>
        <span>
          {arrived
            ? "A encomenda já está na caixa. Pode ir levantá-la."
            : "A caixa ainda está vazia. Esta página atualiza-se sozinha."}
        </span>
      </div>
    </section>
  );
}

export default ParcelStatus;
