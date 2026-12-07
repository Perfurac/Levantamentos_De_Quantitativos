# Desenvolvido com React + Vite + Banco de Dados (FireBase)

## Monitor de Cotações Realizadas

Sistema para registrar, acompanhar e consultar cotações já enviadas ou concluídas, centralizando o histórico e facilitando o acompanhamento de status.

## Funcionalidades

- **Registro de cotações:** Armazena informações principais de cada cotação realizada (cliente, responsável, data, escopo/serviço e status).
- **Acompanhamento e filtros:** Permite localizar cotações por período, status ou cliente e consultar visões consolidadas (diária, mensal ou anual).
- **Controle de status:** Diferencia cotações em andamento, enviadas, aprovadas ou encerradas para evitar retrabalho e perdas de acompanhamento.

## Como funciona

1. **Entrada de dados:** As cotações realizadas são lançadas no sistema com seus respectivos atributos e datas.
2. **Organização e consulta:** Os registros ficam estruturados para consulta rápida e acompanhamento do fluxo comercial/técnico.
3. **Atualização de status:** Conforme o retorno ou avanço da negociação, o status da cotação é atualizado no sistema.

## Estrutura do projeto

- `src/` — Código-fonte da aplicação e componentes de interface.
- `public/` — Arquivos estáticos e ícones.
- `README.md` — Documentação geral do sistema.

## Como executar localmente

1. Instale as dependências:
   ```bash
   npm install


