# Projeto Aplicado: TTC Correio

**Identificação do grupo:** Simão Baltazar (Nº 240001316), [NOME] (Nº [NÚMERO]), [NOME] (Nº [NÚMERO])  
**Domínio:** Caixa de correio inteligente para encomendas

**Problema:** quem não está em casa durante o dia perde entregas. O **TTC Correio** é uma caixa de correio com fechadura eletrónica (ESP32) que só abre para quem tem um código válido nesse dia. A cliente reserva a caixa para o dia da entrega, dá o código de 6 dígitos ao estafeta e, quando a encomenda é deixada, vê logo no painel que chegou. Depois abre a porta a partir do site ou com o cartão NFC.

## Utilizadores

| Utilizador | O que pode fazer |
| :--- | :--- |
| Visitante | Criar conta e fazer login |
| Cliente | Ver a sua reserva do dia (estado e código), reservar um dia livre, cancelar reservas agendadas, ver as suas reservas e abrir a porta durante a reserva |
| Admin | Ver todas as reservas, os utilizadores, o estado e os eventos das caixas, e abrir qualquer caixa (pela API, ainda sem painel na Web) |
| Estafeta | Não usa o sistema, só marca na caixa o código que a cliente lhe deu |

**Regras de negócio:**

* Cada caixa só tem **uma reserva por dia**.
* Só se reserva entre **hoje e daqui a 30 dias**.
* Só se cancelam reservas **agendadas**.
* O estado muda sozinho: `agendada` → `ativa` (no dia) → `entregue` (encomenda na caixa) → `concluida` (levantada). Se o dia passar sem encomenda fica `expirada`.
* Um cliente só vê as suas reservas, e só o dono vê o código.
* Só se abre a porta com uma reserva `ativa` ou `entregue` nessa caixa.

## Arquitetura

```
Frontend (React) ──REST + WebSocket──►                    ──Prisma──► PostgreSQL
                                         API (Express)
Cliente terminal ──REST + WebSocket──►                    ──MQTT────► Mosquitto ◄──MQTT──► Caixa (ESP32)
```

| Comunicação | Entre | Para quê |
| :--- | :--- | :--- |
| REST | Frontend e cliente → API | Todas as operações (login, reservas, abrir porta) |
| WebSocket | API → Frontend e cliente | Avisar em tempo real quando uma reserva muda de estado, por exemplo quando a encomenda é entregue |
| MQTT (assíncrono) | API ↔ Caixa | A caixa envia o estado, os eventos e os alertas, e a API envia os comandos (abrir porta, código da reserva) |

**Percurso de um pedido** (criar uma reserva):

```
NewReservation.jsx → api.js (POST /api/reservations com o token)
→ routes/reservations.js (auth + validação com Zod)
→ services/reservationService.js (regras e código aleatório)
→ Prisma → PostgreSQL
→ resposta 201 + aviso por WebSocket
```

## Tecnologias e versões

| Parte | Tecnologias |
| :--- | :--- |
| Frontend | React 19, Vite 8, React Router 6.30, CSS simples |
| API | Node.js v24.21.0, Express 5, Zod 3, jsonwebtoken 9, bcryptjs 3, express-rate-limit 8, ws 8, mqtt 5 |
| Base de dados | PostgreSQL 16 (Docker) e Prisma 6 |
| MQTT | Mosquitto 2 (Docker) |
| Caixa | ESP32 (Arduino), com teclado, LCD, leitor NFC, balança e fechadura |
| Cliente | Node.js (sem dependências) |
| Testes | Postman |

## Instalação

1. Clone o repositório:

   ```bash
   git clone https://github.com/simaobaltazar/TTC.git
   cd TTC
   ```

2. Instale as dependências e crie os ficheiros `.env` a partir dos exemplos:

   ```bash
   cd backend
   npm install
   cp .env.example .env

   cd ../frontend
   npm install
   cp .env.example .env

   cd ../client
   cp .env.example .env
   ```

3. No `backend/.env`, troque a password nos dois sítios (`POSTGRES_PASSWORD` e `DATABASE_URL`) e cole no `JWT_SECRET` um segredo gerado com:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

4. Crie os dois utilizadores do Mosquitto (cada comando pede uma password, e a do `api` vai para o `MQTT_PASSWORD` do `.env`):

   ```bash
   cd backend
   docker compose run --rm mosquitto mosquitto_passwd -c /mosquitto/config/passwd caixa
   docker compose run --rm mosquitto mosquitto_passwd /mosquitto/config/passwd api
   ```

   O `mosquitto/passwd` não vai para o GitHub, e sem ele o Mosquitto não arranca.

## Ordem de arranque (BD → API → Frontend → Cliente)

Cada passo num terminal próprio:

1. **Base de dados e Mosquitto** (com o Docker Desktop aberto):

   ```bash
   cd backend
   docker compose up -d
   npx prisma migrate deploy
   npm run db:seed
   ```

2. **API**:

   ```bash
   cd backend
   npm start
   ```

   Fica disponível em [http://localhost:3000](http://localhost:3000), com o WebSocket em `/ws`. Deve aparecer `[MQTT] À escuta`.

3. **Frontend**:

   ```bash
   cd frontend
   npm run dev
   ```

   Abra [http://localhost:5173](http://localhost:5173). O Vite passa os pedidos `/api` e `/ws` à API, por isso não é preciso CORS.

4. **Cliente independente**:

   ```bash
   cd client
   npm start
   ```

   Mais detalhes em [`client/README.md`](client/README.md).

5. **Caixa** (opcional): copiar o `firmware/caixa_correio/config.example.h` para `config.h`, preencher o Wi-Fi e o MQTT e carregar no ESP32. Sem a caixa funciona tudo menos abrir a porta (a API responde que a caixa está offline).

**Contas de demonstração** (criadas pelo seed):

| Papel | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@ttc.example` | `Admin123!` |
| Cliente | `ana@ttc.example` | `Cliente123!` |
| Cliente | `rui@ttc.example` | `Cliente123!` |

## Páginas

| Página | Endereço | O que faz |
| :--- | :--- | :--- |
| Entrar | `/login` | Login, guarda o token e segue para o painel |
| Criar conta | `/register` | Registo de um cliente novo, depois volta ao login |
| Painel | `/` | A minha reserva (dia, estado, código e "Abrir porta"), nova reserva (caixa e dia livre) e a lista das minhas reservas com "Cancelar" nas agendadas. Atualiza-se sozinho por WebSocket |

Sem login, qualquer endereço leva ao `/login`. O botão "Sair" apaga o token.

## Organização do código

```
backend/
├── server.js            ← arranca a API, o MQTT, o ciclo e o WebSocket
├── prisma/              ← schema, migrações e seed
└── src/
    ├── routes/          ← rotas da API
    ├── services/        ← regras de negócio e acesso aos dados (Prisma)
    ├── middleware/      ← auth (token e papéis), validação e erros
    ├── schemas/         ← validação com Zod
    ├── mqtt/            ← ligação ao Mosquitto e mensagens da caixa
    ├── websocket.js     ← avisos em tempo real
    └── scheduler.js     ← corre o ciclo das reservas a cada minuto

frontend/src/
├── api.js               ← todas as chamadas à API
├── session.js           ← guardar e apagar o token
├── App.jsx              ← rotas e login
├── utils.js             ← datas e estados
├── pages/               ← Login, Registo e Painel
└── components/          ← peças reutilizáveis tipo Lego

client/                  ← programa de terminal (api.js + index.js)
firmware/                ← código da caixa
tests/                   ← coleção Postman e evidências
```

| Componente | Função |
| :--- | :--- |
| `Header` | Barra vermelha com o emblema, o nome e o botão "Sair" |
| `FormField` | Campo de formulário com `<label>` e mensagem de erro |
| `MyReservation` | A reserva em curso, com o código e o botão "Abrir porta" |
| `NewReservation` | Escolher a caixa e um dia livre |
| `ReservationList` | Tabela das reservas, com o botão "Cancelar" |

## API

A documentação completa está em **[`API.md`](API.md)** (endpoints, parâmetros, respostas, erros, autenticação, WebSocket e MQTT).

| Método | Rota | Acesso |
| :--- | :--- | :--- |
| POST | `/api/auth/register`, `/api/auth/login` | Público |
| GET | `/api/auth/me` | Autenticado |
| GET | `/api/boxes`, `/api/boxes/:id/busy-days` | Autenticado |
| POST | `/api/boxes/:id/open` | Autenticado, com reserva em curso |
| GET | `/api/boxes/:id`, `/api/boxes/:id/events` | Admin |
| GET, POST | `/api/reservations` | Autenticado |
| GET | `/api/reservations/:id` | Dono ou admin |
| POST | `/api/reservations/:id/cancel` | Dono ou admin |
| GET | `/api/users` | Admin |
| WS | `/ws?token=<JWT>` | Autenticado |

## Modelo de dados

| Tabela | Campos principais | Relações e restrições |
| :--- | :--- | :--- |
| `users` | nome, email, password (hash), papel (`cliente`/`admin`), tag NFC | Email e tag únicos. Tem várias reservas |
| `boxes` | nome, tópico MQTT, online, peso, porta aberta, tem encomenda | Tópico único. Tem várias reservas e eventos |
| `reservations` | utilizador, caixa, código, dia, estado | Uma reserva em curso por caixa e por dia (índice único). Não se apaga um utilizador ou caixa com reservas |
| `events` | caixa, reserva, tipo (`evento`/`alerta`), mensagem | Guarda o que a caixa envia por MQTT |

## Segurança

* As passwords são guardadas com **bcrypt** e nunca saem da base de dados.
* O login devolve um **JWT** que dura 1 hora. O papel e o id vêm do token, nunca do pedido.
* As rotas de admin estão protegidas com `requireRole('admin')`.
* Um cliente só vê as suas reservas (as dos outros dão `404`).
* Todos os dados são validados com **Zod**, e campos a mais são recusados (não dá para se registar como admin).
* A mesma mensagem para email ou password errados, e no máximo 10 tentativas falhadas em 15 minutos.
* Os erros 500 não mostram detalhes internos.
* O MQTT tem utilizador e password, e os segredos ficam só no `.env`.

## Testes

Coleção Postman `tests/TTC API.postman_collection.json` (32 pedidos): no Postman, **Import** e depois **Run collection**, com a API a correr. O WebSocket e o cliente testam-se à mão, com os passos em [`tests/README.md`](tests/README.md). As capturas de ecrã estão em `tests/evidencias/`.

| Teste | Evidência |
| :--- | :--- |
| Coleção Postman (autenticação, reservas e autorização) | `01-postman.png` |
| WebSocket recebe os avisos de reservar e cancelar | `02-websocket.png` |
| Cliente de terminal: login, reservar, aviso e cancelar | `03-cliente.png` |
| Cliente de terminal com a API desligada | `04-cliente-api-desligada.png` |
| Painel do cliente no site | `05-painel.png` |
| Painel atualiza sozinho quando a reserva muda | `06-painel-tempo-real.png` |

## Limitações conhecidas

* O admin ainda não tem painel na Web, usa a API diretamente.
* Uma encomenda por levantar deixa a caixa ocupada, e a reserva seguinte nessa caixa não fica ativa até ser levantada.
* Se a API reiniciar, o painel só volta a receber avisos depois de atualizar a página.
* O token expira ao fim de 1 hora e é preciso voltar a fazer login.

## Distribuição do trabalho

| Elemento | Trabalho |
| :--- | :--- |
| Simão Baltazar | [O QUE FEZ] |
| [NOME] | [O QUE FEZ] |
| [NOME] | [O QUE FEZ] |

## Utilização de IA

* **Ferramenta:** Claude
* **Finalidade:** Planeamento, revisão e simplificação do código, explicação dos conceitos e ajuda na documentação.
* **Partes geradas:** As páginas do frontend (login, registo e painel), os WebSockets, o cliente de terminal, a coleção Postman, o `API.md` e este README foram gerados com ajuda da IA, e depois revistos, adaptados e testados por nós. A passagem de todas as consultas para o Prisma e a simplificação do ciclo das reservas também foram feitas com ajuda da IA.
