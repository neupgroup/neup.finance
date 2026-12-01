DO $$
DECLARE
  item RECORD;
BEGIN
  IF to_regclass('public.projects') IS NOT NULL AND to_regclass('public.books') IS NULL THEN
    ALTER TABLE "projects" RENAME TO "books";
  END IF;

  FOR item IN
    SELECT * FROM (VALUES
      ('access', 'projectId', 'book_id'),
      ('party', 'projectId', 'book_id'),
      ('fin_book', 'projectId', 'book_id'),
      ('fin_chart_of_accounts', 'project_id', 'book_id'),
      ('fin_account', 'projectId', 'book_id'),
      ('transaction', 'projectId', 'book_id'),
      ('Projection', 'projectId', 'book_id'),
      ('documents', 'project_id', 'book_id')
    ) AS columns_to_rename(table_name, old_name, new_name)
  LOOP
    IF to_regclass(format('public.%I', item.table_name)) IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = item.table_name AND column_name = item.old_name
      )
      AND NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = item.table_name AND column_name = item.new_name
      ) THEN
      EXECUTE format('ALTER TABLE %I RENAME COLUMN %I TO %I', item.table_name, item.old_name, item.new_name);
    END IF;
  END LOOP;

  FOR item IN
    SELECT * FROM (VALUES
      ('access_accountId_roleId_projectId_key', 'access_accountId_roleId_book_id_key'),
      ('access_projectId_idx', 'access_book_id_idx'),
      ('party_projectId_idx', 'party_book_id_idx'),
      ('fin_book_projectId_idx', 'fin_book_book_id_idx'),
      ('fin_chart_of_accounts_project_id_code_key', 'fin_chart_of_accounts_book_id_code_key'),
      ('fin_chart_of_accounts_project_id_category_idx', 'fin_chart_of_accounts_book_id_category_idx'),
      ('fin_account_projectId_idx', 'fin_account_book_id_idx'),
      ('transaction_projectId_idx', 'transaction_book_id_idx'),
      ('Projection_projectId_idx', 'Projection_book_id_idx'),
      ('documents_project_id_type_idx', 'documents_book_id_type_idx')
    ) AS indexes_to_rename(old_name, new_name)
  LOOP
    IF to_regclass(format('public.%I', item.old_name)) IS NOT NULL
      AND to_regclass(format('public.%I', item.new_name)) IS NULL THEN
      EXECUTE format('ALTER INDEX %I RENAME TO %I', item.old_name, item.new_name);
    END IF;
  END LOOP;

  FOR item IN
    SELECT * FROM (VALUES
      ('access', 'access_projectId_fkey', 'access_book_id_fkey'),
      ('party', 'party_projectId_fkey', 'party_book_id_fkey'),
      ('fin_book', 'fin_book_projectId_fkey', 'fin_book_book_id_fkey'),
      ('fin_chart_of_accounts', 'fin_chart_of_accounts_project_id_fkey', 'fin_chart_of_accounts_book_id_fkey'),
      ('fin_account', 'fin_account_projectId_fkey', 'fin_account_book_id_fkey'),
      ('transaction', 'transaction_projectId_fkey', 'transaction_book_id_fkey'),
      ('Projection', 'Projection_projectId_fkey', 'Projection_book_id_fkey'),
      ('documents', 'documents_project_id_fkey', 'documents_book_id_fkey')
    ) AS constraints_to_rename(table_name, old_name, new_name)
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.table_constraints
      WHERE table_schema = 'public' AND table_name = item.table_name AND constraint_name = item.old_name
    )
      AND NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_schema = 'public' AND table_name = item.table_name AND constraint_name = item.new_name
      ) THEN
      EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', item.table_name, item.old_name, item.new_name);
    END IF;
  END LOOP;
END $$;
