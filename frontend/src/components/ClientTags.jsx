import { useEffect, useState } from "react";
import { listUsers, saveNfcTag } from "../api";
import FormField from "./FormField";

function ClientTags({ onError }) {
  const [clients, setClients] = useState([]);
  const [clientId, setClientId] = useState("");
  const [tag, setTag] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  // Clientes: só uma vez
  useEffect(() => {
    const controller = new AbortController();
    listUsers(controller.signal)
      .then((users) => {
        const data = users.filter((user) => user.role === "cliente");
        setClients(data);
        if (data.length > 0) {
          setClientId(String(data[0].id));
          setTag(data[0].nfcTag || "");
        }
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setIsError(true);
        setMessage(onError(error));
      });
    return () => controller.abort();
  }, [onError]);

  // Ao escolher um cliente, o campo mostra a tag que ele já tem
  function handleClientChange(event) {
    const id = event.target.value;
    const client = clients.find((c) => String(c.id) === id);
    setClientId(id);
    setTag(client.nfcTag || "");
    setMessage("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!clientId || !tag) return;

    setSaving(true);
    setMessage("");
    try {
      const updated = await saveNfcTag(clientId, tag);
      setClients((current) =>
        current.map((c) => (c.id === updated.id ? { ...c, nfcTag: updated.nfcTag } : c)),
      );
      setTag(updated.nfcTag);
      setIsError(false);
      setMessage("Tag guardada.");
    } catch (error) {
      setIsError(true);
      setMessage(onError(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="box">
      <h2>Tags dos clientes</h2>
      <form className="row" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="client">Cliente</label>
          <select id="client" value={clientId} onChange={handleClientChange} disabled={saving}>
            {clients.length === 0 && <option value="">Sem clientes</option>}
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </select>
        </div>

        <FormField id="tag" label="Tag" value={tag} onChange={(event) => setTag(event.target.value)} />

        <button type="submit" className="btn" disabled={saving || !clientId || !tag}>
          {saving ? "A guardar…" : "Guardar"}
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

export default ClientTags;
