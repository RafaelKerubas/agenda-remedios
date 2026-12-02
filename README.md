# Agenda Remédios

Protótipo de agenda pessoal de medicamentos em português. Cadastre as informações da prescrição, acompanhe horários e registre doses ou ausência de sintomas.

O projeto nasceu de uma necessidade pessoal e foi refeito com dados fictícios para compartilhamento público.

**Versão 0.1 — protótipo para avaliação. Os avisos exigem página aberta e dispositivo acordado. Não utilize o aplicativo como única forma de lembrar medicamentos.**

## O que já funciona

- Cadastro com concentração e quantidade por uso em campos separados, via de administração e foto opcional.
- Intervalos em horas ou horários fixos, com início, data final e total de doses opcionais.
- Próximos horários em destaque e pendências de registro dos últimos sete dias.
- Uso conforme necessidade, condição de uso e limite opcional de utilizações em 24 horas.
- Registro de dose tomada, não tomada e ausência de sintomas.
- Histórico com filtros, correções e preservação do registro anterior em eventos de alteração.
- Exportação e importação de backup JSON validado antes de substituir a agenda.
- Avisos visuais, som e notificações quando autorizados pelo navegador.
- Adiamento do lembrete por dez minutos, sem mudar o horário previsto da dose.
- Demonstração fictícia em memória, separada da agenda pessoal.
- Interface responsiva, diálogos nativos, navegação por teclado e textos de estado.

## Executar no computador

Requer Node.js 22 ou superior.

```sh
npm ci
npm run dev
```

Abra o endereço exibido no terminal. Para testar a compilação estática:

```sh
npm run build
npm run preview
```

O projeto usa React, TypeScript e Vite. A versão pública é estática: não exige servidor de aplicação ou conta de usuário.

## Testes

```sh
npm test
npx playwright install chromium
npm run test:e2e
```

Os testes verificam intervalos, virada do dia, encerramento, duplicação, correções, limites eventuais, backup e fluxos em computador/celular. Não constituem validação clínica nem certificação de acessibilidade.

## Regras dos horários

Intervalos usam tempo decorrido a partir do primeiro horário cadastrado. Horários fixos seguem o calendário local. Um registro atrasado não desloca automaticamente os horários seguintes. Um horário passado significa ausência de confirmação, não comprovação de dose esquecida.

O total prescrito limita as ocorrências programadas. Marcar uma como não tomada não acrescenta uma dose ao final do tratamento. Para tratamentos já iniciados, informe as doses anteriores ao primeiro horário cadastrado, sem incluí-las novamente nos registros.

Uso eventual aparece em uma área própria, sem cobrança de dose obrigatória. Registrar ausência do sintoma não conta como dose e não modifica o último uso. O intervalo cumprido não é autorização clínica para tomar um medicamento. Utilizações fora do intervalo ou do limite de 24 horas podem ser registradas com confirmação para preservar algo que já aconteceu, sem orientar uma nova dose.

O painel mostra sete dias anteriores e dois futuros. Registros confirmados mais antigos permanecem no histórico. Não são gerados sons em sequência para pendências antigas.

Mudanças de programação ou retomadas criam uma nova revisão a partir da alteração. Os registros confirmados e a configuração anterior são preservados. Pendências não registradas da configuração antiga não são transferidas à nova rodada. Fases diferentes de tratamento são configuradas manualmente.

O adiamento de lembrete vale apenas nesta sessão. Recarregar a página remove o adiamento, sem apagar os registros. As ocorrências continuam com o horário previsto original.

Se o fuso horário mudar, o aplicativo suspende avisos até o usuário revisar e confirmar o novo fuso. Horários fixos serão apresentados no calendário local atual; intervalos preservam o tempo decorrido. Em mudanças de horário de verão, confira horários que possam se repetir ou deixar de existir no relógio local.

## Dados e privacidade

Medicamentos, fotos e histórico ficam em **IndexedDB no próprio navegador e na mesma origem**. Não há conta, rastreador, servidor de dados ou sincronização entre dispositivos. A hospedagem recebe as requisições normais dos arquivos estáticos, sem o conteúdo dos medicamentos.

Limpar os dados do navegador, trocar de dispositivo ou mudar o endereço da aplicação pode tornar a agenda indisponível. Não use navegação privada para preservar registros. Exporte backups. O arquivo exportado contém informações pessoais de saúde: proteja-o.

Fotos aceitas: PNG, JPEG ou WebP até 2 MB. A agenda tem limite total de 25 MB, compatível com a importação de backup. Em navegadores com Web Locks, apenas uma aba pode escrever na agenda por vez; as demais ficam em leitura até serem recarregadas após fechar a primeira.

O aplicativo não recomenda tratamentos, não calcula doses, não verifica interações medicamentosas e não orienta compensações por atraso.

## Avisos

Ative som e notificações com o botão de configuração. O navegador pode impedir notificações ou limitar execução em segundo plano. Fechar a página, suspender o dispositivo ou encerrar o navegador interrompe os avisos. Após reabrir, ative o som novamente. O aplicativo não oferece notificações push com a página fechada.

## Publicar com GitHub Pages

1. Em **Settings → Pages → Build and deployment**, selecione **GitHub Actions**.
2. Na aba **Actions**, abra **Pages** e use **Run workflow**.
3. Aguarde os testes, a compilação e a publicação.

O workflow envia apenas `dist/`. A configuração usa caminhos relativos para funcionar em um subdiretório do GitHub Pages.

## Organização do código

| Arquivo                  | Responsabilidade                               |
| ------------------------ | ---------------------------------------------- |
| `src/domain.ts`          | Modelos, validação, programação e registros    |
| `src/storage.ts`         | Persistência transacional em IndexedDB         |
| `src/MedicationForm.tsx` | Cadastro e revisão antes de salvar             |
| `src/Dialog.tsx`         | Diálogo nativo com foco e tecla Escape         |
| `src/main.tsx`           | Agenda, tratamentos, histórico e configurações |
| `src/style.css`          | Interface responsiva                           |
| `tests/`                 | Regras e fluxos no navegador                   |

Veja [ESCOPO.md](ESCOPO.md) para as decisões e próximas etapas. Para contribuir, consulte [CONTRIBUTING.md](CONTRIBUTING.md).

Licença MIT. Autor: Rafael Kerubas.
