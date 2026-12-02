# Contribuir

Abra uma issue com o comportamento observado e o esperado. Use dados fictícios. Não anexe receitas, documentos de saúde, capturas com informações pessoais ou backups reais.

Crie uma branch para sua alteração. Mantenha as regras de programação em `src/domain.ts`. Alterações em horários, registros ou backup devem ter testes que verifiquem o comportamento esperado.

Antes de enviar:

```sh
npm test
npm run build
npm run test:e2e
```

Não acrescente rastreadores ou transmissão de dados de medicamentos sem discussão prévia. Recomendações clínicas estão fora do objetivo do projeto.
