# Orchestration Guide (`orchestration.md`)

Este documento define como orquestrar sessões, subagentes, *git worktrees* e modelos neste repositório seguindo *Spec-Driven Development*.

---

## 1. Regras Inegociáveis de Execução

- **Higiene de contexto (< 140k tokens):** Toda sessão de implementação ou revisão deve operar dentro da zona limpa de contexto. Reinicie/limpe a sessão entre o planejamento e a implementação, e entre cada ticket.
- **Tamanho de entrega:** Cada ticket/PR deve conter no máximo **300 a 500 linhas de lógica** (desconsiderando testes, documentação e arquivos de configuração).
- **Aprovação antes da autonomia:** Nenhum agente executa alterações em massa sem apresentar e ter o plano aprovado antes (especialmente em áreas críticas que exijam *feature flag* ou plano de rollback).
- **Nunca trabalhar direto na `main`:** Toda execução paralela ou autônoma deve ocorrer em uma branch dedicada e, quando houver múltiplos agentes, em um **Git worktree** isolado.
- **Fatores rígidos de verificação:** Nenhuma tarefa é considerada concluída sem build, lint, checagem de tipos e suíte de testes passando.
- **Nunca criar branch com prefixo `codex`"**: Toda criação de branch ou delegação para agente deve ser criada com prefixo do objetivo da branch (exemplos: feat, refactor, fix) seguido de barra (`/`) e o titulo curto definindo o objetivo de forma clara da branch com as palavras separadas por hífen `-`. Exemplos de branchs: `refactor/migracao-endpoints-legado`, `fix/correcao-timezone-relatorios`, `feat/rbac`.

---

## 2. Roteamento de Modelos (Nível `Medium`)

Escolha o modelo conforme a complexidade da etapa (mantendo atenção ao limite de 272k tokens de entrada para evitar acréscimo de tarifa):

| Modelo | Quando usar no workflow |
| :--- | :--- |
| **GPT-6.3 Astra Medium** | Planejamento arquitetural crítico, decisões de domínio complexas, migrações grandes com suíte de testes, bugs/algoritmos difíceis e entradas multimodais (áudio/vídeo + código). |
| **GPT-6.2 Sol Medium** *(padrão)* | Dia a dia de engenharia: sessões de *grilling*, geração de specs/tickets (`/to-spec`, `/to-tickets`), implementação de features (`/implement`), TDD, refatoração e code review. |
| **GPT-6.1 Terra Medium** | Triagem em alto volume, tarefas rotineiras/repetitivas, automação de navegador/*computer use* e leitura visual de UI/*screenshots* na verificação de interface. |

---

## 3. Pipeline de Orquestração (Fases & Skills)

> **Atalho para bugs/ajustes triviais:** Correções pequenas e claras podem pular as fases 1 e 2 e ir direto para a execução (`/implement` ou `/task-to-pr`) + testes + revisão.

### Fase 0 — Setup do Repositório (1x por projeto)
- Rodar `/setup-matt-pocock-skills` para vincular o *issue tracker* (GitHub Issues, Linear, Jira ou Markdown local), labels de triagem e caminho dos documentos de domínio (`GLOSSARY.md` e ADRs).
- Manter atualizados: `AGENTS.md` (regras de código e comandos), `GLOSSARY.md` (vocabulário de domínio) e `REVIEW.md` (o que importa e o que ignorar no review).

### Fase 1 — Alinhamento e Design
- **Sabatina:** Executar `/grill-with-docs` (ou `/spec` se estiver usando Blueprint) para fechar todas as lacunas de requisitos, invariantes de sistema e limites do escopo, atualizando `GLOSSARY.md` e ADRs.
- **Prototipagem (opcional):** Acionar `prototype` apenas para features novas de UI/estado ou migrações complexas.

### Fase 2 — Especificação e Quebra em Tickets
*(Pule para a Fase 3 se a feature inteira couber confortavelmente em uma única sessão < 140k tokens.)*
1. Executar `/to-spec` para consolidar a entrevista em uma Spec publicada no *issue tracker*.
2. Executar `/to-tickets` para fatiar a Spec em *tracer-bullet tickets* verificáveis.
3. **Revisão humana de paralelismo:** Inspecionar os tickets gerados e reduzir dependências desnecessárias entre eles para destravar execução simultânea.

### Fase 3 — Execução e Paralelismo
Limpar a janela de contexto antes de iniciar. Escolher o modo conforme o escopo:

- **Modo Sequencial Controlado (recomendado para features médias/grandes):**
  - Rodar `/implement` para um ticket por vez (2 a 5 agentes em paralelo manualmente em *worktrees* distintos é o limite saudável para manter controle).
  - Limpar o contexto ao final de cada ticket.
- **Modo Orquestrado em Paralelo (recomendado para escopos menores e bem definidos):**
  - Rodar `/implement-spec` em uma branch de integração única. O orquestrador dispara subagentes implementadores em paralelo na fronteira pronta de tickets usando *git worktrees* isolados.
- **Disciplinas obrigatórias durante a implementação (model-invoked):**
  - `domain-modeling`: manter termos consistentes com `GLOSSARY.md`.
  - `codebase-design`: módulos profundos com interfaces simples e testáveis.
  - `tdd`: ciclo *red-green-refactor* por fatia vertical.
  - `diagnosing-bugs`: usar para falhas complexas ou regressões (reproduzir → minimizar → hipótese → instrumentar → corrigir → teste de regressão).

### Fase 4 — Verificação e Code Review em Camadas
1. **Camada 1 — Checks locais e CI:** Rodar formatador, lint, typecheck, build e testes completos (incluindo verificação de fluxo/navegador quando aplicável).
2. **Camada 2 — Code Review com contexto limpo:** O agente autor **não** revisa o próprio código. Disparar `code-review` (ou `/review`) em subagentes novos vendo apenas o `diff`, a Spec original e o `REVIEW.md` em dois eixos paralelos:
   - **Standards:** aderência ao `AGENTS.md`, `REVIEW.md` e *code smells*.
   - **Spec:** fidelidade aos requisitos e critérios de aceite da issue/spec.
3. **Teto de rodadas:** Limitar o loop automático entre autor e revisor a **no máximo 3 rodadas**. Se persistirem apontamentos, interromper e escalar para decisão humana.
4. **Classificação de risco e aprovação humana:**
   - *Baixo risco* (docs, feature interna atrás de *feature flag*): revisão automatizada + conferência rápida.
   - *Médio/Alto risco* (fluxos críticos de negócio, auth, pagamentos, infraestrutura): **aprovação humana obrigatória** (1 a 2 revisores). Aprovação de agente nunca substitui *ownership* humano.
5. **Abertura do PR:** Estruturar o PR com a skill `pr` (resumo visual, evidências antes/depois dos testes rodando e análise de risco de merge / reversibilidade).

### Fase 5 — Pós-Merge e Retroalimentação Contínua
- **Liberação segura:** Priorizar *feature flags* e *canary releases* para permitir rollback em minutos.
- **Retrospectiva (`/retro`):** Ao concluir uma entrega ou após incidentes/retrabalhos no review:
  - Erros recorrentes viram regra no `AGENTS.md`, check de lint ou skill.
  - Falsos positivos recorrentes viram exceção explícita no `REVIEW.md`.
  - Instruções obsoletas que enviesam o agente são removidas.

---

## 4. Contrato para Subagentes

Ao delegar qualquer ticket a um subagente, o orquestrador deve passar apenas:
1. O ID/conteúdo do **ticket específico** e o link da **Spec de origem**.
2. O caminho do **worktree** isolado onde ele deve atuar.
3. Os comandos de verificação do repositório (testes/lint/build).

*Proibido passar histórico longo de conversas anteriores para subagentes implementadores ou revisores.*