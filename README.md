# demo — Agente conversacional (NestJS + Angular + Anthropic)

Agente de chat com a API da Anthropic, especializado em legislação trabalhista.
Cada sessão mantém o próprio contexto. Respostas em streaming token-a-token.

## Estrutura

```
demo/
├── backend/      # NestJS (porta 3000)
│   ├── src/chat/   # módulo do chat
│   └── knowledge/  # fontes de verdade (.md/.txt) — leis trabalhistas
└── frontend/     # Angular 20 (porta 4200)
```

## Como rodar

### 1. Backend

```bash
cd backend
cp .env.example .env
# edite .env e coloque sua ANTHROPIC_API_KEY
npm run start:dev
```

API em `http://localhost:3000`.

### 2. Frontend

```bash
cd frontend
npm start
```

UI em `http://localhost:4200`.

## API

| Método | Rota                          | O que faz                         |
| ------ | ----------------------------- | --------------------------------- |
| POST   | `/sessions`                   | cria sessão                       |
| GET    | `/sessions`                   | lista sessões                     |
| GET    | `/sessions/:id`               | retorna sessão + histórico        |
| DELETE | `/sessions/:id`               | apaga sessão                      |
| POST   | `/sessions/:id/messages`      | envia mensagem (responde via SSE) |

Body do `POST /sessions/:id/messages`:
```json
{ "message": "qual o prazo de aviso prévio?" }
```

Resposta como `text/event-stream` com eventos:
- `{ "type": "token", "text": "..." }` — chunk da resposta
- `{ "type": "done" }` — fim
- `{ "type": "error", "message": "..." }` — erro

## Fontes de verdade

Arquivos em `backend/knowledge/*.md` ou `*.txt` são lidos no boot e injetados no
system prompt com **prompt caching** da Anthropic (custo ~10% após o primeiro
hit). Adicione/edite arquivos e reinicie o backend.

## Persistência

Sessões ficam **em memória** (perdidas ao reiniciar). Para persistir, troque
`SessionsService` por uma implementação com SQLite/Postgres.

## Configuração

Em `backend/.env`:

| Variável               | Default                | Descrição                  |
| ---------------------- | ---------------------- | -------------------------- |
| `ANTHROPIC_API_KEY`    | —                      | obrigatório                |
| `ANTHROPIC_MODEL`      | `claude-sonnet-4-6`    | modelo a usar              |
| `ANTHROPIC_MAX_TOKENS` | `1024`                 | tokens máx por resposta    |
| `PORT`                 | `3000`                 | porta do backend           |
| `CORS_ORIGIN`          | `http://localhost:4200`| origem permitida           |
