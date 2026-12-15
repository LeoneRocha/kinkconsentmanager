# Melhoria futura: senhas dos usuários de seed no repositório

**Status:** ⬜ risco aceito, melhoria futura
**Origem:** decisão do usuário em 15/12/2026, durante o registro da PEND-10 (`docs/Features/ChecklistDinamicoPreparacao/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`).
**Pendência relacionada:** PEND-10.

## Contexto

As senhas dos usuários de seed (administrador e `user.kink`) estão em texto no repositório. Elas aparecem em comentários de `backend/Core/KinkConsentManager.Core/Infrastructure/DataSeed/UserKinkMockData.cs` e nos testes `UserKinkDataSeederTests.cs` e `SeedUsersLoginIntegrationTests.cs`.

O seed é aplicado por migração EF (`HasData`). A migração `20261215040915_UpdateUserKinkSeedPasswordHash` troca o hash do `user.kink`. Se essa migração for aplicada em produção, o usuário `user.kink` terá uma senha conhecida por quem tem acesso ao repositório.

## Decisão (15/12/2026)

O usuário aceitou o risco e manteve como está. São contas de QA e de testes. Uma alternativa será pensada no futuro.

## Risco aceito

Quem tem acesso ao repositório consegue entrar em produção como administrador ou como `user.kink`.

## Alternativas futuras

1. **Tirar a senha do código:** os testes passam a ler a senha de variável de ambiente, user-secrets ou secret da CI. Esforço: médio, pois exige ajustar os testes e configurar os secrets em cada ambiente. Impacto: a senha deixa de estar no repositório, mas cada ambiente de teste precisa de configuração.
2. **Seed de usuários só em Development, fora da migração:** o seeder é condicionado ao ambiente e o `HasData` sai da migração. Esforço: médio a alto, pois exige ajustar migração e testes. Impacto: produção deixa de ter contas de teste, mas bancos já migrados precisam de tratamento específico.
3. **Trocar a senha manualmente em produção após cada migração de seed:** procedimento operacional. Esforço: baixo. Impacto: reduz a janela de risco, mas depende de disciplina e não remove a senha do repositório.
