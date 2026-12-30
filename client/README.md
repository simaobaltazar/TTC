# Cliente de terminal TTC Correio

Programa independente da interface Web que usa a API do projeto:

- **REST** para fazer login, consultar e alterar reservas e abrir a porta da caixa;
- **WebSocket** para receber avisos em tempo real quando uma reserva muda de estado
  (por exemplo, quando o estafeta deixa a encomenda na caixa).

Não acede à base de dados nem reutiliza código do frontend.

## Requisitos

- Node.js 22.9 ou mais recente (usa o `fetch` e o `WebSocket` do próprio Node, sem dependências)
- A API a correr (ver o README principal)

## Configuração

```bash
cd client
cp .env.example .env
```

No `.env`, o `API_URL` é o endereço da API. Por defeito é `http://localhost:3000`.
Para usar a API noutro computador da rede local, troca `localhost` pelo IP desse computador.

## Execução

```bash
npm start
```

Credenciais de demonstração (criadas pelo seed da API):

| Utilizador | Email | Password |
| :--- | :--- | :--- |
| Cliente | `ana@ttc.example` | `Cliente123!` |
| Admin | `admin@ttc.example` | `Admin123!` |

## O que faz

```
1) Ver reservas  2) Nova reserva  3) Cancelar reserva  4) Abrir porta  0) Sair
```

| Opção | Pedido à API | Tipo |
| :--- | :--- | :--- |
| Login | `POST /api/auth/login` | — |
| Ver reservas | `GET /api/reservations` | consulta |
| Nova reserva | `GET /api/boxes`, `GET /api/boxes/:id/busy-days`, `POST /api/reservations` | alteração |
| Cancelar reserva | `POST /api/reservations/:id/cancel` | alteração |
| Abrir porta | `POST /api/boxes/:id/open` | ação |
| Avisos | `ws://<API>/ws?token=<JWT>` | tempo real |

As permissões são as da API: um cliente só vê e altera as suas reservas, o admin vê todas.

## Erros

- **API desligada:** mostra `Não foi possível contactar a API em ... Está a correr?` e termina.
- **Login errado:** mostra `email ou password incorretos` e pede outra vez.
- **Erros da API** (dia ocupado, caixa offline, sem permissão...): mostra a mensagem que a API devolve.
- **Sessão expirada** (o token dura 1 hora): pede login outra vez.
- **Ligação de tempo real perdida:** mostra um aviso; o resto do programa continua a funcionar.
