import { Fragment, useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Edit, Trash2, Check, X } from "lucide-react";
import { formatCurrency } from "@/lib/format";

interface TransactionWithProject {
  id: string;
  date: string;
  projectId: string;
  projectName: string;
  type: string;
  amount: string;
  isGrubu: string | null;
  rayicGrubu: string | null;
  description: string | null;
  invoiceNumber: string | null;
  subcontractorId: string | null;
  subcontractorName?: string;
  progressPaymentId: string | null;
  createdAt: Date | null;
  // Gelir için alanlar
  incomeKind: string | null;
  customerId: string | null;
  customerName?: string;
  linkedProgressPaymentId: string | null;
  linkedProgressPaymentNumber?: number;
  // Gider için alanlar
  expenseKind: string | null;
  // Ortak alanlar
  paymentMethod: string | null;
  checkDueDate: string | null;
  receiptNumber: string | null;
}

interface TransactionTableProps {
  transactions: TransactionWithProject[];
  onEdit?: (transaction: TransactionWithProject) => void;
  onDelete?: (id: string) => void;
}

export function TransactionTable({ transactions, onEdit, onDelete }: TransactionTableProps) {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  // Dynamic page break calculation - optimized for first page vs subsequent pages
  // A4 height: 297mm
  // First page: Header area with company info (~100mm), Table header (~10mm) = ~110mm remaining = ~13 rows
  // Subsequent pages: Just table header (~10mm), no company header = ~287mm remaining = ~18 rows
  const ROWS_FIRST_PAGE = 13;
  const ROWS_PER_PAGE = 18;

  const totalIncome = transactions
    .filter(t => t.type === "Gelir")
    .reduce((sum, t) => {
      const amount = typeof t.amount === 'string' ? parseFloat(t.amount) : t.amount;
      return sum + amount;
    }, 0);

  const totalExpense = transactions
    .filter(t => t.type === "Gider")
    .reduce((sum, t) => {
      const amount = typeof t.amount === 'string' ? parseFloat(t.amount) : t.amount;
      return sum + amount;
    }, 0);

  // Group transactions by pages for printing - different row counts for first and subsequent pages
  const pages = useMemo(() => {
    if (transactions.length === 0) return [];
    
    const result = [];
    let index = 0;
    
    // First page with reduced rows
    if (transactions.length > 0) {
      result.push(transactions.slice(0, ROWS_FIRST_PAGE));
      index = ROWS_FIRST_PAGE;
    }
    
    // Subsequent pages with full rows
    while (index < transactions.length) {
      result.push(transactions.slice(index, index + ROWS_PER_PAGE));
      index += ROWS_PER_PAGE;
    }
    
    return result;
  }, [transactions]);

  // Helper function to calculate page totals
  const getPageTotals = (transactionsInPage: TransactionWithProject[]) => {
    const income = transactionsInPage
      .filter(t => t.type === "Gelir")
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);
    
    const expense = transactionsInPage
      .filter(t => t.type === "Gider")
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);
    
    return { income, expense };
  };

  // Helper function to calculate cumulative total up to specific page
  const getCumulativeTotal = (pageIndex: number) => {
    let total = 0;
    for (let i = 0; i < pageIndex; i++) {
      const pageTransactions = pages[i] || [];
      pageTransactions.forEach(t => {
        const amount = parseFloat(t.amount);
        total += t.type === "Gelir" ? amount : -amount;
      });
    }
    return total;
  };

  return (
    <div className="space-y-4 print:space-y-0 print:m-0 print:p-0">
      <div className="rounded-md border overflow-x-auto w-full print:border-0 print:rounded-none print:overflow-visible print:space-y-0 print:m-0 print:p-0">
        <Table className="w-full print:w-full print:m-0 print:p-0">
          <TableHeader className="print:display-table-header-group">
            <TableRow className="print:page-break-inside-avoid">
              <TableHead className="hidden sm:table-cell w-[60px] min-w-[60px] text-center print:w-[50px] print:min-w-[50px]">Sıra No</TableHead>
              <TableHead className="w-[90px] min-w-[90px] print:w-[80px] print:min-w-[80px]">Tarih</TableHead>
              <TableHead className="hidden sm:table-cell print:w-[80px] print:min-w-[80px]">Proje</TableHead>
              <TableHead className="print:w-[60px] print:min-w-[60px]">Tür</TableHead>
              <TableHead className="hidden lg:table-cell print-hidden">Türü</TableHead>
              <TableHead className="hidden lg:table-cell print-hidden">Ödeme Yöntemi</TableHead>
              <TableHead className="hidden xl:table-cell print-hidden">Fatura No</TableHead>
              <TableHead className="hidden lg:table-cell print-hidden">Kimden/Kime</TableHead>
              <TableHead className="hidden xl:table-cell print:w-[70px] print:min-w-[70px]">İş Grubu</TableHead>
              <TableHead className="hidden xl:table-cell print:w-[70px] print:min-w-[70px]">Rayiç Grubu</TableHead>
              <TableHead className="hidden md:table-cell print:w-[100px] print:min-w-[100px]">Açıklama</TableHead>
              <TableHead className="hidden md:table-cell text-center print:w-[50px] print:min-w-[50px]">Hakedişe Dahil</TableHead>
              <TableHead className="text-right print:w-[90px] print:min-w-[90px]">Tutar</TableHead>
              <TableHead className="text-right print-hidden">İşlemler</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={14} className="text-center text-muted-foreground py-8">
                  Henüz işlem kaydı bulunmamaktadır
                </TableCell>
              </TableRow>
            ) : (
              <>
                {/* Screen view - all transactions (visible only on screen) */}
                {transactions.map((transaction, index) => (
                  <TableRow 
                    key={transaction.id} 
                    data-testid={`row-transaction-${transaction.id}`}
                    className="print-hidden"
                  >
                    <TableCell className="hidden sm:table-cell text-center font-medium text-muted-foreground">{index + 1}</TableCell>
                    <TableCell className="font-medium whitespace-nowrap text-sm">{formatDate(transaction.date)}</TableCell>
                    <TableCell className="hidden sm:table-cell">{transaction.projectName}</TableCell>
                    <TableCell>
                      <Badge
                        className={
                          transaction.type === "Gelir"
                            ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                            : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                        }
                      >
                        {transaction.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm">
                      {transaction.type === "Gelir" 
                        ? (transaction.incomeKind || "-") 
                        : (transaction.expenseKind || "-")}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm">
                      {transaction.paymentMethod || "-"}
                    </TableCell>
                    <TableCell className="hidden xl:table-cell text-sm">
                      {transaction.invoiceNumber || "-"}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell text-sm">
                      {transaction.type === "Gelir" 
                        ? (transaction.customerName || "-") 
                        : (transaction.subcontractorName || "-")}
                    </TableCell>
                    <TableCell className="hidden xl:table-cell text-sm">{transaction.isGrubu || "-"}</TableCell>
                    <TableCell className="hidden xl:table-cell text-sm">{transaction.rayicGrubu || "-"}</TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground max-w-[200px] truncate">
                      {transaction.description || '-'}
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-center" data-testid={`text-progress-payment-status-${transaction.id}`}>
                      {transaction.progressPaymentId ? (
                        <Check className="h-5 w-5 text-green-600 dark:text-green-400 mx-auto" />
                      ) : (
                        <X className="h-5 w-5 text-muted-foreground mx-auto" />
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold whitespace-nowrap text-sm">
                      {formatCurrency(transaction.amount)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onEdit?.(transaction)}
                          data-testid={`button-edit-transaction-${transaction.id}`}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => onDelete?.(transaction.id)}
                          data-testid={`button-delete-transaction-${transaction.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}

                {/* Print view - paginated (visible only on print) */}
                {pages.map((pageTransactions, pageIndex) => {
                  const cumulativeTotal = getCumulativeTotal(pageIndex);
                  const pageTotals = getPageTotals(pageTransactions);
                  // Calculate starting row number for this page - account for different first page size
                  let startRowNumber = 1;
                  if (pageIndex === 0) {
                    startRowNumber = 1;
                  } else {
                    startRowNumber = ROWS_FIRST_PAGE + 1 + ((pageIndex - 1) * ROWS_PER_PAGE);
                  }
                  
                  return (
                    <Fragment key={`page-${pageIndex}`}>
                      {/* Page break before each page except first */}
                      {pageIndex > 0 && (
                        <TableRow className="print-only print-page-break">
                          <TableCell colSpan={10} className="p-0 h-[3cm] border-none"></TableCell>
                        </TableRow>
                      )}

                      {/* "Bir Önceki Sayfadan Nakledilen Tutar" row for pages 2+ */}
                      {pageIndex > 0 && (
                        <TableRow className="print-only print-carryover-row">
                          <TableCell></TableCell>
                          <TableCell colSpan={7} className="font-bold text-right pr-4">
                            Bir Önceki Sayfadan Nakledilen Tutar:
                          </TableCell>
                          <TableCell className="text-right font-mono font-bold whitespace-nowrap">
                            {formatCurrency(cumulativeTotal)}
                          </TableCell>
                          <TableCell></TableCell>
                        </TableRow>
                      )}

                      {/* Page transactions */}
                      {pageTransactions.map((transaction, indexInPage) => (
                        <TableRow 
                          key={`print-${transaction.id}`}
                          data-testid={`row-transaction-${transaction.id}`}
                          className="print-only"
                        >
                          <TableCell className="text-center font-medium text-muted-foreground">{startRowNumber + indexInPage}</TableCell>
                          <TableCell className="font-medium whitespace-nowrap">{formatDate(transaction.date)}</TableCell>
                          <TableCell>{transaction.projectName}</TableCell>
                          <TableCell>
                            <Badge
                              className={
                                transaction.type === "Gelir"
                                  ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                                  : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                              }
                            >
                              {transaction.type}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm">{transaction.isGrubu}</TableCell>
                          <TableCell className="text-sm">{transaction.rayicGrubu || "-"}</TableCell>
                          <TableCell className="text-sm text-muted-foreground max-w-[200px] truncate">
                            {transaction.description || '-'}
                          </TableCell>
                          <TableCell className="text-center">
                            {transaction.progressPaymentId ? "✓" : ""}
                          </TableCell>
                          <TableCell className="text-right font-mono font-semibold whitespace-nowrap">
                            {formatCurrency(transaction.amount)}
                          </TableCell>
                          <TableCell></TableCell>
                        </TableRow>
                      ))}

                      {/* Page summary row */}
                      <TableRow className="print-only print-page-summary">
                        <TableCell></TableCell>
                        <TableCell colSpan={7} className="text-right font-bold pr-4">
                          Toplam Tutar:
                        </TableCell>
                        <TableCell className="text-right font-mono font-bold whitespace-nowrap">
                          {formatCurrency(pageTotals.income - pageTotals.expense)}
                        </TableCell>
                        <TableCell></TableCell>
                      </TableRow>
                    </Fragment>
                  );
                })}
              </>
            )}
          </TableBody>
        </Table>
      </div>
      
      {transactions.length > 0 && (
        <div className="flex justify-end gap-8 p-4 bg-muted/50 rounded-md">
          <div className="text-right">
            <div className="text-sm text-muted-foreground">Toplam Gelir</div>
            <div className="text-lg font-bold font-mono text-green-600 dark:text-green-400 whitespace-nowrap">
              {formatCurrency(totalIncome)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm text-muted-foreground">Toplam Gider</div>
            <div className="text-lg font-bold font-mono text-red-600 dark:text-red-400 whitespace-nowrap">
              {formatCurrency(totalExpense)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm text-muted-foreground">Net</div>
            <div className={`text-lg font-bold font-mono whitespace-nowrap ${totalIncome - totalExpense >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
              {formatCurrency(totalIncome - totalExpense)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
