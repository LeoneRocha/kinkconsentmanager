export type ExportFormat = 'png' | 'jpeg' | 'pdf' | 'print' | 'json' | 'csv' | 'xlsx';

export type ExportSummaryLayout = 'modern' | 'classic';

/** Desfecho da entrega do arquivo quando ela não é imediata (compartilhamento no iOS/iPadOS). */
export type ExportDeliveryStatus = 'delivered' | 'cancelled' | 'failed' | 'unsupported';

export interface ExportResult {
  readonly format: ExportFormat;
  readonly filename: string;
  readonly success: boolean;
  readonly errorMessage?: string;
  /** Chave de i18n do erro; tem prioridade sobre `errorMessage`. */
  readonly errorKey?: string;
  /** Presente apenas quando a entrega ainda depende do sistema ou da pessoa; `success` indica só a geração. */
  readonly delivery?: Promise<ExportDeliveryStatus>;
}

export interface FlattenedChecklistRow {
  readonly groupId: string;
  readonly groupTitle: string;
  readonly itemId: string;
  readonly itemLabel: string;
  readonly isDualRole: boolean;
  readonly primaryRoleLabel: string;
  readonly secondaryRoleLabel?: string;
  readonly primaryValueLabel: string;
  readonly secondaryValueLabel?: string;
  readonly primaryColor?: string;
  readonly secondaryColor?: string;
  readonly selectedOptionsLabels: readonly string[];
  readonly customNote: string;
}

export interface ResolvedRolePairLabels {
  readonly primary: string;
  readonly secondary?: string;
  /** Frase que explica o lado, usada no Preenchimento Rápido. */
  readonly primaryPhrase?: string;
  readonly secondaryPhrase?: string;
  /** Legenda explicativa do papel exibida no hover e ao clicar no ícone. */
  readonly primaryTooltip?: string;
  readonly secondaryTooltip?: string;
}

export interface ResolvedProfileExportField {
  readonly label: string;
  readonly value: string;
}

export interface ResolvedProfileExportSection {
  readonly title: string;
  readonly sheetName: string;
  readonly fieldHeader: string;
  readonly valueHeader: string;
  readonly fields: readonly ResolvedProfileExportField[];
}

/** Textos das duas recusas ("Não se aplica" e "Prefiro não responder") e do bloco que as agrupa. */
export interface OptOutLabels {
  readonly notApplicable: string;
  readonly preferNot: string;
  readonly groupLabel: string;
  readonly exclusiveHint: string;
}

export interface ResolvedPreviewTexts {
  readonly title: string;
  readonly schemaVersionLabel: string;
  readonly generatedAtLabel: string;
  readonly generatedAtValue: string;
  /**
   * Nome público do dono na atribuição (DisplayName/Nick do perfil; fallback login).
   * Preenchido pela página de export/shared e repassado aos workers PDF/XLSX/CSV.
   */
  readonly owner?: string;
  /** Localized label shown before {@link owner}, e.g. "Checklist preenchido por". */
  readonly ownerLabel?: string;
  /** Nome localizado da edição do checklist ("Edição Mínima"/"Edição Completa"); ausente em edições sem nome público. */
  readonly editionLabel?: string;
  readonly notAnsweredLabel: string;
  readonly otherLabel: string;
  readonly optOutLabels: OptOutLabels;
  readonly scales: Readonly<Record<string, string>>;
  readonly roles: Readonly<Record<string, ResolvedRolePairLabels>>;
  readonly groups: Readonly<
    Record<string, { readonly title: string; readonly description?: string }>
  >;
  /**
   * Ordem dos grupos no idioma (`orderLanguage`) por ID do grupo, só dos que a definem.
   * Os workers não acessam o serviço de i18n: recebem os valores aqui. Sem entrada, vale o `order` do catálogo.
   */
  readonly groupOrders?: Readonly<Record<string, number>>;
  /** Idioma dos textos, usado na ordem alfabética das perguntas. Sem ele, vale o `order` do catálogo. */
  readonly locale?: string;
  readonly items: Readonly<Record<string, { readonly label: string; readonly tooltip?: string }>>;
  /** Sufixo do cabeçalho de uma categoria que continua na segunda coluna da Visualização Moderna. */
  readonly continuedSuffix?: string;
  readonly options: Readonly<Record<string, string>>;
  readonly profileSection?: ResolvedProfileExportSection | null;
}

export interface BuildResolvedPreviewTextsOptions {
  readonly owner?: string | null;
}
