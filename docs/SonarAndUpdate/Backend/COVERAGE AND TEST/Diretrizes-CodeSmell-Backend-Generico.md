# Diretrizes para Ajuste de Issues e Code Smells — Backend (Genérico C# / .NET)

**Documento:** Guia operacional padronizado e reutilizável para qualidade estática e governança de código backend  
**Arquivo:** `Diretrizes-CodeSmell-Backend-Generico.md`  
**Escopo:** Soluções C# / .NET (APIs, bibliotecas de domínio, workers, SDKs, suítes de teste)  
**Ferramental de Referência:** SonarQube, SonarCloud, Roslyn Analyzers, .NET CLI  
**Data:** 2026-11-29  

---

## 1. Objetivo

Padronizar e orientar o processo de identificação, diagnóstico e remediação de **Code Smells**, **Bugs**, **Vulnerabilidades** e **Security Hotspots** apontados por analisadores estáticos de código (SonarQube, SonarCloud, Roslyn/dotnet format) em soluções C# / .NET, garantindo:

1. **Zero Regressão de Negócio:** Nenhuma refatoração para eliminação de Code Smell pode alterar o comportamento observável, regras de negócio ou contratos públicos de APIs (REST, gRPC, GraphQL).
2. **Manutenibilidade e Legibilidade:** Elevação contínua do índice de manutenibilidade (*Maintainability Rating A*), eliminando duplicações, complexidade ciclomática excessiva e acoplamentos espúrios.
3. **Segurança e Confiabilidade:** Eliminação de brechas de segurança (injeções, manipulação insegura de recursos, vazamento de memória/conexões) e bugs latentes (null dereferences, chamadas incorretas de async/await, loops infinitos).
4. **Governança Ética de Warnings:** Vedação da supressão indiscriminada de regras via `#pragma warning disable` ou `[SuppressMessage]` sem justificativa arquitetural formal documentada.

---

## 2. Taxonomia de Issues do Sonar em .NET

```mermaid
flowchart TD
    Issue[Issue SonarQube / SonarCloud] --> CS[Code Smell\n(Manutenibilidade / Débito Técnico)]
    Issue --> Bug[Bug\n(Confiabilidade / Erro Latente)]
    Issue --> Vuln[Vulnerabilidade\n(Segurança / Brecha Imediata)]
    Issue --> Hotspot[Security Hotspot\n(Revisão de Segurança Necessária)]

    CS --> S1[Complexidade Ciclomática / Tamanho de Método]
    CS --> S2[Parâmetros e Injeção Excessiva]
    CS --> S3[Nomenclatura e Código Morto]

    Bug --> B1[Null Pointer / Nullable Flow]
    Bug --> B2[Uso Incorreto de IDisposable / Async]
    Bug --> B3[Condições Booleanas Invariantes]

    Vuln --> V1[Injeção de SQL / Comandos]
    Vuln --> V2[Exposição de Informações Sensíveis]
    Vuln --> V3[Configurações Criptográficas Inseguras]
```

---

## 3. Catálogo das Regras Sonar C# Mais Comuns e Padrões de Correção

### 3.1 Manutenibilidade e Code Smells

| Regra Sonar | Descrição | Causa Típica | Solução Recomendada |
| ----------- | --------- | ------------ | ------------------- |
| **`csharpsquid:S107`** | *Methods should not have too many parameters* | Construtores ou métodos com > 7 parâmetros (DI Explosion) | Agrupar dependências em objetos agregadores (ex.: `DependenciesCollection`), factories ou usar *Parameter Object Pattern*. |
| **`csharpsquid:S112`** | *General exceptions should never be thrown* | Lançar `throw new Exception()` ou `throw new SystemException()` | Substituir por exceções especializadas (`ArgumentNullException`, `InvalidOperationException`, `BusinessException`, `NotFoundException`). |
| **`csharpsquid:S1135`** | *Track uses of "TODO" tags* | Comentários com `// TODO` esquecidos | Tratar o ponto pendente ou convertê-lo em issue no backlog do projeto, removendo o comentário solto. |
| **`csharpsquid:S1144`** / **`S1172`** | *Unused private types/methods/parameters* | Parâmetros ou métodos declarados que nunca são lidos/invocados | Remover membros privados não utilizados. Em interfaces, avaliar se o parâmetro é parte do contrato obrigatório. |
| **`csharpsquid:S3236`** | *Caller information attributes should be used* | Passar nome de método ou arquivo manualmente em loggers | Usar atributos `[CallerMemberName]`, `[CallerFilePath]`, `[CallerLineNumber]`. |
| **`csharpsquid:S3928`** | *Parameter names should be passed correctly in ArgumentException* | `new ArgumentNullException("mensagem")` em vez do nome do parâmetro | Usar `nameof(parametro)` como primeiro ou segundo argumento, ou usar `ArgumentNullException.ThrowIfNull(param)`. |
| **`csharpsquid:S125`** | *Sections of code should not be commented out* | Blocos de código antigo comentados no arquivo | Remover código comentado (o histórico está preservado no controle de versão Git). |
| **`csharpsquid:S3260`** | *Non-public types without subclasses should be sealed* | Classes internas/privadas abertas sem necessidade | Adicionar o modificador `sealed` para permitir otimizações de desvirtualização no compilador. |

---

### 3.2 Confiabilidade e Bugs

| Regra Sonar | Descrição | Causa Típica | Solução Recomendada |
| ----------- | --------- | ------------ | ------------------- |
| **`csharpsquid:S2259`** | *Null pointers should not be dereferenced* | Acessar membros de um objeto que pode ser nulo sem checagem prévia | Utilizar pattern matching (`if (obj is not null)`), guard clauses (`ArgumentNullException.ThrowIfNull`) ou operador Elvis (`obj?.Property`). |
| **`csharpsquid:S2583`** | *Conditionally executed code should be reachable* | Condições booleanas redundantes que sempre avaliam para `true` ou `false` | Simplificar a expressão lógica eliminando checagens duplicadas ou variáveis de estado que nunca mudam. |
| **`csharpsquid:S2953`** / **`S3881`** | *Methods named "Dispose" should implement IDisposable* | Classes com método `Dispose` sem implementar formalmente o padrão IDisposable | Implementar a interface `IDisposable` (e opcionalmente `IAsyncDisposable`), implementando o padrão `Dispose(bool disposing)`. |
| **`csharpsquid:S4457`** | *Parameter validation in async/iterator methods* | Validar argumentos dentro do state machine assíncrono | Dividir o método: método público síncrono para validação de argumentos + método privado local `async` para execução. |
| **`csharpsquid:S2933`** | *Fields that are only assigned in the constructor should be "readonly"* | Campos atribuídos apenas no construtor sem modificador `readonly` | Adicionar o modificador `readonly` ao campo privado. |

---

### 3.3 Segurança e Vulnerabilidades

| Regra Sonar | Descrição | Causa Típica | Solução Recomendada |
| ----------- | --------- | ------------ | ------------------- |
| **`csharpsquid:S2077`** | *Formatting SQL queries is security-sensitive* | Concatenação direta de strings em comandos SQL (`$"SELECT * FROM Users WHERE Id = {id}"`) | Utilizar consultas parametrizadas com EF Core (`FromSqlInterpolated`), Dapper (`new { Id = id }`) ou `SqlParameter`. |
| **`csharpsquid:S5144`** | *Server-Side Request Forgery (SSRF)* | Construir URLs HTTP para `HttpClient` a partir de inputs de usuário não validados | Validar e sanitizar URLs contra uma lista de permissões (*allowlist*) de hosts/domínios aceitos. |
| **`csharpsquid:S4502`** | *CSRF protection should not be disabled* | Desabilitar `[ValidateAntiForgeryToken]` ou `[IgnoreAntiforgeryToken]` em endpoints state-changing | Manter proteção CSRF ativa ou usar autenticação baseada em Bearer Tokens não associada a cookies em APIs stateless. |
| **`csharpsquid:S3330`** | *HttpOnly flag should be set for sensitive cookies* | Cookies de autenticação/sessão gerados sem `HttpOnly = true` | Configurar explicitamente `CookieOptions.HttpOnly = true` e `Secure = true`. |

---

### 3.4 Padrões de Qualidade em Testes Automatizados (NUnit 4 e AwesomeAssertions)

| Regra / Analisador | Descrição | Causa Típica | Solução Recomendada |
| ------------------ | --------- | ------------ | ------------------- |
| **NUnit 4 `EnterMultipleScope`** | *Consider using Assert.EnterMultipleScope statement instead of Assert.Multiple/Assert.MultipleAsync* | Uso do bloco legado `Assert.Multiple(() => { ... })` do NUnit 3 | Substituir por `using var scope = Assert.EnterMultipleScope();` no início do bloco de asserções, permitindo escopo descartável idiomático C# 8+. |
| **NUnit Multi-Assert Consecutivos** | *Call independent Assert statements from inside an Assert.EnterMultipleScope or Assert.Multiple* | Múltiplas asserções independentes sequenciais fora de um escopo múltiplo | Envolver as asserções independentes em um escopo `using var scope = Assert.EnterMultipleScope();` para garantir coleta completa de falhas sem interrupção antecipada. |
| **AwesomeAssertions Genérico** | *Prefer generic overload TypeAssertions.Be<TExpected>() instead of TypeAssertions.Be(System.Type)* | Uso de `.Should().Be(typeof(T))` | Substituir pela forma genérica `.Should().Be<T>()`. |
| **Alocação de Array Constante em Asserções** | *Prefer 'static readonly' fields over constant array arguments if called repeatedly* | Passar `new[] { ... }` repetidamente em asserções | Declarar campo privado `private static readonly T[] ExpectedItems = [...];` na classe de teste. |
| **Nullable / Guard em async** | Validação tardia de parâmetros em métodos `async` | Guard clauses dentro do state machine | Extrair validação síncrona no método público e delegar a um método privado `async`. |

---

## 4. Fluxo Operacional de Saneamento Passo a Passo

```mermaid
flowchart TD
    P1[1. Extração de Relatório Sonar / Roslyn] --> P2[2. Triagem e Priorização\n(Vulnerabilidades > Bugs > Code Smells)]
    P2 --> P3[3. Diagnóstico e Causa Raiz]
    P3 --> P4[4. Aplicação da Refatoração Limpa]
    P4 --> P5[5. Validação Local de Build e Testes]
    P5 --> P6{Passou com 0 erros e 100% testes?}
    P6 -- Não --> P3
    P6 -- Sim --> P7[6. Reanálise Sonar e Emissão de Evidências]
```

### 4.1 Comandos de Diagnóstico e Validação

```powershell
# 1. Compilação Release determinística com análise de código ativa
dotnet build <Solucao>.sln -c Release /p:TreatWarningsAsErrors=false

# 2. Execução de formatador automático de código .NET
dotnet format <Solucao>.sln --verify-no-changes --verbosity diagnostic

# 3. Execução de toda a suíte de testes automatizados
dotnet test <Solucao>.sln -c Release --no-build

# 4. Execução de testes com cobertura para validação de não-regressão
dotnet test <Solucao>.sln -c Release /p:CollectCoverage=true /p:CoverletOutputFormat=opencover
```

---

## 5. Checklist de Qualidade Obrigatório

- [ ] **Compilação Limpa**: `dotnet build -c Release` conclui com 0 erros e 0 warnings novos.
- [ ] **100% de Testes Verdes**: Todos os projetos de teste da solução passam sem quebras (`dotnet test`).
- [ ] **Preservação de Assinaturas Públicas**: Nenhuma alteração em interfaces públicas, DTOs de API ou contratos de integração.
- [ ] **Zero Supressões Não Justificadas**: Nenhum `#pragma warning disable` adicionado sem comentário explicativo e aprovação técnica.
- [ ] **Registro de Evidências**: Relação de arquivos alterados, regras Sonar resolvidas e status do Quality Gate.

---

## 6. Template de Registro de Evidências

Ao finalizar o lote de correções, documentar no relatório de entrega:

```text
================================================================================
RELATÓRIO DE SANEAMENTO DE CODE SMELLS (BACKEND)
================================================================================
Data: AAAA-MM-DD
Solução: <NomeSolucao>.sln

1. Sumário de Issues Resolvidas:
   - Vulnerabilidades / Segurança: 0 pendentes
   - Bugs Latentes: 0 pendentes
   - Code Smells de Manutenibilidade: N corrigidos

2. Principais Regras Saneadas:
   - S107 (Parameter count): Refatorado via DependencyCollection em X classes
   - S112 (Generic exceptions): Substituído por exceções de domínio
   - S2259 (Null dereference): Adicionadas guard clauses e pattern matching
   - S3260 (Private sealed): Seladas N classes internas

3. Validação:
   - Build Release: 0 erros / 0 warnings
   - Testes Automatizados: N / N aprovados (100%)
================================================================================
```
