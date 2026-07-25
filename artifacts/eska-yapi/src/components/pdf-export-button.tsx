import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "@/components/ui/button";
import { FileText, Loader2, Lock } from "lucide-react";
import { PrintableTransactionsReport } from "./printable-transactions-report";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";

interface TransactionData {
  id: string;
  date: string;
  projectName: string;
  type: string;
  amount: string;
  isGrubu: string | null;
  rayicGrubu: string | null;
  description: string | null;
  progressPaymentId: string | null;
  incomeKind?: string | null;
  paymentMethod?: string | null;
}

interface PDFExportButtonProps {
  className?: string;
  documentTitle?: string;
  transactions: TransactionData[];
  filterInfo?: string;
}

export function PDFExportButton({ className, documentTitle = "Rapor", transactions, filterInfo }: PDFExportButtonProps) {
  const [isExporting, setIsExporting] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  
  const isDemo = user?.role === "demo";

  const handlePDFExport = async () => {
    if (isDemo) {
      toast({
        title: "Abonelik Gerekli",
        description: "PDF indirme özelliği sadece aboneler için kullanılabilir. Tam erişim için abonelik satın alın.",
        variant: "destructive",
      });
      return;
    }
    
    if (transactions.length === 0) {
      console.log("No transactions to export");
      return;
    }

    setIsExporting(true);

    try {
      const printWindow = window.open("", "_blank");
      if (!printWindow) {
        toast({
          title: "Hata",
          description: "Popup penceresi açılamadı. Lütfen popup engelleyiciyi devre dışı bırakın.",
          variant: "destructive",
        });
        return;
      }

      const container = document.createElement("div");
      const root = createRoot(container);
      
      await new Promise<void>((resolve) => {
        root.render(
          <PrintableTransactionsReport
            transactions={transactions}
            documentTitle={documentTitle}
            filterInfo={filterInfo}
          />
        );
        setTimeout(resolve, 100);
      });

      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>${documentTitle}</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: Arial, sans-serif; background: white; }
            .pdf-page { 
              width: 210mm; 
              min-height: 297mm; 
              padding: 15mm; 
              background: white; 
              page-break-after: always;
            }
            table { width: 100%; border-collapse: collapse; font-size: 10px; }
            th, td { border: 1px solid #ddd; padding: 6px; text-align: left; }
            th { background: #f5f5f5; font-weight: bold; }
            thead { display: table-header-group; }
            tr { page-break-inside: avoid; break-inside: avoid; }
            td, th { page-break-inside: avoid; break-inside: avoid; }
            .text-right { text-align: right; }
            .font-bold { font-weight: bold; }
            .text-green-600 { color: #16a34a; }
            .text-red-600 { color: #dc2626; }
            @media print {
              body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
              .pdf-page { page-break-after: always; }
              tr { page-break-inside: avoid; break-inside: avoid; }
            }
          </style>
        </head>
        <body>
          ${container.innerHTML}
        </body>
        </html>
      `);
      
      printWindow.document.close();
      
      setTimeout(() => {
        printWindow.print();
        root.unmount();
        setIsExporting(false);
      }, 500);
      
    } catch (error) {
      console.error("PDF export failed:", error);
      setIsExporting(false);
    }
  };

  return (
    <Button
      onClick={handlePDFExport}
      variant="outline"
      size="sm"
      className={className}
      disabled={isExporting || transactions.length === 0}
      data-testid="button-export-pdf"
    >
      {isExporting ? (
        <>
          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          Hazırlanıyor...
        </>
      ) : isDemo ? (
        <>
          <Lock className="h-4 w-4 mr-2" />
          PDF İndir
        </>
      ) : (
        <>
          <FileText className="h-4 w-4 mr-2" />
          PDF İndir
        </>
      )}
    </Button>
  );
}
