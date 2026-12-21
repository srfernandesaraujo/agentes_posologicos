# Changelog

Registro cronológico das mudanças relevantes da plataforma **Agentes Posológicos**. Cada entrada é gerada automaticamente pelo workflow `doc-oracle-sync` a cada push relevante para `main` (veja [.github/workflows/doc-oracle-sync.yml](.github/workflows/doc-oracle-sync.yml)), com a data em que a mudança foi detectada.

Este arquivo é o histórico bruto das mudanças. A documentação voltada ao usuário fica em `src/data/docSections.tsx` (renderizada em `/docs` e `/documentacao`); o conhecimento do agente Oráculo fica embutido em `supabase/functions/agent-chat/index.ts`. O mesmo workflow mantém o Oráculo sincronizado com as mudanças registradas aqui.

<!-- Novas entradas são inseridas abaixo desta linha pelo workflow automático. Não edite manualmente o marcador. -->
<!-- ENTRADAS_AUTOMATICAS -->

## 2026-12-21

- Adicionado o **Painel de Atendimento** no editor de agentes personalizados, permitindo que criadores de agentes visualizem estatísticas detalhadas de uso (perguntas por alunos em salas PIN, horários de pico, dias da semana) e análise temática por IA das dúvidas dos alunos.


## 2026-07-26 — Início do changelog automático

- Criado o changelog automático e o workflow `doc-oracle-sync`, que passa a documentar toda mudança relevante enviada para `main` e a manter o prompt do Oráculo (agente de suporte) sincronizado com o estado real do sistema.
