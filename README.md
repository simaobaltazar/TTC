# TTC Correio

Caixa de correio inteligente para receber encomendas quando não está ninguém em casa.

## Problema

Quem não está em casa durante o dia perde entregas: a encomenda volta para trás ou fica à porta.
O **TTC Correio** é uma caixa de correio com fechadura eletrónica, controlada por um ESP32, que só abre
para quem tem um código válido nesse dia.

1. A cliente reserva a caixa para o dia em que espera a encomenda e recebe um **código de 6 dígitos**.
2. Dá o código ao estafeta, que o marca no teclado da caixa e deixa lá a encomenda.
3. A caixa avisa a API (por MQTT) e a cliente vê logo no painel que a encomenda chegou (por WebSocket).
4. Quando chega a casa, abre a porta a partir do site (ou com o cartão NFC) e levanta a encomenda.

## Tipos de utilizador e funcionalidades

| Utilizador | O que pode fazer |
| :--- | :--- |
| **Visitante** | Criar conta e fazer login |
| **Cliente** | Ver a sua reserva do dia (estado e código), reservar uma caixa num dia livre (até 30 dias), cancelar reservas agendadas, ver o histórico das suas reservas, abrir a porta da caixa durante a sua reserva e receber avisos em tempo real quando o estado da reserva muda |
| **Admin** | Tudo o que a API permite: ver todas as reservas, listar utilizadores, ver o estado das caixas (online, porta, peso, encomenda) e os eventos e alertas, e abrir qualquer caixa. Faz estas tarefas através da API, por exemplo com o cliente de terminal ou o Postman; ainda não tem um painel na interface Web |
| **Estafeta** | Não usa o sistema: só marca na caixa o código que a cliente lhe deu |

**Regras de negócio**

- Uma caixa só pode ter **uma reserva por dia** (garantido por um índice único na base de dados).
- Só se reserva **entre hoje e daqui a 30 dias**.
- Só se cancelam reservas **agendadas**.
- O ciclo de vida é automático: `agendada` → `ativa` (no próprio dia) → `entregue` (encomenda na caixa)
  → `concluida` (levantada). Uma reserva cujo dia passou sem encomenda fica `expirada`.
- Um cliente só vê e altera as suas reservas; só o dono vê o código de entrega.
- Só se abre a porta com uma reserva `ativa` ou `entregue` nessa caixa.

## Arquitetura

```
 ┌──────────────────┐   REST + WebSocket   ┌─────────────────────────┐   Prisma (ORM)   ┌──────────────┐
 │ Frontend (React) │ ───────────────────► │                         │ ───────────────► │  PostgreSQL  │
 │  localhost:5173  │ ◄─────── avisos ──── │      API (Express)      │                  │  porta 5433  │
 └──────────────────┘                      │     localhost:3000      │                  └──────────────┘
 ┌──────────────────┐   REST + WebSocket   │                         │
 │ Cliente terminal │ ───────────────────► │  rotas → services → BD  │
 │   (Node, CLI)    │ ◄─────── avisos ──── │  ciclo das reservas     │
 └──────────────────┘                      └────────────┬────────────┘
                                                         │ MQTT (assíncrono)
                                                ┌────────┴────────┐        MQTT       ┌──────────────┐
                                                │    Mosquitto    │ ◄───────────────► │ Caixa (ESP32)│
                                                │    porta 1883   │                   └──────────────┘
                                                └─────────────────┘
```

| Componente | Pasta | Função |
| :--- | :--- | :--- |
| Interface Web | `frontend/` | Login, registo e painel do cliente |
| API | `backend/` | Regras de negócio, autenticação, autorização e acesso aos dados |
| Base de dados | `backend/prisma/` | PostgreSQL, com o schema, as migrações e o seed do Prisma |
| Broker MQTT | `backend/mosquitto/` | Mosquitto, com utilizador e password |
| Caixa | `firmware/` | ESP32 com teclado, LCD, leitor NFC, balança e fechadura |
| Cliente independente | `client/` | Programa de terminal que usa a API (ver `client/README.md`) |
| Testes | `tests/` | Coleção Postman e testes manuais (ver `tests/README.md`) |

**Percurso de um pedido** (por exemplo, criar uma reserva):

```
NewReservation.jsx (React) → api.js: POST /api/reservations com o token
  → routes/reservations.js: middleware auth (lê o token) + validate (Zod)
  → services/reservationService.js: regras (intervalo de datas, código aleatório)
  → Prisma → tabela reservations (o índice único impede dois no mesmo dia)
  → resposta 201 + aviso WebSocket ao dono e aos admins
```

**Comunicação**

| Técnica | Entre | Para quê |
| :--- | :--- | :--- |
| REST/HTTP/JSON | interface, cliente ↔ API | Interface principal: todas as operações |
| **WebSocket** | API → interface, cliente | A API avisa em tempo real quando uma reserva muda de estado (por exemplo, "encomenda entregue"), sem o cliente ter de perguntar sempre |
| **MQTT** (assíncrono) | API ↔ caixa | A caixa envia o estado, os eventos e os alertas; a API envia comandos (abrir porta, código da reserva). Funciona mesmo com a caixa a ligar e desligar |

## Tecnologias

| Área | Tecnologia | Versão |
| :--- | :--- | :--- |
| Runtime | Node.js | 22.9 ou mais recente (testado com 24) |
| API | Express | 5.3 |
| ORM | Prisma | 6.19 |
| Base de dados | PostgreSQL (Docker) | 16 |
| Autenticação | jsonwebtoken (JWT) + bcryptjs | 9.0 / 3.0 |
| Validação | Zod | 3.25 |
| Limite de tentativas | express-rate-limit | 8.7 |
| MQTT | Mosquitto (Docker) + mqtt.js | 2.0 / 5.18 |
| WebSocket | ws | 8.23 |
| Interface | React + React Router + Vite | 19.3 / 6.30 / 8.4 |
| Caixa | ESP32 (Arduino): PubSubClient, MFRC522, HX711, Keypad, LiquidCrystal_I2C | — |
| Testes | Postman | — |

## Pré-requisitos

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (para o PostgreSQL e o Mosquitto)
- [Node.js](https://nodejs.org/) 22.9 ou mais recente
- [Postman](https://www.postman.com/downloads/) (para os testes)
- Opcional: a caixa (ESP32) e o Arduino IDE

## Instalação e execução

São precisos **3 terminais**: API, frontend e cliente.

### 1. API, base de dados e Mosquitto

Dentro de `backend/`:

1. Copiar o `.env.example` para `.env` e trocar a password nos dois sítios
   (`POSTGRES_PASSWORD` e `DATABASE_URL`).
2. Gerar um segredo e colá-lo no `JWT_SECRET` do `.env`:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   É com ele que a API assina os tokens do login. Sem `JWT_SECRET`, `DATABASE_URL` e as variáveis
   do MQTT, a API não arranca.
3. Criar os dois utilizadores do Mosquitto (`caixa` e `api`). Cada comando pede uma password;
   a do `api` vai para o `MQTT_PASSWORD` do `.env`:

   ```bash
   docker compose run --rm mosquitto mosquitto_passwd -c /mosquitto/config/passwd caixa
   docker compose run --rm mosquitto mosquitto_passwd /mosquitto/config/passwd api
   ```

   O ficheiro `mosquitto/passwd` não vai para o GitHub, e sem ele o Mosquitto não arranca.
4. Arrancar a base de dados e o Mosquitto, instalar as dependências, aplicar as migrações
   e correr o seed:

   ```bash
   docker compose up -d
   npm install
   npx prisma migrate dev
   npm run db:seed
   ```

5. Arrancar a API em `http://localhost:3000`:

   ```bash
   npm start
   ```

   Deve aparecer `API em http://localhost:3000 (WebSocket em /ws)` e `[MQTT] À escuta`.

### 2. Interface Web

Dentro de `frontend/`:

```bash
cp .env.example .env
npm install
npm run dev
```

Abrir `http://localhost:5173`. O Vite reencaminha os pedidos `/api` e `/ws` para a API
(o endereço está no `VITE_API_URL` do `.env`).

### 3. Cliente independente

Dentro de `client/`:

```bash
cp .env.example .env
npm start
```

Mais detalhes em [`client/README.md`](client/README.md).

### 4. Caixa (opcional)

Em `firmware/caixa_correio/`, copiar o `config.example.h` para `config.h`, preencher a rede Wi-Fi e o
endereço e a password do utilizador `caixa` do Mosquitto, e carregar no ESP32 com o Arduino IDE.
Sem a caixa, tudo funciona exceto abrir a porta (a API responde `503`, caixa offline).

### Desligar

`Ctrl + C` em cada terminal e `docker compose down` em `backend/`. Os dados ficam guardados no volume
do PostgreSQL e continuam lá na próxima vez.

## Dados de demonstração

O `npm run db:seed` cria (e pode ser corrido mais do que uma vez):

| Papel | Email | Password |
| :--- | :--- | :--- |
| admin | `admin@ttc.example` | `Admin123!` |
| cliente | `ana@ttc.example` | `Cliente123!` |
| cliente | `rui@ttc.example` | `Cliente123!` |

E a caixa **Caixa 1** (tópico MQTT `caixacorreio/caixa1`). São credenciais só para testes locais.

## API

A documentação completa (endpoints, parâmetros, respostas, erros, autenticação, WebSocket e MQTT)
está em **[`API.md`](API.md)**.

| Método | Rota | Acesso |
| :--- | :--- | :--- |
| POST | `/api/auth/register`, `/api/auth/login` | público |
| GET | `/api/auth/me` | autenticado |
| GET | `/api/boxes`, `/api/boxes/:id/busy-days` | autenticado |
| POST | `/api/boxes/:id/open` | autenticado (com reserva em curso) |
| GET | `/api/boxes/:id`, `/api/boxes/:id/events` | admin |
| GET, POST | `/api/reservations` | autenticado |
| GET | `/api/reservations/:id` | autenticado (dono ou admin) |
| POST | `/api/reservations/:id/cancel` | autenticado (dono ou admin) |
| GET | `/api/users` | admin |
| WS | `/ws?token=<JWT>` | autenticado |

## Modelo de dados

```
users 1 ──── * reservations * ──── 1 boxes
                     │ 1                │ 1
                     │                  │
                     * ── events ── *───┘
```

| Entidade | Atributos principais | Restrições |
| :--- | :--- | :--- |
| **users** | `id`, `name`, `email`, `password_hash`, `role` (`cliente`/`admin`), `nfc_tag`, `created_at` | `email` e `nfc_tag` únicos |
| **boxes** | `id`, `name`, `mqtt_topic`, `online`, `weight`, `door_open`, `has_parcel`, `last_seen_at` | `mqtt_topic` único |
| **reservations** | `id`, `user_id`, `box_id`, `code`, `reserved_on`, `status`, `created_at` | uma reserva em curso (`agendada`, `ativa`, `entregue`) por caixa e por dia (índice único parcial); não se apaga um utilizador ou uma caixa com reservas |
| **events** | `id`, `box_id`, `reservation_id`, `type` (`evento`/`alerta`), `message`, `created_at` | se a reserva for apagada, o evento fica sem reserva |

O schema está em `backend/prisma/schema.prisma` e as alterações em `backend/prisma/migrations/`.

## Segurança

- **Autenticação:** login com email e password; as passwords são guardadas com **bcrypt**. A API devolve
  um **JWT** assinado com o `JWT_SECRET` (HS256), válido durante 1 hora.
- **Autorização no backend:** o middleware `auth` lê o token em cada pedido e `requireRole('admin')`
  protege as rotas de admin. O id e o papel vêm sempre do token, nunca do corpo do pedido.
- **Propriedade dos dados:** as consultas de reservas filtram pelo dono; pedir a reserva de outro cliente
  devolve `404`. Só o dono vê o código de entrega.
- **Validação:** todos os dados recebidos são validados com **Zod** (formato, obrigatoriedade, limites);
  campos a mais são recusados (por exemplo, não é possível registar-se como admin).
- **Dados sensíveis:** a `password_hash` nunca sai da base de dados (o Prisma esconde-a por defeito);
  os erros 500 respondem só `Erro inesperado`, sem detalhes internos.
- **Login:** a mesma mensagem para email ou password errados (não revela se o email existe) e no máximo
  10 tentativas falhadas em 15 minutos.
- **Outros:** corpo dos pedidos limitado a 10 kB; MQTT com utilizador e password; segredos só no `.env`
  (que não vai para o GitHub), com um `.env.example` sem valores reais.

## Testes

A coleção Postman `tests/TTC API.postman_collection.json` tem 32 pedidos e 41 verificações: fluxos de
sucesso, dados inválidos, autenticação, autorização e acesso a dados de outro cliente.

1. Arrancar a API com o seed aplicado.
2. No Postman: **Import** → a coleção → **Run collection**.

O WebSocket e o cliente independente são testados à mão, com os passos e os resultados esperados
em [`tests/README.md`](tests/README.md), onde estão também as evidências.

## Limitações conhecidas

- O admin ainda não tem painel na interface Web; usa a API diretamente.
- Uma encomenda por levantar mantém a caixa ocupada: a reserva seguinte nessa caixa não passa a ativa
  enquanto a anterior estiver `entregue`.
- Se a API reiniciar, o painel só volta a receber avisos em tempo real depois de atualizar a página.
- O token vai no endereço do WebSocket (`?token=`), porque o browser não permite cabeçalhos nessa ligação.
- O token expira ao fim de 1 hora e não há renovação automática: é preciso voltar a fazer login.

## Grupo

| Nome | Número | Trabalho |
| :--- | :--- | :--- |
| Simão Baltazar | [NÚMERO] | [O QUE FEZ] |
| [NOME] | [NÚMERO] | [O QUE FEZ] |
| [NOME] | [NÚMERO] | [O QUE FEZ] |

## Utilização de ferramentas de IA

Foi utilizado o **Claude** (Anthropic), através do Claude Code, como assistente de programação.

| Finalidade | Contributo |
| :--- | :--- |
| Interface Web | Proposta de layouts, páginas de login, registo e painel do cliente em React |
| Revisão e simplificação | Revisão da API, passagem de todas as consultas para o Prisma e simplificação do ciclo das reservas e do cliente MQTT |
| WebSockets | Avisos em tempo real das mudanças de estado das reservas |
| Cliente independente | Programa de terminal em Node |
| Testes | Coleção Postman e passos dos testes manuais |
| Documentação | `API.md` e este README |

O grupo definiu o problema, os requisitos e o desenho da solução, decidiu o que aceitar ou alterar nas
sugestões, e reviu e testou todo o código e documentação entregues. O grupo assume a responsabilidade
por todo o trabalho e consegue explicá-lo.
