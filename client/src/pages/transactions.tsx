import { useState, useMemo, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { TransactionTable } from "@/components/transaction-table";
import { TaxSummaryPanel } from "@/components/tax-summary-panel";
import { PrintButton } from "@/components/print-button";
import { ExportToExcel } from "@/components/export-to-excel";
import { PDFExportButton } from "@/components/pdf-export-button";
import { useProjectContext } from "@/hooks/use-project-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Search, Calculator, Loader2 } from "lucide-react";
import { calculateTaxSummary } from "@shared/taxCalculations";
import { PrintHeader } from "@/components/print-header";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  insertTransactionSchema,
  type InsertTransaction,
  type Transaction,
  type Project,
  type Subcontractor,
  type Customer,
  type ProgressPayment,
  type CustomType,
  transactionTypeEnum,
  isGrubuEnum,
  rayicGrubuEnum,
  incomeKindEnum,
  expenseKindEnum,
  paymentMethodEnum,
} from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

interface TransactionWithProject extends Transaction {
  projectName: string;
  subcontractorName?: string;
  subcontractorId: string | null;
  customerName?: string;
  linkedProgressPaymentNumber?: number;
}

export default function Transactions() {
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedProject, setSelectedProject] = useState("all");
  const [isGrubuFilter, setIsGrubuFilter] = useState("all");
  const [rayicGrubuFilter, setRayicGrubuFilter] = useState("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [deleteTransactionId, setDeleteTransactionId] = useState<string | null>(null);
  const { toast } = useToast();
  const { activeProjectId, activeProject } = useProjectContext();

  // Sync filter with active project
  useEffect(() => {
    setSelectedProject(activeProjectId || "all");
  }, [activeProjectId]);

  const { data: transactions = [], isLoading: isLoadingTransactions, error: transactionsError } = useQuery<Transaction[]>({
    queryKey: ["/api/transactions"],
  });

  const { data: projects = [], isLoading: isLoadingProjects } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: subcontractors = [] } = useQuery<Subcontractor[]>({
    queryKey: ["/api/subcontractors"],
  });

  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ["/api/customers"],
  });

  const { data: progressPayments = [] } = useQuery<ProgressPayment[]>({
    queryKey: ["/api/progress-payments"],
  });

  const { data: customTypes = [] } = useQuery<CustomType[]>({
    queryKey: ["/api/custom-types"],
  });

  const [newTypeDialogOpen, setNewTypeDialogOpen] = useState(false);
  const [newTypeCategory, setNewTypeCategory] = useState<"incomeKind" | "expenseKind">("incomeKind");
  const [newTypeValue, setNewTypeValue] = useState("");
  const [newTypeFieldCallback, setNewTypeFieldCallback] = useState<((val: string) => void) | null>(null);

  const allIncomeKinds = useMemo(() => {
    const customs = customTypes.filter(t => t.category === "incomeKind").map(t => t.value);
    return [...incomeKindEnum, ...customs.filter(c => !incomeKindEnum.includes(c as any))];
  }, [customTypes]);

  const allExpenseKinds = useMemo(() => {
    const customs = customTypes.filter(t => t.category === "expenseKind").map(t => t.value);
    return [...expenseKindEnum, ...customs.filter(c => !expenseKindEnum.includes(c as any))];
  }, [customTypes]);

  const addTypeMutation = useMutation({
    mutationFn: async (data: { category: string; value: string }) => {
      const res = await apiRequest("POST", "/api/custom-types", data);
      return res.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-types"] });
      if (newTypeFieldCallback) {
        newTypeFieldCallback(variables.value);
      }
      setNewTypeDialogOpen(false);
      setNewTypeValue("");
      toast({ title: "Başarılı", description: "Yeni tür eklendi" });
    },
    onError: (error: any) => {
      const isDuplicate = error?.message?.includes("zaten mevcut") || error?.message?.includes("409");
      toast({
        title: "Hata",
        description: isDuplicate ? "Bu tür zaten mevcut" : "Tür eklenirken hata oluştu",
        variant: "destructive",
      });
    },
  });

  const handleAddNewType = useCallback(() => {
    if (!newTypeValue.trim()) return;
    addTypeMutation.mutate({ category: newTypeCategory, value: newTypeValue.trim() });
  }, [newTypeCategory, newTypeValue, addTypeMutation]);

  const createTransactionMutation = useMutation({
    mutationFn: async (data: InsertTransaction) => {
      const response = await apiRequest("POST", "/api/transactions", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/progress-payments"] });
      toast({
        title: "Başarılı",
        description: "İşlem başarıyla oluşturuldu",
      });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "İşlem oluşturulurken bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  const updateTransactionMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertTransaction> }) => {
      const response = await apiRequest("PATCH", `/api/transactions/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/progress-payments"] });
      toast({
        title: "Başarılı",
        description: "İşlem başarıyla güncellendi",
      });
      setIsDialogOpen(false);
      setEditingTransaction(null);
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "İşlem güncellenirken bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  const deleteTransactionMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/transactions/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/progress-payments"] });
      toast({
        title: "Başarılı",
        description: "İşlem başarıyla silindi",
      });
      setDeleteTransactionId(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "İşlem silinirken bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  const form = useForm<InsertTransaction>({
    resolver: zodResolver(insertTransactionSchema),
    defaultValues: {
      projectId: "",
      type: "Gider",
      amount: "",
      date: new Date().toISOString().split("T")[0],
      description: "",
      isGrubu: "",
      rayicGrubu: "",
      invoiceNumber: "",
      expenseKind: "",
      paymentMethod: "",
      receiptNumber: "",
    },
  });

  const onSubmit = (data: InsertTransaction) => {
    const cleanedData = {
      ...data,
      description: data.description || null,
      invoiceNumber: data.invoiceNumber || null,
      subcontractorId: data.subcontractorId || null,
      customerId: data.customerId || null,
      expenseKind: data.expenseKind || null,
      incomeKind: data.incomeKind || null,
      paymentMethod: data.paymentMethod || null,
      receiptNumber: data.receiptNumber || null,
      progressPaymentId: data.progressPaymentId || null,
      isGrubu: data.isGrubu || null,
      rayicGrubu: data.rayicGrubu || null,
      // Tarih boşsa mevcut tarihi koru veya bugünü kullan
      date: data.date || (editingTransaction?.date) || new Date().toISOString().split("T")[0],
    };

    if (editingTransaction) {
      updateTransactionMutation.mutate({ id: editingTransaction.id, data: cleanedData });
    } else {
      createTransactionMutation.mutate(cleanedData);
    }
  };

  const handleAddTransaction = () => {
    setEditingTransaction(null);
    form.reset({
      projectId: activeProjectId || "",
      type: "Gider",
      amount: "",
      date: new Date().toISOString().split("T")[0],
      description: "",
      isGrubu: "",
      rayicGrubu: "",
      invoiceNumber: "",
      subcontractorId: "",
      expenseKind: "",
      paymentMethod: "",
      receiptNumber: "",
      incomeKind: "",
      checkDueDate: "",
    });
    setIsDialogOpen(true);
  };

  const handleEditTransaction = (transaction: TransactionWithProject) => {
    setEditingTransaction(transaction);
    form.reset({
      projectId: transaction.projectId,
      type: transaction.type,
      amount: transaction.amount,
      date: transaction.date,
      description: transaction.description ?? "",
      isGrubu: transaction.isGrubu,
      rayicGrubu: transaction.rayicGrubu,
      invoiceNumber: transaction.invoiceNumber ?? "",
      subcontractorId: transaction.subcontractorId ?? "",
      expenseKind: transaction.expenseKind ?? "",
      incomeKind: transaction.incomeKind ?? "",
      paymentMethod: transaction.paymentMethod ?? "",
      receiptNumber: transaction.receiptNumber ?? "",
      checkDueDate: transaction.checkDueDate ?? "",
    });
    setIsDialogOpen(true);
  };

  const handleDeleteTransaction = (id: string) => {
    setDeleteTransactionId(id);
  };

  const confirmDelete = () => {
    if (deleteTransactionId) {
      deleteTransactionMutation.mutate(deleteTransactionId);
    }
  };

  const transactionsWithProjects: TransactionWithProject[] = useMemo(() => {
    return transactions.map((transaction) => {
      const project = projects.find((p) => p.id === transaction.projectId);
      const subcontractor = transaction.subcontractorId 
        ? subcontractors.find((s) => s.id === transaction.subcontractorId)
        : null;
      return {
        ...transaction,
        projectName: project?.name || "Bilinmeyen Proje",
        subcontractorName: subcontractor?.name,
      };
    });
  }, [transactions, projects, subcontractors]);

  const filteredTransactions = transactionsWithProjects.filter((transaction) => {
    const matchesSearch =
      transaction.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      transaction.projectName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = typeFilter === "all" || transaction.type === typeFilter;
    const matchesProject =
      selectedProject === "all" || transaction.projectId === selectedProject;
    const matchesIsGrubu = isGrubuFilter === "all" || transaction.isGrubu === isGrubuFilter;
    const matchesRayicGrubu = rayicGrubuFilter === "all" || transaction.rayicGrubu === rayicGrubuFilter;
    return matchesSearch && matchesType && matchesProject && matchesIsGrubu && matchesRayicGrubu;
  });

  const incomes = transactionsWithProjects
    .filter((t) => t.type === "Gelir")
    .map((t) => ({ amount: parseFloat(t.amount), hasKDV: true }));

  const expenses = transactionsWithProjects
    .filter((t) => t.type === "Gider")
    .map((t) => ({ amount: parseFloat(t.amount), hasKDV: true }));

  const taxSummary = calculateTaxSummary(incomes, expenses, true);

  const isLoading = isLoadingTransactions || isLoadingProjects;

  // Prepare data for Excel export
  const excelData = filteredTransactions.map((transaction) => ({
    "Tarih": transaction.date,
    "Proje": transaction.projectName,
    "Tür": transaction.type,
    "Türü": transaction.type === "Gelir" 
      ? (transaction.incomeKind || "-") 
      : (transaction.expenseKind || "-"),
    "Ödeme Yöntemi": transaction.paymentMethod || "-",
    "Fatura No": transaction.invoiceNumber || "-",
    "Makbuz/Dekont No": transaction.receiptNumber || "-",
    "Tutar": parseFloat(transaction.amount).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    "İş Grubu": transaction.isGrubu || "-",
    "Rayiç Grubu": transaction.rayicGrubu || "-",
    "Açıklama": transaction.description || "-",
  }));

  return (
    <div className="space-y-6">
      <PrintHeader documentTitle="İŞLEMLER RAPORU" />
      
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-3xl font-bold">Gelir & Gider İşlemleri</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={handleAddTransaction} data-testid="button-add-transaction">
            <Plus className="h-4 w-4 mr-2" />
            Yeni İşlem Ekle
          </Button>
          <ExportToExcel 
            data={excelData} 
            filename="islemler" 
            sheetName="İşlemler"
            documentTitle="GELİR & GİDER İŞLEMLERİ"
          />
          <PrintButton 
            documentTitle="GELİR GİDER İŞLEMLERİ RAPORU" 
            transactions={filteredTransactions}
            filterInfo={typeFilter !== "all" ? `Filtre: ${typeFilter}` : undefined}
          />
          <PDFExportButton 
            documentTitle="GELİR GİDER İŞLEMLERİ RAPORU" 
            transactions={filteredTransactions}
            filterInfo={typeFilter !== "all" ? `Filtre: ${typeFilter}` : undefined}
          />
        </div>
      </div>

      <Tabs defaultValue="transactions" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="transactions" data-testid="tab-transactions-list">
            İşlem Listesi
          </TabsTrigger>
          <TabsTrigger value="taxes" data-testid="tab-tax-summary">
            <Calculator className="h-4 w-4 mr-2" />
            Vergi Hesaplama
          </TabsTrigger>
        </TabsList>

        <TabsContent value="transactions" className="space-y-6">
          <div className="flex flex-col gap-4 no-print">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="İşlem açıklaması veya proje adı ile ara..."
                  className="pl-10"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  data-testid="input-search-transactions"
                />
              </div>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-full sm:w-[150px]" data-testid="select-type-filter">
                  <SelectValue placeholder="Tür" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tümü</SelectItem>
                  <SelectItem value="Gelir">Gelir</SelectItem>
                  <SelectItem value="Gider">Gider</SelectItem>
                </SelectContent>
              </Select>
              <Select value={selectedProject} onValueChange={setSelectedProject}>
                <SelectTrigger className="w-full sm:w-[250px]" data-testid="select-project-filter-transactions">
                  <SelectValue placeholder="Proje seç" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tüm Projeler</SelectItem>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
              <Select value={isGrubuFilter} onValueChange={setIsGrubuFilter}>
                <SelectTrigger className="w-full sm:w-[280px]" data-testid="select-is-grubu-filter">
                  <SelectValue placeholder="İş Grubu" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tüm İş Grupları</SelectItem>
                  {isGrubuEnum.map((grup) => (
                    <SelectItem key={grup} value={grup}>
                      {grup}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={rayicGrubuFilter} onValueChange={setRayicGrubuFilter}>
                <SelectTrigger className="w-full sm:w-[280px]" data-testid="select-rayic-grubu-filter">
                  <SelectValue placeholder="Rayiç Grubu" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tüm Rayiç Grupları</SelectItem>
                  {rayicGrubuEnum.map((grup) => (
                    <SelectItem key={grup} value={grup}>
                      {grup}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {transactionsError && (
            <div className="text-center py-12">
              <p className="text-destructive">İşlemler yüklenirken bir hata oluştu</p>
              <p className="text-muted-foreground text-sm mt-2">{transactionsError.message}</p>
            </div>
          )}

          {isLoading && (
            <Card>
              <CardHeader>
                <CardTitle>İşlem Kayıtları</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {!isLoading && !transactionsError && filteredTransactions.length === 0 && (
            <Card>
              <CardHeader>
                <CardTitle>İşlem Kayıtları</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-center py-12">
                  <p className="text-muted-foreground text-lg">
                    {searchTerm || typeFilter !== "all" || selectedProject !== "all" || isGrubuFilter !== "all" || rayicGrubuFilter !== "all"
                      ? "İşlem bulunamadı"
                      : "Henüz işlem eklenmemiş"}
                  </p>
                  {!searchTerm && typeFilter === "all" && selectedProject === "all" && isGrubuFilter === "all" && rayicGrubuFilter === "all" && (
                    <Button onClick={handleAddTransaction} className="mt-4" data-testid="button-add-first-transaction">
                      <Plus className="h-4 w-4 mr-2" />
                      İlk İşlemi Ekle
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {!isLoading && !transactionsError && filteredTransactions.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>İşlem Kayıtları</CardTitle>
              </CardHeader>
              <CardContent>
                <TransactionTable
                  transactions={filteredTransactions}
                  onEdit={handleEditTransaction}
                  onDelete={handleDeleteTransaction}
                />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="taxes" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5" />
                Vergi Hesaplama ve Özetler
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-2">
                2025 yılı vergi oranlarına göre hesaplanmıştır. KDV %20, Kurumlar Vergisi %25
              </p>
            </CardHeader>
            <CardContent>
              <TaxSummaryPanel
                totalIncome={taxSummary.grossIncome}
                totalExpense={taxSummary.grossExpense}
                profit={taxSummary.profit}
                kdvCollected={taxSummary.kdv.collected}
                kdvPaid={taxSummary.kdv.paid}
                kdvPayable={taxSummary.kdv.netPayable}
                incomeTax={taxSummary.incomeTax.amount}
                corporateTax={taxSummary.corporateTax}
                effectiveRate={taxSummary.incomeTax.effectiveRate}
                isCompany={true}
              />
            </CardContent>
          </Card>

          <Card className="bg-muted/30">
            <CardHeader>
              <CardTitle className="text-base">Vergi Bilgilendirme</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <h4 className="font-semibold mb-1">KDV (Katma Değer Vergisi)</h4>
                <p className="text-muted-foreground">
                  Genel oran %20. Tahsil edilen KDV ile ödenen KDV arasındaki fark ay sonunda
                  beyan edilir.
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-1">Kurumlar Vergisi</h4>
                <p className="text-muted-foreground">
                  Limited şirketler için oran %25. Yıllık net kar üzerinden hesaplanır. Geçici
                  vergi 3 aylık dönemlerde beyan edilir.
                </p>
              </div>
              <div>
                <h4 className="font-semibold mb-1">Kar Dağıtım Stopajı</h4>
                <p className="text-muted-foreground">
                  Ortaklara kar dağıtımı yapıldığında %10 stopaj uygulanır.
                </p>
              </div>
              <p className="text-xs text-muted-foreground italic mt-4">
                Bu hesaplamalar bilgilendirme amaçlıdır. Kesin vergi yükümlülükleriniz için mali
                müşavirinize danışınız.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingTransaction ? "İşlem Düzenle" : "Yeni İşlem Ekle"}
            </DialogTitle>
            <DialogDescription>
              {editingTransaction
                ? "İşlem bilgilerini güncelleyin"
                : "Yeni bir gelir veya gider işlemi oluşturmak için aşağıdaki bilgileri doldurun"}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="projectId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Proje *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-transaction-project">
                            <SelectValue placeholder="Proje seçin" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {projects.map((project) => (
                            <SelectItem key={project.id} value={project.id}>
                              {project.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>İşlem Türü *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-transaction-type">
                            <SelectValue placeholder="Tür seçin" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {transactionTypeEnum.map((type) => (
                            <SelectItem key={type} value={type}>
                              {type}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tutar (TL) *</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="number"
                          step="0.01"
                          placeholder="0,00 TL"
                          data-testid="input-transaction-amount"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tarih *</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="date"
                          data-testid="input-transaction-date"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Gelir için alanlar */}
                {form.watch("type") === "Gelir" && (
                  <>
                    <FormField
                      control={form.control}
                      name="incomeKind"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Gelir Türü *</FormLabel>
                          <Select onValueChange={(val) => {
                            if (val === "__add_new__") {
                              setNewTypeCategory("incomeKind");
                              setNewTypeFieldCallback(() => field.onChange);
                              setNewTypeValue("");
                              setNewTypeDialogOpen(true);
                            } else {
                              field.onChange(val);
                            }
                          }} value={field.value || ""}>
                            <FormControl>
                              <SelectTrigger data-testid="select-transaction-income-kind">
                                <SelectValue placeholder="Gelir türü seçin" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {allIncomeKinds.map((kind) => (
                                <SelectItem key={kind} value={kind}>
                                  {kind}
                                </SelectItem>
                              ))}
                              <SelectItem value="__add_new__" className="font-medium border-t mt-1 pt-1">
                                + Yeni Tür Ekle
                              </SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="paymentMethod"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Ödeme Yöntemi</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || ""}>
                            <FormControl>
                              <SelectTrigger data-testid="select-transaction-payment-method">
                                <SelectValue placeholder="Ödeme yöntemi seçin" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {paymentMethodEnum.map((method) => (
                                <SelectItem key={method} value={method}>
                                  {method}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {form.watch("paymentMethod") === "Çek" && (
                      <FormField
                        control={form.control}
                        name="checkDueDate"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Çek Vade Tarihi</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                value={field.value ?? ""}
                                type="date"
                                data-testid="input-transaction-check-due-date"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}

                    {form.watch("incomeKind") === "Hakediş Ödemesi" && (
                      <FormField
                        control={form.control}
                        name="linkedProgressPaymentId"
                        render={({ field }) => {
                          const selectedProjectId = form.watch("projectId");
                          const projectProgressPayments = progressPayments.filter(
                            pp => pp.projectId === selectedProjectId
                          );
                          return (
                            <FormItem>
                              <FormLabel>Bağlı Hakediş</FormLabel>
                              <Select 
                                onValueChange={(value) => field.onChange(value === "__none__" ? null : value)} 
                                value={field.value || "__none__"}
                              >
                                <FormControl>
                                  <SelectTrigger data-testid="select-transaction-linked-progress-payment">
                                    <SelectValue placeholder="Hakediş seçin" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="__none__">Belirtilmedi</SelectItem>
                                  {projectProgressPayments.map((pp) => (
                                    <SelectItem key={pp.id} value={pp.id}>
                                      Hakediş #{pp.paymentNumber} - {Number(pp.netPayment || pp.amount).toLocaleString('tr-TR')} TL
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          );
                        }}
                      />
                    )}

                    {/* Müşteri bilgisi - otomatik projeden gelir */}
                    {(() => {
                      const selectedProjectId = form.watch("projectId");
                      const selectedProject = projects.find(p => p.id === selectedProjectId);
                      const projectCustomer = selectedProject?.customerId 
                        ? customers.find(c => c.id === selectedProject.customerId)
                        : null;
                      
                      return projectCustomer ? (
                        <div className="md:col-span-2 p-3 bg-muted/50 rounded-lg">
                          <span className="text-sm text-muted-foreground">Müşteri: </span>
                          <span className="font-medium">{projectCustomer.companyName ? (projectCustomer.name ? `${projectCustomer.companyName} (${projectCustomer.name})` : projectCustomer.companyName) : (projectCustomer.name ?? "")}</span>
                        </div>
                      ) : null;
                    })()}

                    <FormField
                      control={form.control}
                      name="receiptNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Makbuz/Dekont No</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              value={field.value ?? ""}
                              placeholder="Örn: MK-2024-001"
                              data-testid="input-transaction-receipt-number"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                )}

                {/* Gider için alanlar */}
                {form.watch("type") === "Gider" && (
                  <>
                    <FormField
                      control={form.control}
                      name="isGrubu"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>İş Grubu *</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || ""}>
                            <FormControl>
                              <SelectTrigger data-testid="select-transaction-is-grubu">
                                <SelectValue placeholder="İş grubu seçin" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {isGrubuEnum.map((group) => (
                                <SelectItem key={group} value={group}>
                                  {group}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="rayicGrubu"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Rayiç Grubu *</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || ""}>
                            <FormControl>
                              <SelectTrigger data-testid="select-transaction-rayic-grubu">
                                <SelectValue placeholder="Rayiç grubu seçin" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {rayicGrubuEnum.map((group) => (
                                <SelectItem key={group} value={group}>
                                  {group}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="expenseKind"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Gider Türü</FormLabel>
                          <Select onValueChange={(val) => {
                            if (val === "__add_new__") {
                              setNewTypeCategory("expenseKind");
                              setNewTypeFieldCallback(() => field.onChange);
                              setNewTypeValue("");
                              setNewTypeDialogOpen(true);
                            } else {
                              field.onChange(val);
                            }
                          }} value={field.value || ""}>
                            <FormControl>
                              <SelectTrigger data-testid="select-transaction-expense-kind">
                                <SelectValue placeholder="Gider türü seçin" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {allExpenseKinds.map((kind) => (
                                <SelectItem key={kind} value={kind}>
                                  {kind}
                                </SelectItem>
                              ))}
                              <SelectItem value="__add_new__" className="font-medium border-t mt-1 pt-1">
                                + Yeni Tür Ekle
                              </SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="paymentMethod"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Ödeme Yöntemi</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || ""}>
                            <FormControl>
                              <SelectTrigger data-testid="select-transaction-expense-payment-method">
                                <SelectValue placeholder="Ödeme yöntemi seçin" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {paymentMethodEnum.map((method) => (
                                <SelectItem key={method} value={method}>
                                  {method}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {form.watch("paymentMethod") === "Çek" && (
                      <FormField
                        control={form.control}
                        name="checkDueDate"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Çek Vade Tarihi</FormLabel>
                            <FormControl>
                              <Input
                                {...field}
                                value={field.value ?? ""}
                                type="date"
                                data-testid="input-transaction-expense-check-due-date"
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}

                    <FormField
                      control={form.control}
                      name="receiptNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Makbuz/Dekont No</FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              value={field.value ?? ""}
                              placeholder="Örn: MK-2024-001"
                              data-testid="input-transaction-expense-receipt-number"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </>
                )}

                {form.watch("type") === "Gider" && (
                  <FormField
                    control={form.control}
                    name="subcontractorId"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Taşeron/Tedarikçi</FormLabel>
                        <Select 
                          onValueChange={(value) => field.onChange(value === "__none__" ? null : value)} 
                          value={field.value || "__none__"}
                        >
                          <FormControl>
                            <SelectTrigger data-testid="select-transaction-subcontractor">
                              <SelectValue placeholder="Ödemenin yapıldığı taşeron/tedarikçi seçin" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="__none__">Belirtilmedi</SelectItem>
                            {subcontractors.map((sub) => (
                              <SelectItem key={sub.id} value={sub.id}>
                                {sub.name} {sub.type ? `(${sub.type})` : ''}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <FormField
                  control={form.control}
                  name="invoiceNumber"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Fatura Numarası</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          placeholder="Örn: FA-2024-001"
                          data-testid="input-transaction-invoice-number"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Açıklama</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          value={field.value ?? ""}
                          placeholder="İşlem açıklaması..."
                          rows={3}
                          data-testid="input-transaction-description"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsDialogOpen(false);
                    setEditingTransaction(null);
                    form.reset();
                  }}
                  data-testid="button-cancel-transaction"
                >
                  İptal
                </Button>
                <Button
                  type="submit"
                  disabled={createTransactionMutation.isPending || updateTransactionMutation.isPending}
                  data-testid="button-save-transaction"
                >
                  {(createTransactionMutation.isPending || updateTransactionMutation.isPending) && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {editingTransaction ? "Güncelle" : "Oluştur"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTransactionId} onOpenChange={(open) => !open && setDeleteTransactionId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>İşlemi Sil</AlertDialogTitle>
            <AlertDialogDescription>
              Bu işlemi silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-transaction">İptal</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleteTransactionMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-transaction"
            >
              {deleteTransactionMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Sil
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={newTypeDialogOpen} onOpenChange={setNewTypeDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>
              {newTypeCategory === "incomeKind" ? "Yeni Gelir Türü Ekle" : "Yeni Gider Türü Ekle"}
            </DialogTitle>
            <DialogDescription>
              Eklenen tür bundan sonraki tüm seçimlerde görünecektir.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Tür Adı</label>
              <Input
                value={newTypeValue}
                onChange={(e) => setNewTypeValue(e.target.value)}
                placeholder={newTypeCategory === "incomeKind" ? "Örn: Kira Geliri" : "Örn: Nakliye Gideri"}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleAddNewType(); } }}
                data-testid="input-new-type-value"
                autoFocus
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewTypeDialogOpen(false)} data-testid="button-cancel-new-type">
              İptal
            </Button>
            <Button onClick={handleAddNewType} disabled={!newTypeValue.trim() || addTypeMutation.isPending} data-testid="button-save-new-type">
              {addTypeMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Ekle
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
