# Changelog

Registro cronológico das mudanças relevantes da plataforma **Agentes Posológicos**. Cada entrada é gerada automaticamente pelo workflow `doc-oracle-sync` a cada push relevante para `main` (veja [.github/workflows/doc-oracle-sync.yml](.github/workflows/doc-oracle-sync.yml)), com a data em que a mudança foi detectada.

Este arquivo é o histórico bruto das mudanças. A documentação voltada ao usuário fica em `src/data/docSections.tsx` (renderizada em `/docs` e `/documentacao`); o conhecimento do agente Oráculo fica embutido em `supabase/functions/agent-chat/index.ts`. O mesmo workflow mantém o Oráculo sincronizado com as mudanças registradas aqui.

<!-- Novas entradas são inseridas abaixo desta linha pelo workflow automático. Não edite manualmente o marcador. -->
<!-- ENTRADAS_AUTOMATICAS -->

## 2026-12-19

- Aprimoramento da skill de risco cardiovascular e interações (lote 9): checagem obrigatória de pares específicos (anticoagulantes, antiagregantes, estatinas com inibidores de CYP3A4) e ajustes de validação de seções e relatórios.
- Ajuste na Escala de Naranjo (ferramenta de skill): perguntas não respondidas passam a contar como desconhecido (0 ponto) em vez de bloquear o fluxo, gerando avisos informativos.


## 2026-07-26 — Início do changelog automático

- Criado o changelog automático e o workflow `doc-oracle-sync`, que passa a documentar toda mudança relevante enviada para `main` e a manter o prompt do Oráculo (agente de suporte) sincronizado com o estado real do sistema.
