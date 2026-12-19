-- Script genérico PostgreSQL para arrumar sequência (autoincremento) e índices.
-- A tabela e o modo entram por variável, no bloco abaixo. Altere só essas variáveis e execute o arquivo inteiro.
--
-- O editor do dashboard separa o script em cada ponto e vírgula.
-- Por isso o corpo da function e da procedure fica entre aspas simples, e não entre $$.
--
-- Modos:
--   repair     : alinha a sequência ao MAX da coluna, reconstrói índices e atualiza estatísticas.
--   resequence : renumera a chave em 1, 2, 3, ... pela ordem atual, atualiza FKs e depois faz o repair.
--
-- ATENCAO: nao use o modo resequence na tabela UserKinks. UserKinkAcceptedTermArchives.OriginalUserKinkId
-- nao tem FK e nao seria atualizada; o registro do aceite passaria a apontar para outra pessoa.
--
-- PostgreSQL 13 ou superior. Execute no banco da aplicação, fora do horário de uso.
-- REINDEX bloqueia escrita na tabela. Faça backup antes do modo resequence.
--
-- Variáveis:
--   kcm.table_name        nome exato da tabela, com as maiúsculas do banco.
--                         Exemplo: UserKinkAcceptedTerms.
--                         Use * somente com kcm.mode = repair para o schema inteiro.
--   kcm.mode              repair ou resequence.
--   kcm.schema_name       neste projeto as tabelas ficam em kink_consent.
--   kcm.id_column         padrão Id.
--   kcm.order_column      padrão Id. Usada só no resequence.
--   kcm.audit_table       vazio não atualiza auditoria.
--   kcm.audit_id_column   padrão EntityId.
--   kcm.audit_type_column padrão EntityType.
--   kcm.audit_type_like   filtro LIKE da auditoria, por exemplo %UserKink%.

CREATE OR REPLACE FUNCTION kcm_repair_identity_and_indexes(
    p_schema_name text,
    p_table_name text,
    p_id_column text
) RETURNS void
LANGUAGE plpgsql
AS '
DECLARE
    seq_name text;
    max_id bigint;
    qualified_table text;
BEGIN
    qualified_table := format(''%I.%I'', p_schema_name, p_table_name);
    seq_name := pg_get_serial_sequence(qualified_table, p_id_column);

    EXECUTE format(
        ''SELECT COALESCE(MAX(%I), 0) FROM %I.%I'',
        p_id_column,
        p_schema_name,
        p_table_name
    ) INTO max_id;

    IF seq_name IS NULL THEN
        RAISE NOTICE ''%.% coluna % não tem sequência. Índices serão reconstruídos mesmo assim.'',
            p_schema_name, p_table_name, p_id_column;
    ELSIF max_id = 0 THEN
        PERFORM setval(seq_name, 1, false);
        RAISE NOTICE ''Sequência % reiniciada. Próximo valor = 1.'', seq_name;
    ELSE
        PERFORM setval(seq_name, max_id, true);
        RAISE NOTICE ''Sequência % ajustada. Próximo valor = %.'', seq_name, max_id + 1;
    END IF;

    EXECUTE format(''REINDEX TABLE %I.%I'', p_schema_name, p_table_name);
    EXECUTE format(''ANALYZE %I.%I'', p_schema_name, p_table_name);
END;
';

CREATE OR REPLACE PROCEDURE kcm_repair_table_maintenance(
    p_table_name text,
    p_mode text DEFAULT 'repair',
    p_schema_name text DEFAULT 'public',
    p_id_column text DEFAULT 'Id',
    p_order_column text DEFAULT 'Id',
    p_audit_table text DEFAULT NULL,
    p_audit_id_column text DEFAULT 'EntityId',
    p_audit_type_column text DEFAULT 'EntityType',
    p_audit_type_like text DEFAULT NULL
)
LANGUAGE plpgsql
AS '
DECLARE
    target_table text;
    max_id bigint;
    row_count bigint;
    id_offset bigint;
    fk record;
    fk_count integer;
    orphan_count bigint;
    audit_table text;
BEGIN
    IF p_mode NOT IN (''repair'', ''resequence'') THEN
        RAISE EXCEPTION ''p_mode deve ser repair ou resequence.'';
    END IF;

    target_table := NULLIF(btrim(COALESCE(p_table_name, '''')), '''');
    IF target_table IS NULL THEN
        RAISE EXCEPTION ''Informe p_table_name com a tabela a ajustar. Use * somente para reparar o schema inteiro.'';
    END IF;

    IF p_mode = ''resequence'' AND target_table = ''*'' THEN
        RAISE EXCEPTION ''O modo resequence exige uma tabela. Não use *.'';
    END IF;

    IF p_mode = ''repair'' AND target_table = ''*'' THEN
        FOR fk IN
            SELECT c.table_name, c.column_name
            FROM information_schema.columns c
            JOIN information_schema.tables t
              ON t.table_schema = c.table_schema
             AND t.table_name = c.table_name
            WHERE c.table_schema = p_schema_name
              AND t.table_type = ''BASE TABLE''
              AND (
                    c.is_identity = ''YES''
                    OR c.column_default LIKE ''nextval(%''
                  )
            ORDER BY c.table_name, c.column_name
        LOOP
            PERFORM kcm_repair_identity_and_indexes(p_schema_name, fk.table_name, fk.column_name);
        END LOOP;

        RAISE NOTICE ''Repair concluído no schema %.'', p_schema_name;
        RETURN;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = p_schema_name
          AND table_name = target_table
          AND table_type = ''BASE TABLE''
    ) THEN
        RAISE EXCEPTION ''Tabela %.% não encontrada. Confira o nome exato, inclusive maiúsculas.'', p_schema_name, target_table;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = p_schema_name
          AND table_name = target_table
          AND column_name = p_id_column
    ) THEN
        RAISE EXCEPTION ''Coluna %.%.% não encontrada.'', p_schema_name, target_table, p_id_column;
    END IF;

    IF p_mode = ''repair'' THEN
        PERFORM kcm_repair_identity_and_indexes(p_schema_name, target_table, p_id_column);
        RAISE NOTICE ''Repair concluído em %.%.'', p_schema_name, target_table;
        RETURN;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = p_schema_name
          AND table_name = target_table
          AND column_name = p_order_column
    ) THEN
        RAISE EXCEPTION ''Coluna de ordem %.%.% não encontrada.'', p_schema_name, target_table, p_order_column;
    END IF;

    DROP TABLE IF EXISTS tmp_resequence_id_map;
    CREATE TEMP TABLE tmp_resequence_id_map (
        old_id bigint PRIMARY KEY,
        new_id bigint NOT NULL UNIQUE
    ) ON COMMIT DROP;

    EXECUTE format(
        ''INSERT INTO tmp_resequence_id_map (old_id, new_id)
         SELECT %I, ROW_NUMBER() OVER (ORDER BY %I, %I)
         FROM %I.%I'',
        p_id_column,
        p_order_column,
        p_id_column,
        p_schema_name,
        target_table
    );

    EXECUTE format(
        ''SELECT COALESCE(MAX(%I), 0), COUNT(*) FROM %I.%I'',
        p_id_column,
        p_schema_name,
        target_table
    ) INTO max_id, row_count;

    id_offset := max_id + row_count + 1;

    DROP TABLE IF EXISTS tmp_resequence_fk;
    CREATE TEMP TABLE tmp_resequence_fk (
        child_schema text NOT NULL,
        child_table text NOT NULL,
        child_column text NOT NULL,
        constraint_name text NOT NULL,
        constraint_def text NOT NULL
    ) ON COMMIT DROP;

    INSERT INTO tmp_resequence_fk (child_schema, child_table, child_column, constraint_name, constraint_def)
    SELECT
        n.nspname,
        c.relname,
        a.attname,
        con.conname,
        pg_get_constraintdef(con.oid)
    FROM pg_constraint con
    JOIN pg_class c ON c.oid = con.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = con.conkey[1]
    JOIN pg_class parent ON parent.oid = con.confrelid
    JOIN pg_namespace pn ON pn.oid = parent.relnamespace
    WHERE con.contype = ''f''
      AND pn.nspname = p_schema_name
      AND parent.relname = target_table
      AND array_length(con.conkey, 1) = 1
      AND array_length(con.confkey, 1) = 1;

    SELECT COUNT(*) INTO fk_count
    FROM pg_constraint con
    JOIN pg_class parent ON parent.oid = con.confrelid
    JOIN pg_namespace pn ON pn.oid = parent.relnamespace
    WHERE con.contype = ''f''
      AND pn.nspname = p_schema_name
      AND parent.relname = target_table
      AND (
            array_length(con.conkey, 1) <> 1
            OR array_length(con.confkey, 1) <> 1
          );

    IF fk_count > 0 THEN
        RAISE EXCEPTION ''A tabela %.% tem FK composta. Ajuste essas constraints antes de renumerar.'', p_schema_name, target_table;
    END IF;

    FOR fk IN SELECT * FROM tmp_resequence_fk LOOP
        EXECUTE format(
            ''SELECT COUNT(*) FROM %I.%I child
             WHERE child.%I IS NOT NULL
               AND NOT EXISTS (
                    SELECT 1 FROM tmp_resequence_id_map m WHERE m.old_id = child.%I
               )'',
            fk.child_schema,
            fk.child_table,
            fk.child_column,
            fk.child_column
        ) INTO orphan_count;

        IF orphan_count > 0 THEN
            RAISE EXCEPTION ''FK %.% tem % linha(s) sem Id correspondente em %.%.'',
                fk.child_table, fk.child_column, orphan_count, p_schema_name, target_table;
        END IF;

        EXECUTE format(
            ''ALTER TABLE %I.%I DROP CONSTRAINT %I'',
            fk.child_schema,
            fk.child_table,
            fk.constraint_name
        );
    END LOOP;

    EXECUTE format(
        ''UPDATE %I.%I AS target_row
         SET %I = id_map.new_id + $1
         FROM tmp_resequence_id_map AS id_map
         WHERE target_row.%I = id_map.old_id'',
        p_schema_name,
        target_table,
        p_id_column,
        p_id_column
    ) USING id_offset;

    FOR fk IN SELECT * FROM tmp_resequence_fk LOOP
        EXECUTE format(
            ''UPDATE %I.%I AS child
             SET %I = id_map.new_id
             FROM tmp_resequence_id_map AS id_map
             WHERE child.%I = id_map.old_id'',
            fk.child_schema,
            fk.child_table,
            fk.child_column,
            fk.child_column
        );
    END LOOP;

    audit_table := NULLIF(btrim(COALESCE(p_audit_table, '''')), '''');
    IF audit_table IS NOT NULL THEN
        EXECUTE format(
            ''UPDATE %I.%I AS audit_row
             SET %I = id_map.new_id
             FROM tmp_resequence_id_map AS id_map
             WHERE audit_row.%I = id_map.old_id
               AND audit_row.%I LIKE $1'',
            p_schema_name,
            audit_table,
            p_audit_id_column,
            p_audit_id_column,
            p_audit_type_column
        ) USING COALESCE(p_audit_type_like, ''%'');
    END IF;

    EXECUTE format(
        ''UPDATE %I.%I
         SET %I = %I - $1
         WHERE %I > $1'',
        p_schema_name,
        target_table,
        p_id_column,
        p_id_column,
        p_id_column
    ) USING id_offset;

    FOR fk IN SELECT * FROM tmp_resequence_fk LOOP
        EXECUTE format(
            ''ALTER TABLE %I.%I ADD CONSTRAINT %I %s'',
            fk.child_schema,
            fk.child_table,
            fk.constraint_name,
            fk.constraint_def
        );
    END LOOP;

    PERFORM kcm_repair_identity_and_indexes(p_schema_name, target_table, p_id_column);

    FOR fk IN SELECT DISTINCT child_schema, child_table FROM tmp_resequence_fk LOOP
        EXECUTE format(''REINDEX TABLE %I.%I'', fk.child_schema, fk.child_table);
        EXECUTE format(''ANALYZE %I.%I'', fk.child_schema, fk.child_table);
    END LOOP;

    RAISE NOTICE ''Resequence concluído em %.%. Próximo Id = %.'', p_schema_name, target_table, row_count + 1;
END;
';

-- Variáveis da execução. Troque os valores e rode o arquivo inteiro de novo.
SELECT set_config('kcm.schema_name', 'kink_consent', false);
SELECT set_config('kcm.table_name', 'UserKinkAcceptedTerms', false);
SELECT set_config('kcm.mode', 'repair', false);
SELECT set_config('kcm.id_column', 'Id', false);
SELECT set_config('kcm.order_column', 'Id', false);
SELECT set_config('kcm.audit_table', '', false);
SELECT set_config('kcm.audit_id_column', 'EntityId', false);
SELECT set_config('kcm.audit_type_column', 'EntityType', false);
SELECT set_config('kcm.audit_type_like', '', false);

DO $$
BEGIN
    CALL kcm_repair_table_maintenance(
        current_setting('kcm.table_name'),
        current_setting('kcm.mode'),
        current_setting('kcm.schema_name'),
        current_setting('kcm.id_column'),
        current_setting('kcm.order_column'),
        NULLIF(current_setting('kcm.audit_table'), ''),
        current_setting('kcm.audit_id_column'),
        current_setting('kcm.audit_type_column'),
        NULLIF(current_setting('kcm.audit_type_like'), '')
    );
END $$;
