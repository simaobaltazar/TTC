# TTC Correio

Caixa de correio inteligente para receber encomendas. Um ESP32 controla a caixa
e comunica por MQTT com uma API.

| Pasta | Conteúdo |
| :--- | :--- |
| `firmware/` | Código Arduino da caixa |
| `backend/` | API e base de dados |
| `frontend/` | Interface web |
| `tests/` | Testes |

## Arrancar a base de dados

1. Em `backend/`, copiar o `.env.example` para `.env` e trocar a password.
2. Correr `docker compose up -d`.
