# Agenda Remédios — versão 0.1

## Objetivo

Organizar a medicação de um adulto que controla o próprio tratamento. Uma pessoa por navegador, sem conta. O usuário transcreve a orientação recebida e registra o que aconteceu.

## Incluído

Cadastro manual, edição com revisão, fotos opcionais, intervalos e horários fixos, início e encerramento, uso eventual, registro de ausência de sintomas, histórico com correções, backup, demonstração fictícia e avisos enquanto o navegador permanece aberto.

Horários simultâneos aparecem juntos no destaque e têm confirmação individual. Registros atrasados preservam a programação. Dose não tomada não prolonga a prescrição automaticamente.

O cadastro separa concentração e quantidade por uso. Para medicamentos eventuais, o usuário informa a condição de uso e pode cadastrar um limite de utilizações em 24 horas. Registrar ausência do sintoma não altera a última dose.

Os dados ficam no navegador. O aplicativo tem exclusão individual de tratamentos e opção para apagar a agenda inteira, ambas com confirmação. A demonstração usa dados fictícios em memória e não substitui os dados pessoais.

## Limites deste protótipo

- Janela da agenda: sete dias anteriores e dois futuros; histórico confirmado preservado.
- Editar a programação cria uma nova revisão. Pendências antigas não confirmadas não são reapresentadas como doses novas.
- Fases de tratamento configuradas manualmente.
- Adiamento de lembretes apenas durante a sessão.
- Armazenamento total até 25 MB e fotos de até 2 MB.
- Alertas dependem da página aberta, permissões e dispositivo acordado.
- Testes automatizados não equivalem a validação clínica ou a uma auditoria formal de acessibilidade.

## Fora desta versão

Contas de usuário, sincronização, cuidadores e dependentes, leitura automática de receitas, sugestões de dose, verificação de interações, notificações push, controle de estoque, relatórios clínicos e integrações com serviços de saúde.

## Critérios de entrega

Cadastro sem editar código; revisão antes de ativar; persistência ao reabrir; horários após meia-noite; registros individuais; prevenção de duplicação; correções auditáveis; ausência de sintomas sem alterar a dose; backup validado; encerramento sem novos avisos; uso em computador e celular; repositório sem documentos ou dados de tratamento reais.

## Próximas etapas

1. Teste de uso com dados fictícios e coleta de dificuldades de cadastro.
2. Revisão de acessibilidade e apresentação dos horários por profissionais e usuários.
3. Melhorias na configuração de tratamentos com várias fases.
4. Avaliação de instalação offline e persistência dos lembretes.
5. Avaliação separada de sincronização e perfis de cuidadores.
