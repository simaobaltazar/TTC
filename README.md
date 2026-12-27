# TTC Correio

Caixa de correio inteligente para receber encomendas. Um ESP32 controla a caixa
e comunica por MQTT com uma API.

| Pasta | Conteúdo |
| :--- | :--- |
| `firmware/` | Código Arduino da caixa |
| `backend/` | API e base de dados |
| `frontend/` | Interface web |
| `tests/` | Testes |

## Arrancar o projeto

Precisas do Docker Desktop e do Node.js. Dentro de `backend/`:

1. Copiar o `.env.example` para `.env` e trocar a password nos dois sítios
   (`POSTGRES_PASSWORD` e `DATABASE_URL`).
2. Gerar um segredo e colá-lo no `JWT_SECRET` do `.env`:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   É com ele que a API assina os tokens do login. Sem `JWT_SECRET` ou
   `DATABASE_URL`, a API não arranca.
3. Criar os dois utilizadores do Mosquitto. Cada comando pede uma password:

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
