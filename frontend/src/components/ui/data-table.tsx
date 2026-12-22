import { cn } from '@/lib/utils';
import type { KeyboardEvent, ReactNode } from 'react';

interface ColumnDef<T> {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  width?: string;
  headerClassName?: string;
  cellClassName?: string;
  /** Hide the column below this breakpoint. The mobile card list always shows `mobile`. */
  hideBelow?: 'sm' | 'md' | 'lg';
}

interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: readonly T[];
  keyExtractor: (row: T) => string;
  emptyMessage?: ReactNode;
  rowClassName?: (row: T) => string | undefined;
  onRowClick?: (row: T) => void;
  /** Rendered in place of the table on small screens. Leave out to scroll the table. */
  mobileCard?: (row: T) => ReactNode;
  className?: string;
  loading?: boolean;
  'aria-label'?: string;
}

const hideClass = {
  sm: 'hidden sm:table-cell',
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
} as const;

/** A data table, with an optional card list for phones. */
function DataTable<T>({
  columns,
  data,
  keyExtractor,
  emptyMessage = 'No results found.',
  rowClassName,
  onRowClick,
  mobileCard,
  className,
  loading,
  'aria-label': ariaLabel,
}: DataTableProps<T>) {
  const onRowKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, row: T) => {
    if (!onRowClick) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onRowClick(row);
    }
  };

  return (
    <>
      {mobileCard ? (
        <ul
          aria-label={ariaLabel}
          className={cn(
            'flex flex-col gap-2 md:hidden',
            loading && 'pointer-events-none opacity-50',
          )}
        >
          {data.length > 0 ? (
            data.map((row) => <li key={keyExtractor(row)}>{mobileCard(row)}</li>)
          ) : (
            <li className="text-muted-foreground ring-border-light bg-card rounded-md px-4 py-8 text-center text-xs ring-1">
              {emptyMessage}
            </li>
          )}
        </ul>
      ) : null}
      <div
        className={cn(
          'overflow-x-auto rounded-md border border-border-light bg-card text-card-foreground shadow-xs',
          mobileCard && 'hidden md:block',
          className,
        )}
      >
        <table className="w-full text-xs" aria-label={ariaLabel}>
          <thead className="border-b border-border-light bg-muted/50">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.id}
                  scope="col"
                  className={cn(
                    'h-12 px-4 text-left text-[11px] font-semibold whitespace-nowrap',
                    col.hideBelow && hideClass[col.hideBelow],
                    col.headerClassName,
                  )}
                  style={col.width ? { width: col.width } : undefined}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={cn('transition-opacity', loading && 'pointer-events-none opacity-50')}>
            {data.length > 0 ? (
              data.map((row) => (
                <tr
                  key={keyExtractor(row)}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={
                    onRowClick
                      ? () => {
                          onRowClick(row);
                        }
                      : undefined
                  }
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          onRowKeyDown(event, row);
                        }
                      : undefined
                  }
                  className={cn(
                    'h-14 border-b border-border-light last:border-b-0 hover:bg-state-primary-hover/70',
                    onRowClick &&
                      'cursor-pointer focus-visible:bg-state-primary-hover focus-visible:outline-none',
                    rowClassName?.(row),
                  )}
                >
                  {columns.map((col) => (
                    <td
                      key={col.id}
                      data-column={col.id}
                      className={cn(
                        'px-4 py-2',
                        col.hideBelow && hideClass[col.hideBelow],
                        col.cellClassName,
                      )}
                    >
                      {col.cell(row)}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={columns.length}
                  className="text-muted-foreground px-4 py-8 text-center"
                >
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

export { DataTable, type ColumnDef, type DataTableProps };
