# Diretrizes para Testes Automatizados e Cobertura (Coverage) — Backend (Genérico C# / .NET)

**Documento:** Guia operacional padronizado e reutilizável para engenharia de testes e metas de cobertura backend  
**Arquivo:** `Diretrizes-Coverage-Backend-Generico.md`  
**Escopo:** Soluções C# / .NET (APIs, Domain, Services, Repositories, SDKs)  
**Ferramental de Referência:** NUnit, Moq, Bogus, AwesomeAssertions, Coverlet, Microsoft.AspNetCore.Mvc.Testing  
**Data:** 2026-11-29  

---

## 1. Objetivo

Padronizar a criação, refatoração e manutenção de testes automatizados (unitários e de integração) em soluções C# / .NET, assegurando:

1. **Meta de Cobertura Total (100% de Linhas e Ramos):** Garantir que toda a lógica de negócio, ramificações condicionais (`if`, `switch`, *pattern matching*, ternários), manipulação de exceções e fluxos de dados estejam cobertos por testes determinísticos.
2. **Independência e Reprodutibilidade:** Cada teste deve ser autocontido, isolado, idempotente e sem efeitos colaterais em execuções paralelas.
3. **Clareza e Legibilidade:** Estrutura declarativa e autoexplicativa baseada no padrão **Arrange / Act / Assert (AAA)**.
4. **Massa de Dados Realista e Dinâmica:** Utilização do **Bogus** para geração de dados sintéticos ricos e testes de valores limite (*boundary testing*).
5. **Simulação Precisa de Dependências:** Utilização de **Moq** para controle total de contratos, retornos, simulação de exceções e verificação de interações (`Verify`).

---

## 2. Padrões Obrigatórios de Escrita de Testes

### 2.1 Padrão de Nomenclatura dos Métodos (Inglês)
Todos os métodos de teste devem ser nomeados em inglês seguindo a convenção tripartite:
```text
NomeDoMetodo_CenarioSobTeste_ResultadoEsperado
```

**Exemplos Homologados:**
- `GetByIdAsync_WhenEntityExists_ReturnsMappedDto`
- `CreateAsync_WhenPayloadIsInvalid_ThrowsValidationException`
- `DeleteAsync_WhenEntityNotFound_ReturnsFalse`
- `ProcessBatch_WithMixedRecords_ProcessesValidAndLogsFailures`

---

### 2.2 Comentários de Contexto (Português)
Acima de cada método de teste, adicionar obrigatoriamente um bloco de comentário em português explicando o cenário e o objetivo do teste:

```csharp
// Cenário: Tentativa de recuperação de recurso inexistente na persistência.
// Objetivo: Garantir que o serviço lance EntityNotFoundException e não execute o mapeamento.
[Test]
public async Task GetByIdAsync_WhenEntityDoesNotExist_ThrowsEntityNotFoundException()
{
    // ...
}
```

---

### 2.3 Estrutura Arrange / Act / Assert (AAA)
O corpo de todo teste unitário deve ser explicitamente delimitado pelos marcadores:

```csharp
// Cenário: Criação de usuário com e-mail já existente no banco de dados.
// Objetivo: Validar que uma exceção de conflito seja lançada e o repositório não persista novos registros.
[Test]
public async Task CreateUserAsync_WhenEmailAlreadyExists_ThrowsBusinessConflictException()
{
    // Arrange
    var userDto = new Faker<CreateUserDto>()
        .RuleFor(u => u.Name, f => f.Person.FullName)
        .RuleFor(u => u.Email, f => f.Internet.Email())
        .Generate();

    _userRepositoryMock
        .Setup(r => r.ExistsByEmailAsync(userDto.Email, It.IsAny<CancellationToken>()))
        .ReturnsAsync(true);

    // Act
    Func<Task> act = async () => await _userService.CreateUserAsync(userDto, CancellationToken.None);

    // Assert
    await act.Should().ThrowAsync<BusinessConflictException>()
        .WithMessage("*já cadastrado*");

    _userRepositoryMock.Verify(r => r.InsertAsync(It.IsAny<UserEntity>(), It.IsAny<CancellationToken>()), Times.Never);
}
```

---

## 3. Guia de Ferramental e Boas Práticas

### 3.1 Geração de Dados com Bogus
- Evitar valores *hardcoded* estáticos (`"teste"`, `"12345"`), exceto quando o valor fixo é o próprio caso de teste (ex.: senha fraca para validação).
- Utilizar `Faker<T>` para criar entidades válidas, dados aleatórios consistentes e variações de limites (strings nulas, vazias, limites máximos de caracteres, datas no passado/futuro):

```csharp
private readonly Faker<AccountEntity> _accountFaker = new Faker<AccountEntity>()
    .RuleFor(a => a.Id, f => f.Random.Long(1, 10000))
    .RuleFor(a => a.AccountNumber, f => f.Finance.Account())
    .RuleFor(a => a.Balance, f => f.Finance.Amount(0, 100000))
    .RuleFor(a => a.IsActive, f => f.Random.Bool());
```

---

### 3.2 Simulação de Dependências com Moq
- Configurar retornos explícitos: `.ReturnsAsync(...)`, `.ThrowsAsync(...)`.
- Usar `It.IsAny<CancellationToken>()` para permitir cancelamentos limpos.
- Usar `.Verify(..., Times.Once)` ou `.Verify(..., Times.Never)` para assegurar que apenas os métodos esperados foram invocados.
- Em múltiplas asserções independentes, agrupar com NUnit 4 `EnterMultipleScope`:

```csharp
// Assert
using var scope = Assert.EnterMultipleScope();
result.Should().NotBeNull();
result.Id.Should().Be(expectedId);
result.Status.Should().Be(EntityStatus.Active);
```

---

### 3.3 Persistência em Testes de Integração
Preferir uma das estratégias homologadas, nesta ordem de simplicidade:

1. **EF Core InMemory** (ou SQLite in-memory) via `WebApplicationFactory` para testes HTTP ponta a ponta sem Docker.
2. **Mocks de repositório** (Moq) para testes unitários de serviços isolados.
3. **Testcontainers** (opcional) quando for necessário validar SQL específico do provider (PostgreSQL, etc.).

```csharp
// Exemplo: factory com DbContext InMemory
builder.ConfigureServices(services =>
{
    services.RemoveAll<DbContextOptions<AppDbContext>>();
    services.AddDbContext<AppDbContext>(options =>
        options.UseInMemoryDatabase($"TestDb-{Guid.NewGuid()}"));
});
```

---

## 4. Matriz de Cenários para Cobertura Total (100%)

Para cada método ou caso de uso, cobrir obrigatoriamente os 4 quadrantes:

```mermaid
quadrantChart
    title Quadrantes de Cobertura de Testes
    x-axis Casos de Sucesso --> Casos de Exceção
    y-axis Dados Típicos --> Dados Extremos / Limites
    Fluxo Principal (Happy Path): [0.25, 0.75]
    Fluxos Alternativos: [0.25, 0.25]
    Validação de Limites (Boundary): [0.75, 0.75]
    Tratamento de Erros e Exceções: [0.75, 0.25]
```

1. **Fluxo Principal (*Happy Path*):** Entrada válida, estado esperado, retorno com sucesso e mapeamento correto.
2. **Fluxos Alternativos:** Flags opcionais habilitadas/desabilitadas, buscas vazias, paginação, filtros múltiplos.
3. **Casos Limite (*Boundary Testing*):** Arrays vazios, valores nulos, strings com tamanho máximo permitido, números negativos, datas limítrofes.
4. **Erros e Exceções:** Falhas de validação, recursos não encontrados (404), timeouts, falhas de conectividade simuladas em dependências externas.

---

## 5. Roteiro Operacional de Execução e Coleta de Cobertura

```powershell
# 1. Compilar toda a solução em modo Release
dotnet build <Solucao>.sln -c Release

# 2. Executar toda a suíte de testes com coleta de cobertura via Coverlet / XPlat
dotnet test <Solucao>.sln -c Release --no-build `
  --collect:"XPlat Code Coverage" `
  -- DataCollectionRunSettings.DataCollectors.DataCollector.Configuration.Format=cobertura,opencover

# 3. Alternativa: Coverlet MSBuild
dotnet test <Solucao>.sln -c Release /p:CollectCoverage=true /p:CoverletOutputFormat=opencover /p:Threshold=95

# 4. Executar projeto de teste específico isoladamente
dotnet test <CaminhoProjetoTeste>.csproj -c Release /p:CollectCoverage=true /p:CoverletOutputFormat=opencover

# 5. Gerar relatório HTML de cobertura com ReportGenerator (se instalado)
reportgenerator -reports:**/coverage.opencover.xml -targetdir:./CoverageReport -reporttypes:Html
```

---

## 6. Checklist de Qualidade para Novos Testes

- [ ] Nome do método em inglês no padrão `Metodo_Cenario_Resultado`.
- [ ] Comentários em português `// Cenário:` e `// Objetivo:` presentes acima do método.
- [ ] Seções `// Arrange`, `// Act`, `// Assert` demarcadas no corpo do método.
- [ ] Dados dinâmicos gerados via Bogus quando apropriado (sem strings arbitrárias fixas desnecessárias).
- [ ] Mocks configurados com comportamentos e verificações (`Verify`).
- [ ] Asserções fluentes (`AwesomeAssertions`) e `Assert.EnterMultipleScope` quando houver mais de uma validação independente.
- [ ] 100% de cobertura de linhas e ramos no arquivo alvo.
- [ ] Execução rápida e determinística (sem dependência de ordem de execução ou estado compartilhado).
