import { ChecklistSchema } from '../models';
import { ChecklistOrderGroupType } from '../models/enums/checklist-order-group-type';
import { ChecklistVersionType } from '../models/enums/checklist-version-type';
import { buildGroup, buildSchema } from '../testing/checklist-schema.fixtures';
import {
  orderGroupedRowsForLanguage,
  resolveGroupOrder,
  sortGroupsForLanguage,
  sortSchemaGroupsForLanguage,
} from './group-order.helpers';

const GROUP_ALPHA = 'grp_alpha';
const GROUP_BRAVO = 'grp_bravo';
const GROUP_CHARLIE = 'grp_charlie';

function buildThreeGroups() {
  return [
    buildGroup({ id: GROUP_ALPHA, order: 1 }),
    buildGroup({ id: GROUP_BRAVO, order: 2 }),
    buildGroup({ id: GROUP_CHARLIE, order: 3 }),
  ];
}

describe('group-order.helpers', () => {
  describe('resolveGroupOrder', () => {
    // Cenário: o idioma define orderLanguage para o grupo.
    // Objetivo: o orderLanguage vale no lugar do order do catálogo.
    it('should prefer orderLanguage over order when it is a finite number', () => {
      // Arrange
      const [alpha] = buildThreeGroups();

      // Act
      const result = resolveGroupOrder(alpha, ChecklistVersionType.Minimal, { [GROUP_ALPHA]: 9 });

      // Assert
      expect(result).toBe(9);
    });

    // Cenário: o idioma não define orderLanguage, ou define valor inválido.
    // Objetivo: cai no order do catálogo.
    it('should fall back to order when orderLanguage is missing or not finite', () => {
      // Arrange / Act
      const [alpha] = buildThreeGroups();

      // Assert
      expect(resolveGroupOrder(alpha, ChecklistVersionType.Complete, undefined)).toBe(1);
      expect(resolveGroupOrder(alpha, ChecklistVersionType.Complete, {})).toBe(1);
      expect(
        resolveGroupOrder(alpha, ChecklistVersionType.Complete, { [GROUP_ALPHA]: Number.NaN }),
      ).toBe(1);
    });

    // Cenário: checklist gerado pelo usuário com orderLanguage definido no idioma.
    // Objetivo: UserCustom usa só o order.
    it('should ignore orderLanguage for UserCustom', () => {
      // Arrange
      const [alpha] = buildThreeGroups();

      // Act
      const result = resolveGroupOrder(alpha, ChecklistVersionType.UserCustom, {
        [GROUP_ALPHA]: 9,
      });

      // Assert
      expect(result).toBe(1);
    });

    // Cenário: ID do grupo coincide com chave do protótipo.
    // Objetivo: não ler propriedades herdadas.
    it('should not read inherited properties of the order map', () => {
      // Arrange / Act
      const group = buildGroup({ id: 'toString', order: 4 });

      // Assert
      expect(resolveGroupOrder(group, ChecklistVersionType.Minimal, {})).toBe(4);
    });
  });

  describe('sortGroupsForLanguage', () => {
    // Cenário: idioma inverte a ordem dos três grupos.
    // Objetivo: a lista sai na ordem do idioma, sem alterar a original.
    it('should sort by orderLanguage without mutating the source', () => {
      // Arrange
      const groups = buildThreeGroups();

      // Act
      const result = sortGroupsForLanguage(groups, ChecklistVersionType.Minimal, {
        [GROUP_ALPHA]: 3,
        [GROUP_BRAVO]: 2,
        [GROUP_CHARLIE]: 1,
      });

      // Assert
      expect(result.map((group) => group.id)).toEqual([GROUP_CHARLIE, GROUP_BRAVO, GROUP_ALPHA]);
      expect(groups.map((group) => group.id)).toEqual([GROUP_ALPHA, GROUP_BRAVO, GROUP_CHARLIE]);
    });

    // Cenário: só um grupo tem orderLanguage; os demais seguem o order.
    // Objetivo: mistura definido e não definido usando o mesmo eixo numérico.
    it('should mix groups with and without orderLanguage', () => {
      // Arrange / Act
      const result = sortGroupsForLanguage(buildThreeGroups(), ChecklistVersionType.Minimal, {
        [GROUP_ALPHA]: 5,
      });

      // Assert
      expect(result.map((group) => group.id)).toEqual([GROUP_BRAVO, GROUP_CHARLIE, GROUP_ALPHA]);
    });

    // Cenário: dois grupos com o mesmo orderLanguage.
    // Objetivo: desempate estável pelo order do catálogo.
    it('should break ties by catalog order', () => {
      // Arrange / Act
      const result = sortGroupsForLanguage(buildThreeGroups(), ChecklistVersionType.Minimal, {
        [GROUP_ALPHA]: 7,
        [GROUP_BRAVO]: 1,
        [GROUP_CHARLIE]: 1,
      });

      // Assert
      expect(result.map((group) => group.id)).toEqual([GROUP_BRAVO, GROUP_CHARLIE, GROUP_ALPHA]);
    });

    // Cenário: UserCustom com orderLanguage definido.
    // Objetivo: mantém a ordem recebida (order do catálogo).
    it('should keep the catalog order for UserCustom', () => {
      // Arrange / Act
      const result = sortGroupsForLanguage(buildThreeGroups(), ChecklistVersionType.UserCustom, {
        [GROUP_ALPHA]: 3,
        [GROUP_BRAVO]: 2,
        [GROUP_CHARLIE]: 1,
      });

      // Assert
      expect(result.map((group) => group.id)).toEqual([GROUP_ALPHA, GROUP_BRAVO, GROUP_CHARLIE]);
    });

    // Cenário: nenhum grupo com orderLanguage.
    // Objetivo: preserva a ordem em que o catálogo entregou os grupos.
    it('should preserve the input order when no group defines orderLanguage', () => {
      // Arrange
      const reversed = [...buildThreeGroups()].reverse();

      // Act
      const result = sortGroupsForLanguage(reversed, ChecklistVersionType.Minimal, {});

      // Assert
      expect(result.map((group) => group.id)).toEqual([GROUP_CHARLIE, GROUP_BRAVO, GROUP_ALPHA]);
    });
  });

  describe('orderGroup', () => {
    // Cenário: o único grupo de escolha é o último pelo order e pelo orderLanguage.
    // Objetivo: ele vem primeiro em toda edição; os de escala seguem a regra da edição entre si.
    it.each([
      [ChecklistVersionType.Minimal, [GROUP_CHARLIE, GROUP_BRAVO, GROUP_ALPHA]],
      [ChecklistVersionType.Complete, [GROUP_CHARLIE, GROUP_BRAVO, GROUP_ALPHA]],
      [ChecklistVersionType.TemplateCustom, [GROUP_CHARLIE, GROUP_BRAVO, GROUP_ALPHA]],
      [ChecklistVersionType.UserCustom, [GROUP_CHARLIE, GROUP_ALPHA, GROUP_BRAVO]],
    ])('should show choice groups before scale groups in version %s', (versionType, expected) => {
      // Arrange
      const [alpha, bravo, charlie] = buildThreeGroups();
      const groups = [
        { ...alpha, orderGroup: ChecklistOrderGroupType.ScaleChoice },
        { ...bravo, orderGroup: ChecklistOrderGroupType.ScaleChoice },
        { ...charlie, orderGroup: ChecklistOrderGroupType.MultipleChoice },
      ];

      // Act
      const result = sortGroupsForLanguage(groups, versionType, {
        [GROUP_ALPHA]: 2,
        [GROUP_BRAVO]: 1,
        [GROUP_CHARLIE]: 3,
      });

      // Assert
      expect(result.map((group) => group.id)).toEqual(expected);
    });
  });

  describe('sortSchemaGroupsForLanguage', () => {
    // Cenário: ordem do idioma igual à do catálogo.
    // Objetivo: devolve a mesma referência, sem invalidar dependentes.
    it('should return the same schema when the order does not change', () => {
      // Arrange
      const schema: ChecklistSchema = buildSchema({ groups: buildThreeGroups() });

      // Act
      const result = sortSchemaGroupsForLanguage(schema, { [GROUP_ALPHA]: 1 });

      // Assert
      expect(result).toBe(schema);
    });

    // Cenário: idioma reordena os grupos.
    // Objetivo: devolve novo schema com grupos reordenados e o resto intacto.
    it('should return a new schema with reordered groups', () => {
      // Arrange
      const schema: ChecklistSchema = buildSchema({ groups: buildThreeGroups() });

      // Act
      const result = sortSchemaGroupsForLanguage(schema, { [GROUP_ALPHA]: 10 });

      // Assert
      expect(result).not.toBe(schema);
      expect(result.groups.map((group) => group.id)).toEqual([
        GROUP_BRAVO,
        GROUP_CHARLIE,
        GROUP_ALPHA,
      ]);
      expect(result.scales).toBe(schema.scales);
    });
  });

  describe('orderGroupedRowsForLanguage', () => {
    const groupedRows = [
      { groupId: GROUP_ALPHA },
      { groupId: GROUP_BRAVO },
      { groupId: GROUP_CHARLIE },
    ];

    // Cenário: exportação com orderLanguage vindo no payload dos textos.
    // Objetivo: grupos agrupados saem na ordem do idioma.
    it('should reorder grouped rows by the language order', () => {
      // Arrange
      const schema = buildSchema({ groups: buildThreeGroups() });

      // Act
      const result = orderGroupedRowsForLanguage(groupedRows, schema, {
        [GROUP_ALPHA]: 3,
        [GROUP_CHARLIE]: 1,
      });

      // Assert
      expect(result.map((entry) => entry.groupId)).toEqual([
        GROUP_CHARLIE,
        GROUP_BRAVO,
        GROUP_ALPHA,
      ]);
    });

    // Cenário: sem schema ou com grupo fora do schema.
    // Objetivo: não reordena nem perde grupos.
    it('should keep the received order when the schema is missing or lacks a group', () => {
      // Arrange / Act
      const partialSchema = buildSchema({
        groups: [
          buildGroup({ id: GROUP_ALPHA, order: 1 }),
          buildGroup({ id: GROUP_BRAVO, order: 2 }),
        ],
      });

      // Assert
      expect(orderGroupedRowsForLanguage(groupedRows, undefined, { [GROUP_ALPHA]: 9 })).toBe(
        groupedRows,
      );
      expect(orderGroupedRowsForLanguage(groupedRows, partialSchema, { [GROUP_ALPHA]: 9 })).toBe(
        groupedRows,
      );
    });

    // Cenário: UserCustom no schema.
    // Objetivo: ignora o orderLanguage e mantém a ordem recebida.
    it('should keep the received order for UserCustom', () => {
      // Arrange
      const schema = buildSchema({
        versionType: ChecklistVersionType.UserCustom,
        groups: buildThreeGroups(),
      });

      // Act
      const result = orderGroupedRowsForLanguage(groupedRows, schema, { [GROUP_ALPHA]: 9 });

      // Assert
      expect(result.map((entry) => entry.groupId)).toEqual([
        GROUP_ALPHA,
        GROUP_BRAVO,
        GROUP_CHARLIE,
      ]);
    });
  });
});
