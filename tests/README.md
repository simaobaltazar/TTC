# Testes

## 1. API (Postman)

Coleção: `TTC API.postman_collection.json` (32 pedidos, 41 verificações).

| Pasta | O que testa |
| :--- | :--- |
| 1. Autenticação | registo, login, `/auth/me`, dados inválidos, email repetido, password errada, sem token e token inválido |
| 2. Reservas | criar, listar, ver, cancelar, dia ocupado, dia passado, data impossível, caixa inexistente e reservas de outro cliente |
| 3. Autorização | rotas só de admin (utilizadores, detalhe e eventos da caixa) e abrir a porta sem reserva em curso |

Os pedidos com **F** no nome são casos de falha (esperam 400, 401, 403, 404 ou 409).

**Como correr**

1. Arrancar a API com o seed aplicado (ver o README principal).
2. No Postman: **Import** → escolher o ficheiro da coleção.
3. Na coleção: **Run collection** → **Run**. Os pedidos têm de correr pela ordem, porque uns guardam
   variáveis (token, id da reserva, dia livre) que os seguintes usam.

Se a API não estiver em `http://localhost:3000`, muda a variável `baseUrl` da coleção.
Cada execução cria dois clientes novos (email com a data e hora), por isso pode ser repetida.

## 2. WebSocket (manual, no Postman)

1. Correr os pedidos A1 e A4 da coleção e copiar o valor da variável `token`.
2. **New** → **WebSocket** → URL `ws://localhost:3000/ws?token=<token>` → **Connect**.
3. Correr os pedidos R1, R2, R3 e R10.
4. Resultado esperado: aparecem duas mensagens, `{"type":"reservation","id":…,"status":"agendada"}`
   e depois `…"status":"cancelada"}`.
5. Com um token inválido, a ligação é fechada com o código `4001`.

## 3. Cliente independente (manual)

Com a API a correr, em `client/` (ver `client/README.md`):

| Passo | Resultado esperado |
| :--- | :--- |
| `npm start`, login com `ana@ttc.example` e uma password errada | `Erro: email ou password incorretos` e volta a pedir o login |
| Login com `ana@ttc.example` / `Cliente123!` | `Olá, Ana Silva (cliente).` e `(ligado aos avisos em tempo real)` |
| Opção `1` | lista só as reservas da Ana |
| Opção `2` e escolher um dia | `[aviso] A reserva #… passou a: Agendada` e o código para abrir a caixa |
| Opção `3` e escolher a reserva | `[aviso] … passou a: Cancelada` e `Reserva cancelada.` |
| Opção `0` | o programa termina |
| Desligar a API e voltar a correr `npm start` | `Não foi possível contactar a API em … Está a correr?` |

## Evidências

Guardar as capturas de ecrã em `tests/evidencias/`, com os nomes da tabela de testes do README principal
(`01-postman.png`, `02-websocket.png`, `03-cliente.png`, ...).
