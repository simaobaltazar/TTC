# API TTC Correio

Contrato da API para clientes externos (a interface Web, o cliente de terminal ou qualquer outro programa).

- **REST/HTTP/JSON** é a interface principal.
- **WebSocket** avisa os clientes em tempo real quando uma reserva muda de estado.
- **MQTT** é a comunicação assíncrona entre a API e as caixas (uso interno, descrito no fim).

## Acesso

| | |
| :--- | :--- |
| Base URL | `http://localhost:3000/api` |
| Na rede local | `http://<IP-do-computador>:3000/api` (a API aceita ligações de outros computadores; pode ser preciso permitir a porta 3000 na firewall) |
| WebSocket | `ws://localhost:3000/ws?token=<JWT>` |
| Formato | JSON em UTF-8 (`Content-Type: application/json`), corpo até 10 kB |
| Datas | texto `AAAA-MM-DD`, na hora de Portugal (Europe/Lisbon) |

**Credenciais de demonstração** (criadas por `npm run db:seed`; servem só para testes locais):

| Papel | Email | Password |
| :--- | :--- | :--- |
| admin | `admin@ttc.example` | `Admin123!` |
| cliente | `ana@ttc.example` | `Cliente123!` |
| cliente | `rui@ttc.example` | `Cliente123!` |

## Autenticação

1. O cliente faz `POST /api/auth/login` com o email e a password e recebe um **token JWT**.
2. Nos pedidos protegidos, envia o token no cabeçalho:
   ```
   Authorization: Bearer <token>
   ```
3. O token é válido durante **1 hora**. Depois disso a API responde `401` e é preciso fazer login outra vez.

O papel (`cliente` ou `admin`) e o id do utilizador vêm de dentro do token, assinado pela API.
A API nunca confia num papel ou id enviado pelo cliente no corpo do pedido.

**Níveis de acesso**

| Acesso | Quem |
| :--- | :--- |
| Público | qualquer um, sem token (só registo e login) |
| Autenticado | qualquer utilizador com token |
| Admin | só utilizadores com o papel `admin` |

Um **cliente só vê e altera as suas reservas**. O pedido de uma reserva de outro cliente responde `404`,
como se não existisse. O **admin vê todas**, mas não os códigos de entrega dos clientes (`code: null`).

## Erros

Todos os erros têm o mesmo formato:

```json
{ "status": 404, "detail": "Reserva não encontrada" }
```

| Status | Quando |
| :--- | :--- |
| `400` | dados inválidos (o `detail` diz que campo falhou, por exemplo `"date: Invalid date"`) ou regra de negócio (dia fora do intervalo) |
| `401` | sem token, token inválido ou expirado, ou login errado |
| `403` | sem permissão (rota só de admin, ou abrir uma caixa sem reserva em curso) |
| `404` | recurso não existe (ou pertence a outro cliente) e rota inexistente |
| `409` | conflito: email já registado, tag de outro cliente, caixa já reservada nesse dia, reserva que já não está agendada |
| `429` | demasiadas tentativas de login falhadas (10 em 15 minutos) |
| `503` | caixa offline ou API sem ligação ao servidor MQTT |
| `500` | erro inesperado (a resposta diz só `"Erro inesperado"`, sem detalhes internos) |

---

## Endpoints

### Resumo

| Método | Rota | Acesso | Descrição |
| :--- | :--- | :--- | :--- |
| POST | `/api/auth/register` | público | Criar conta de cliente |
| POST | `/api/auth/login` | público | Fazer login e obter o token |
| GET | `/api/auth/me` | autenticado | Dados do utilizador autenticado |
| GET | `/api/boxes` | autenticado | Listar caixas |
| GET | `/api/boxes/:id/busy-days` | autenticado | Dias ocupados de uma caixa |
| POST | `/api/boxes/:id/open` | autenticado | Abrir a porta da caixa |
| GET | `/api/boxes/:id` | admin | Estado da caixa |
| GET | `/api/boxes/:id/events` | admin | Últimos 50 eventos da caixa |
| GET | `/api/reservations` | autenticado | Listar reservas |
| POST | `/api/reservations` | autenticado | Criar reserva |
| GET | `/api/reservations/:id` | autenticado | Ver uma reserva |
| POST | `/api/reservations/:id/cancel` | autenticado | Cancelar uma reserva |
| GET | `/api/users` | admin | Listar utilizadores |
| PUT | `/api/users/:id/nfc-tag` | admin | Associar uma tag NFC a um cliente |

O `:id` tem de ser um número inteiro positivo; caso contrário a resposta é `400`.

### Objeto reserva

Várias rotas devolvem reservas neste formato:

```json
{
  "id": 6,
  "date": "2027-01-01",
  "status": "agendada",
  "boxId": 1,
  "box": "Caixa 1",
  "userId": 2,
  "client": "Ana Silva",
  "code": "591038"
}
```

| Campo | Descrição |
| :--- | :--- |
| `status` | `agendada`, `ativa`, `entregue`, `concluida`, `expirada` ou `cancelada` |
| `code` | código de 6 dígitos para o cliente abrir a caixa no teclado; só o dono o recebe, os outros recebem `null` |

**Ciclo de vida** (feito automaticamente pela API):

```
agendada ──(no próprio dia)──► ativa ──(encomenda na caixa)──► entregue ──(levantada)──► concluida
    │                            │
    └─(cancelada pelo cliente)   └─(o dia acabou sem encomenda)──► expirada
      ► cancelada
```

Uma reserva `agendada` cujo dia passou sem chegar a ficar ativa também passa a `expirada`.

---

### POST `/api/auth/register`

Cria uma conta com o papel `cliente`.

**Corpo**

| Campo | Regras |
| :--- | :--- |
| `name` | obrigatório, 1 a 100 caracteres |
| `email` | obrigatório, email válido, até 255 caracteres |
| `password` | obrigatório, 8 a 72 caracteres |

Não são aceites outros campos (por exemplo `role`); um campo a mais dá `400`.

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Maria Santos","email":"maria@example.com","password":"Segredo123"}'
```

**201**

```json
{ "id": 5, "name": "Maria Santos", "email": "maria@example.com", "role": "cliente", "nfcTag": null, "createdAt": "2026-12-30T10:00:00.000Z" }
```

**Erros:** `400` dados inválidos · `409` já existe uma conta com este email

### POST `/api/auth/login`

**Corpo:** `email` e `password` (obrigatórios).

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ana@ttc.example","password":"Cliente123!"}'
```

**200**

```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": { "id": 2, "name": "Ana Silva", "email": "ana@ttc.example", "role": "cliente" }
}
```

**Erros:** `400` dados em falta · `401` credenciais inválidas (a mesma mensagem para email ou password errados) · `429` demasiadas tentativas

### GET `/api/auth/me`

Devolve o utilizador do token (mesmo formato do registo).

**Erros:** `401`

---

### GET `/api/boxes`

```json
[{ "id": 1, "name": "Caixa 1" }]
```

### GET `/api/boxes/:id/busy-days`

Dias a partir de hoje em que a caixa já está reservada (reservas `agendada`, `ativa` ou `entregue`).

```json
["2027-01-01", "2027-01-09"]
```

**Erros:** `404` caixa não encontrada

### POST `/api/boxes/:id/open`

Envia à caixa o comando para abrir a porta (por MQTT). Um cliente só pode abrir uma caixa onde tenha
uma reserva `ativa` ou `entregue`; o admin pode abrir qualquer caixa.

**202**

```json
{ "detail": "Pedido de abertura enviado" }
```

**Erros:** `403` não tens uma reserva em curso nesta caixa · `404` caixa não encontrada · `503` a caixa está offline

### GET `/api/boxes/:id` — admin

```json
{
  "id": 1, "name": "Caixa 1", "mqttTopic": "caixacorreio/caixa1",
  "online": true, "weight": 1027, "doorOpen": false, "hasParcel": true,
  "lastSeenAt": "2026-12-29T19:22:05.905Z"
}
```

`weight` em gramas; `hasParcel` diz se a caixa tem uma encomenda lá dentro.

**Erros:** `403` · `404`

### GET `/api/boxes/:id/events` — admin

Últimos 50 eventos e alertas enviados pela caixa, do mais recente para o mais antigo.

```json
[
  { "id": 25, "type": "evento", "message": "encomenda_entregue", "createdAt": "2026-12-29T21:51:20.651Z", "reservationId": 5, "client": "Ana Silva" },
  { "id": 22, "type": "alerta", "message": "codigo_errado", "createdAt": "2026-12-29T20:10:02.112Z", "reservationId": null, "client": null }
]
```

**Erros:** `403` · `404`

---

### GET `/api/reservations`

Lista de reservas (objeto reserva), da data mais recente para a mais antiga.
Um cliente recebe só as suas; o admin recebe todas.

### POST `/api/reservations`

Reserva uma caixa para um dia.

**Corpo**

| Campo | Regras |
| :--- | :--- |
| `boxId` | obrigatório, número inteiro (não texto) |
| `date` | obrigatório, `AAAA-MM-DD`, entre hoje e daqui a 30 dias |

```bash
curl -X POST http://localhost:3000/api/reservations \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"boxId":1,"date":"2027-01-09"}'
```

**201** — objeto reserva com `status: "agendada"` e o `code` para abrir a caixa.

**Erros:** `400` dados inválidos ou dia fora do intervalo · `404` caixa não encontrada · `409` a caixa já está reservada nesse dia

### GET `/api/reservations/:id`

**200** — objeto reserva. **Erros:** `404` não existe ou é de outro cliente

### POST `/api/reservations/:id/cancel`

Cancela uma reserva **agendada**.

**200** — objeto reserva com `status: "cancelada"`.

**Erros:** `404` não existe ou é de outro cliente · `409` só podes cancelar uma reserva agendada

---

### GET `/api/users` — admin

```json
[{ "id": 2, "name": "Ana Silva", "email": "ana@ttc.example", "role": "cliente", "nfcTag": "04A25F1C", "reservations": 3 }]
```

`reservations` é o número de reservas do utilizador. Nunca são devolvidas passwords.

**Erros:** `403`

### PUT `/api/users/:id/nfc-tag` — admin

Associa uma tag NFC a um utilizador (substitui a que ele tinha).

**Corpo:** `nfcTag` (obrigatório), 8 ou 14 caracteres, algarismos e letras de A a F. As minúsculas são convertidas em maiúsculas.

```json
{ "nfcTag": "93B7E20A" }
```

**200** — o utilizador, no mesmo formato do registo.

**Erros:** `400` tag inválida · `403` · `404` utilizador não encontrado · `409` a tag já é de outro cliente

---

## WebSocket (tempo real)

Serve para o cliente saber **quando** uma reserva mudou, sem estar sempre a perguntar.
Os dados continuam a ser pedidos pela API REST.

**Ligação**

```
ws://localhost:3000/ws?token=<JWT>
```

O token é o mesmo do login. Se for inválido ou estiver expirado, a API fecha a ligação com o código
**4001** (`Token inválido ou expirado`).

**Mensagens enviadas pela API**

```json
{ "type": "reservation", "id": 6, "status": "entregue" }
```

É enviada sempre que uma reserva é criada ou muda de estado (ativa, entregue, concluída, expirada, cancelada).

| Quem recebe | |
| :--- | :--- |
| o dono da reserva | ✅ |
| os admins | ✅ |
| os outros clientes | ❌ |

O cliente não precisa de enviar mensagens. Ao receber um aviso, o habitual é voltar a pedir
`GET /api/reservations`.

**Exemplo em JavaScript (browser ou Node 22+)**

```js
const socket = new WebSocket(`ws://localhost:3000/ws?token=${token}`);
socket.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.type === 'reservation') console.log(`Reserva ${message.id}: ${message.status}`);
};
```

---

## MQTT (comunicação com as caixas)

Comunicação assíncrona entre a API e as caixas (ESP32), através do broker Mosquitto (porta 1883,
com utilizador e password). Não é para clientes externos; está aqui para completar a arquitetura.

| Tópico | Sentido | Conteúdo |
| :--- | :--- | :--- |
| `caixacorreio/<caixa>/online` | caixa → API | `1` ou `0` (mensagem retida; `0` é a "última vontade" se a caixa cair) |
| `caixacorreio/<caixa>/estado` | caixa → API | `{"peso": 1027, "encomenda": true, "porta": "trancada"}` |
| `caixacorreio/<caixa>/evento` | caixa → API | `encomenda_entregue`, `encomenda_levantada`, `reserva_iniciada`, ... |
| `caixacorreio/<caixa>/alerta` | caixa → API | `codigo_errado`, `bloqueio:<segundos>`, `tag_desconhecida:<uid>` |
| `caixacorreio/<caixa>/cmd` | API → caixa | `abrir_porta`, `reserva_inicio:{"codigo":"591038","tags":[...]}`, `reserva_fim` |

Os eventos e alertas ficam guardados e podem ser consultados em `GET /api/boxes/:id/events`.
