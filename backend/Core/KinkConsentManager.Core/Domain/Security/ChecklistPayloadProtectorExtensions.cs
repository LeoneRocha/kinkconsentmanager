using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Domain.Security;

/// <summary>Operações de proteção/leitura das respostas de <see cref="UserKinkCheclist"/> com o contexto canônico do checklist.</summary>
public static class ChecklistPayloadProtectorExtensions
{
    /// <summary>
    /// Protege o JSON plano no envelope, gerando <see cref="UserKinkCheclist.PayloadId"/> quando vazio e
    /// atualizando <c>AnswersJsonProtected</c>, <c>PayloadFormat</c> e <c>KekVersion</c>.
    /// </summary>
    /// <param name="protector">Protetor de payload do checklist.</param>
    /// <param name="entity">Checklist a atualizar.</param>
    /// <param name="plainAnswersJson">JSON plano das respostas.</param>
    public static void ProtectAnswers(this IChecklistPayloadProtector protector, UserKinkCheclist entity, string plainAnswersJson)
    {
        ArgumentNullException.ThrowIfNull(protector);
        ArgumentNullException.ThrowIfNull(entity);

        if (entity.PayloadId == Guid.Empty)
        {
            entity.PayloadId = Guid.NewGuid();
        }

        var context = BuildContext(entity);
        entity.AnswersJsonProtected = protector.ProtectEnvelope(plainAnswersJson, context, out var kekVersion);
        entity.PayloadFormat = KcmCryptoConventions.EnvelopePayloadFormat;
        entity.KekVersion = kekVersion;
    }

    /// <summary>Lê o JSON plano das respostas do checklist.</summary>
    /// <param name="protector">Protetor de payload do checklist.</param>
    /// <param name="entity">Checklist armazenado.</param>
    public static string ReadAnswers(this IChecklistPayloadProtector protector, UserKinkCheclist entity)
    {
        ArgumentNullException.ThrowIfNull(protector);
        ArgumentNullException.ThrowIfNull(entity);

        return protector.Unprotect(entity.AnswersJsonProtected, BuildContext(entity));
    }

    /// <summary>Monta o contexto canônico (tipo, <c>PayloadId</c> e usuário) usado como AAD do envelope.</summary>
    private static EnvelopeAadContext BuildContext(UserKinkCheclist entity) =>
        EnvelopeAadContext.Create(KcmCryptoConventions.ChecklistKind, entity.PayloadId, entity.UserKinkId);
}
