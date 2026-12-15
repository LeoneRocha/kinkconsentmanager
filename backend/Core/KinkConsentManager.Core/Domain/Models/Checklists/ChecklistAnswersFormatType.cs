namespace KinkConsentManager.Core.Domain.Models.Checklists;

/// <summary>Formato do <c>AnswersJson</c> detectado na leitura pelo <c>formatVersion</c> do conteúdo (a API sempre responde em v3).</summary>
public enum ChecklistAnswersFormatType
{
    /// <summary>v1: mapa plano chaveado por ID legado, sem <c>formatVersion</c>.</summary>
    Legacy = 1,

    /// <summary>v2: <c>formatVersion = 2</c>, mapa chaveado por <c>questionUid</c> com <c>legacyId</c>, UIDs de opção e enumeradores em string.</summary>
    Current = 2,

    /// <summary>v3: <c>formatVersion = 3</c>, mesma estrutura da v2 com enumeradores numéricos (valores congelados).</summary>
    Numeric = 3
}

/// <summary>Extensões de <see cref="ChecklistAnswersFormatType"/>.</summary>
public static class ChecklistAnswersFormatExtensions
{
    /// <summary>Indica se o formato é chaveado por <c>questionUid</c> (v2 ou v3), isto é, diferente do v1.</summary>
    /// <param name="format">Formato do <c>AnswersJson</c>.</param>
    public static bool IsKeyed(this ChecklistAnswersFormatType format) => format != ChecklistAnswersFormatType.Legacy;
}

/// <summary>Categoria da falha de formato ao ler um <c>AnswersJson</c>.</summary>
public enum ChecklistAnswersFormatErrorType
{
    /// <summary>O texto não é um JSON objeto válido.</summary>
    InvalidJson = 1,

    /// <summary>O <c>formatVersion</c> informado não é conhecido.</summary>
    UnknownFormatVersion = 2,

    /// <summary>A estrutura do documento v2 é inválida.</summary>
    InvalidStructure = 3,

    /// <summary>Chave ou UID de pergunta desconhecido no catálogo (somente v2, que é estrito).</summary>
    UnknownQuestionKey = 4,

    /// <summary>UID ou ID de opção desconhecido na pergunta (somente v2, que é estrito).</summary>
    UnknownOption = 5,

    /// <summary>A versão do schema informada não é suportada pelo catálogo.</summary>
    UnsupportedSchemaVersion = 6
}

/// <summary>
/// Falha tipada de formato do <c>AnswersJson</c>. A mensagem é fixa e nunca inclui conteúdo das respostas.
/// </summary>
public sealed class ChecklistAnswersFormatException : Exception
{
    /// <summary>Inicializa uma nova instância de <see cref="ChecklistAnswersFormatException"/>.</summary>
    /// <param name="error">Categoria da falha.</param>
    public ChecklistAnswersFormatException(ChecklistAnswersFormatErrorType error)
        : base($"Checklist answers format error: {error}.")
    {
        Error = error;
    }

    /// <summary>Categoria da falha.</summary>
    public ChecklistAnswersFormatErrorType Error { get; }
}
