import React, { useEffect, useState } from 'react';
import { supabase } from '@/api/supabaseClient';
import { downloadWorkbook, recordsToTable } from '@/lib/xlsxExport';
import AppPageHeader from '@/components/AppPageHeader';
import { Button } from '@/components/ui/button';
import { FileSpreadsheet, Download, Loader2, AlertCircle, Table2 } from 'lucide-react';

const PAGE_SIZE = 1000;

const DATASETS = [
  {
    key: 'inventory',
    table: 'inventory_items',
    sheetName: 'Inventory',
    label: 'Inventory — INV.DBF',
    description: 'Every extracted inventory record with its original CPro descriptions, location, disposition and review decision.',
    priority: [
      'record_index', 'recordIndex', 'byte_offset', 'byteOffset',
      'description1', 'description2', 'serial_number', 'serialNumber',
      'clean_name', 'cleanName', 'category', 'review_status', 'reviewStatus',
      'location', 'disposition', 'branch_code', 'branchCode',
      'assigned_to', 'assignedTo', 'raw_fields', 'rawFields',
      'migration_session_id', 'migrationSessionId', 'created_at',
    ],
  },
  {
    key: 'contacts',
    table: 'cpro_contacts',
    sheetName: 'Contacts',
    label: 'Contacts — TPS.DBF',
    description: 'Extracted customer contacts. The original DBF fields are expanded into their own columns beside the mapped values.',
    priority: [
      'full_name', 'fullName', 'company_name', 'companyName',
      'phone', 'email', 'address', 'city', 'state', 'zip_code', 'zipCode',
      'account_number', 'accountNumber', 'notes',
      'migration_session_id', 'migrationSessionId', 'created_at',
    ],
  },
];

async function countRows(table) {
  const { count, error } = await supabase.from(table).select('id', { count: 'exact', head: true });
  if (error) throw error;
  return count || 0;
}

async function fetchAllRows(table) {
  const rows = [];
  let from = 0;

  for (;;) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;

    rows.push(...(data || []));
    if (!data || data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return rows;
}

function dateStamp() {
  return new Date().toISOString().slice(0, 10);
}

export default function ExcelExport() {
  const [counts, setCounts] = useState({});
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    DATASETS.forEach(async (dataset) => {
      try {
        const count = await countRows(dataset.table);
        setCounts((current) => ({ ...current, [dataset.key]: count }));
      } catch {
        setCounts((current) => ({ ...current, [dataset.key]: null }));
      }
    });
  }, []);

  const exportDataset = async (dataset) => {
    setBusy(dataset.key);
    setError(null);
    try {
      const records = await fetchAllRows(dataset.table);
      if (records.length === 0) {
        setError(`No ${dataset.sheetName.toLowerCase()} records found in this environment.`);
        return;
      }
      const table = recordsToTable(records, dataset.priority);
      downloadWorkbook(`${dataset.sheetName.toLowerCase()}-${dateStamp()}.xlsx`, [
        { name: dataset.sheetName, columns: table.columns, rows: table.rows },
      ]);
    } catch (err) {
      setError(err?.message || 'Export failed.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <AppPageHeader
        title="Excel Export"
        subtitle="Download the extracted CPro data as .xlsx workbooks"
        icon={FileSpreadsheet}
      />

      <div className="max-w-5xl mx-auto px-4 py-6 space-y-4">
        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {DATASETS.map((dataset) => {
          const count = counts[dataset.key];
          const isBusy = busy === dataset.key;
          const isEmpty = count === 0;

          return (
            <div key={dataset.key} className="rounded-xl border bg-card p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 rounded-lg bg-primary/10">
                    <Table2 className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-foreground">{dataset.label}</h2>
                    <p className="text-sm text-muted-foreground mt-1 max-w-xl">{dataset.description}</p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {count === undefined && 'Counting records…'}
                      {count === null && 'Record count unavailable'}
                      {typeof count === 'number' && `${count.toLocaleString()} record${count === 1 ? '' : 's'}`}
                    </p>
                  </div>
                </div>

                <Button
                  onClick={() => exportDataset(dataset)}
                  disabled={isBusy || isEmpty || count === undefined}
                  className="gap-2"
                >
                  {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  {isBusy ? 'Building file…' : 'Download .xlsx'}
                </Button>
              </div>

              {isEmpty && (
                <p className="text-xs text-muted-foreground mt-3">
                  Nothing extracted yet — run the extractor first.
                </p>
              )}
            </div>
          );
        })}

        <p className="text-xs text-muted-foreground">
          Files include a frozen header row, readable column widths and every original DBF field. Numbers stay numeric;
          identifiers such as account numbers are kept as text so leading zeros survive.
        </p>
      </div>
    </div>
  );
}