# Mini-Billing — contexto para o Claude

## O que é este projeto
Mini sistema de **billing de planos móveis** (catálogo → cliente → assinatura → uso → charging → fatura).
É o Projeto 1 do portfólio do André para uma vaga no **setor BSS da Ericsson (Inatel)**. O objetivo
não é só "funcionar": é mostrar **engenharia de software de verdade** (dependências, testes, CI/CD,
Docker, documentação, histórico de Git limpo).

## Como trabalhar comigo (André)
- Estou aprendendo. **Explique cada peça nova** (o que é, por que existe) em poucas linhas antes ou depois de criar.
- Passos pequenos: uma funcionalidade por vez, rodando e testada antes da próxima.
- Não gere o projeto inteiro de uma vez. Prefira: teste → código → rodar → commit.
- Respostas em português; **código, nomes, commits, README e docs em inglês**.
- Se algo que eu pedir contrariar as regras abaixo, avise antes de fazer.

## Estrutura (monorepo)
```
mini-billing/
├── frontend/   # React + TypeScript (TanStack Start), gerado no Lovable — usa bun
├── backend/    # Java 21 + Spring Boot 3 + Maven (a criar)
├── docs/       # adr/, user-stories.md
└── CLAUDE.md
```
O `frontend/` foi copiado do Lovable e **não sincroniza mais** com ele. O bloco "LOVABLE" do
`frontend/AGENTS.md` não vale mais; as "Project rules" de lá continuam valendo.

## Stack
- **Backend:** Java 21, Spring Boot 3 (Web, Data JPA, Validation, Actuator), Maven + Maven Wrapper,
  PostgreSQL, Flyway, springdoc-openapi (Swagger), JUnit 5 + Mockito + AssertJ, Testcontainers, JaCoCo.
- **Frontend:** React + TS, TanStack Start/Query, Tailwind + shadcn/ui, Vitest. Gerenciador: **bun**
  (`bun install`, `bun run dev`, `bun run test`). `npm install` falha neste projeto; não troque sem combinar.
- **Infra:** Docker + Docker Compose. CI: GitHub Actions (badge público) e um `Jenkinsfile` equivalente
  (Jenkins é o padrão do BSS e foi o usado na matéria C14).

## O contrato da API
`frontend/src/types/billing.ts` e as funções de `frontend/src/services/api.ts` **são o contrato**.
A API Java deve devolver exatamente esses campos. Endpoints planejados:

| Função do front | Endpoint |
|---|---|
| getPlans / createPlan | `GET` / `POST /api/plans` |
| getPlan / updatePlan | `GET` / `PUT /api/plans/{id}` |
| createPlanVersion | `POST /api/plans/{id}/versions` |
| getCustomers({search}) / createCustomer | `GET /api/customers?search=` / `POST /api/customers` |
| getCustomer | `GET /api/customers/{id}` |
| getSubscriptions({customerId}) / getSubscription | `GET /api/subscriptions?customerId=` / `GET /api/subscriptions/{id}` |
| getUsageEvents / getUsageSummary | `GET /api/subscriptions/{id}/usage-events` / `.../usage-summary` |
| registerUsage | `POST /api/usage-events` |
| getInvoices({status}) / getInvoice | `GET /api/invoices?status=` / `GET /api/invoices/{id}` |
| runBillingCycle | `POST /api/billing-runs` |
| getDashboardSummary | `GET /api/dashboard` |

IDs: UUID no Java (serializa como string, igual ao front). Ao ligar o front, `api.ts` troca o mock por
`fetch` mantendo as mesmas assinaturas. Os testes de `frontend/src/test/billing-api.test.ts` servem de
especificação das regras: porte essas regras para testes JUnit no backend.

## Regras de negócio (não podem quebrar)
1. **Dinheiro é `BigDecimal`**, nunca `double`. Escala 2, `RoundingMode.HALF_EVEN`, definido em um lugar só.
2. **Plano PUBLISHED é imutável.** Mudança = nova versão (cópia em DRAFT, `version + 1`).
3. **Franquia antes, excedente depois:** uso dentro da franquia custa zero; o que passar é cobrado pela tarifa do plano.
4. **Saldo pré-pago:** desconta o excedente; **saldo zerado bloqueia novo uso pago** (o mock atual NÃO bloqueia, só zera — corrigir no backend). Proteger com `@Version` (optimistic locking) + teste de concorrência.
5. **Bill run idempotente:** constraint única `(subscription_id, cycle)` no banco; rodar duas vezes gera uma fatura só.
6. **Imposto simulado e configurável** (`application.yml`), com cálculo explícito e testado. Não inventar alíquota "oficial".
7. **Anomalia:** fatura ≥ 3× a média das últimas faturas do cliente → `anomaly = true`.
8. Fatura: mensalidade + excedentes − desconto + imposto = total, centavo a centavo.

## Regras de engenharia
- Camadas: `Controller → Service → Repository`. **DTOs (records) na borda**, nunca expor `@Entity`.
- **Injeção de dependência pelo construtor** (facilita mock nos testes).
- Erros padronizados com **Problem Details (RFC 7807)** via `@RestControllerAdvice`.
- Schema só por **Flyway** (`V1__...sql`); `spring.jpa.hibernate.ddl-auto=validate`. Migration aplicada **nunca se edita**: correção é migration nova.
- **Segredos só por variável de ambiente.** Sem senha real com valor padrão no código; o default só pode existir no perfil `local`.
- Logs estruturados e `/actuator/health`.

## Testes
- Nome conta a história: `usageWithinAllowanceIsFree`, `publishedPlanCannotBeEdited`.
- Unitário: service com Mockito, sem Spring, rápido. Integração: `@SpringBootTest` + Testcontainers (PostgreSQL real, sem H2).
- **TDD nos cálculos de dinheiro** (rating e fatura): teste antes do código.
- Padrões da matéria C14: API Definition → Differential Test → **Exceptional Limit** (cenários negativos sempre) → Everything Working Together.
- Testes de limite exatos (franquia exatamente no limite, saldo exatamente zero, `>=` vs `>`).
- Sem testes "de soma": todo teste ligado a uma regra do domínio.

## Git e processo
- **Conventional Commits:** `feat:`, `fix:`, `test:`, `refactor:`, `docs:`, `ci:`, `build:`, `chore:`. Commits pequenos.
- Branch curta por funcionalidade (`feat/plans-api`), PR para `main`, merge no mesmo dia ou no seguinte. Nada de branch longa sem integrar.
- Cada PR: descrição, issue/história ligada, testes verdes.
- Nunca reescrever histórico já enviado (sem force push).

## Documentação que precisa existir
- `README.md` (EN, com versão PT): problema de negócio, arquitetura, como rodar (`docker compose up`), testes, Swagger, badge do CI.
- `docs/user-stories.md`: "As a <role>, I want <action> so that <benefit>" + critérios Given/When/Then + prioridade + status + link issue → PR → teste.
- `docs/adr/NNN-titulo.md`: contexto, decisão, consequências (ex.: 001 PostgreSQL vs Cassandra).
- README com seções **"AI usage"** (modelos, prompts reais, o que foi aceito/ajustado/descartado, o que foi feito à mão) e **"Refactorings"** (smell → refactoring → por quê → link do PR).

## Roadmap
- [x] 0. Monorepo: `git init`, `.gitignore` raiz, README inicial, primeiro commit, repositório no GitHub
- [x] 1. Frontend: corrigir lint (`bun run format`), renomear pacote para `mini-billing-frontend`
- [ ] 2. Backend base: Spring Initializr (Java 21, Maven), Docker Compose só com Postgres, Flyway V1, `/actuator/health`
- [ ] 3. Plans + Customers (CRUD, versionamento de plano, validação, Problem Details) com testes
- [ ] 4. Subscriptions + usage + rating + saldo pré-pago (TDD, concorrência)
- [ ] 5. Ligar o front: `api.ts` com fetch + CORS / proxy
- [ ] 6. Billing: bill run idempotente, fatura, anomalia, dashboard
- [ ] 7. Testcontainers, JaCoCo, Dockerfile multi-stage, Compose completo (front + back + db)
- [ ] 8. CI: GitHub Actions + Jenkinsfile (build → test + relatório → cobertura → imagem Docker)
- [ ] 9. Swagger, README final, ADRs, user stories, AI usage, Refactorings
