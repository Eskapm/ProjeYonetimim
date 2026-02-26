import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useProjectContext } from "@/hooks/use-project-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, Calendar as CalendarIcon, Loader2, Edit2, Trash2, FileText, TrendingUp, TrendingDown, Eye, CheckCircle, Users, Building2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { 
  insertProgressPaymentSchema, 
  progressPaymentStatusEnum,
  type InsertProgressPayment, 
  type ProgressPayment, 
  type Project,
  type Transaction,
  type Contract,
  type Customer,
  type Subcontractor,
  type ContractLineItem
} from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { format, parseISO } from "date-fns";
import { tr } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { PrintHeader } from "@/components/print-header";
import { formatDate } from "@/lib/format";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PrintButton } from "@/components/print-button";
import { ExportToExcel } from "@/components/export-to-excel";

export default function Hakedis() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedProject, setSelectedProject] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<ProgressPayment | null>(null);
  const [deletePaymentId, setDeletePaymentId] = useState<string | null>(null);
  const [selectedTransactionIds, setSelectedTransactionIds] = useState<string[]>([]);
  const [viewingPaymentDetail, setViewingPaymentDetail] = useState<ProgressPayment | null>(null);
  // Birim fiyatlı sözleşme için iş kalemleri miktarları
  const [lineItemQuantities, setLineItemQuantities] = useState<Record<string, string>>({});
  // Yeni iş kalemi ekleme dialog'u
  const [isAddLineItemDialogOpen, setIsAddLineItemDialogOpen] = useState(false);
  const [newLineItem, setNewLineItem] = useState({
    itemName: "",
    unit: "",
    unitPrice: "",
    quantity: ""
  });
  const { toast} = useToast();
  const { activeProjectId, activeProject } = useProjectContext();

  // Sync filter with active project
  useEffect(() => {
    setSelectedProject(activeProjectId || "all");
  }, [activeProjectId]);

  // Fetch progress payments
  const { data: payments = [], isLoading: isLoadingPayments, error: paymentsError } = useQuery<ProgressPayment[]>({
    queryKey: ["/api/progress-payments"],
  });

  // Fetch projects
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Fetch transactions
  const { data: allTransactions = [] } = useQuery<Transaction[]>({
    queryKey: ["/api/transactions"],
  });

  // Fetch contracts
  const { data: contracts = [] } = useQuery<Contract[]>({
    queryKey: ["/api/contracts"],
  });

  // Fetch customers
  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ["/api/customers"],
  });

  // Fetch subcontractors
  const { data: subcontractors = [] } = useQuery<Subcontractor[]>({
    queryKey: ["/api/subcontractors"],
  });

  // Create form first (needed for watchedContractId)
  const form = useForm<InsertProgressPayment>({
    resolver: zodResolver(insertProgressPaymentSchema),
    defaultValues: {
      projectId: "",
      paymentNumber: 1,
      date: new Date().toISOString().split("T")[0],
      description: "",
      amount: "0",
      receivedAmount: "0",
      status: "Bekliyor",
      transactionIds: [],
      paymentDirection: "Müşteriye",
      contractId: null,
      customerId: null,
      subcontractorId: null,
    },
  });

  // Watch contract ID for line items
  const watchedContractIdForItems = form.watch("contractId");
  const selectedContract = contracts.find(c => c.id === watchedContractIdForItems);
  const isUnitPriceContract = selectedContract?.contractType === "Birim Fiyatlı";

  // Fetch contract line items for unit price contracts
  const { data: contractLineItems = [] } = useQuery<ContractLineItem[]>({
    queryKey: ["/api/contracts", watchedContractIdForItems, "line-items"],
    queryFn: async () => {
      if (!watchedContractIdForItems) return [];
      const response = await fetch(`/api/contracts/${watchedContractIdForItems}/line-items`, {
        credentials: "include"
      });
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!watchedContractIdForItems && isUnitPriceContract,
  });

  // Fetch previous quantities for cumulative calculation
  const { data: previousQuantities = {} } = useQuery<Record<string, string>>({
    queryKey: ["/api/progress-payments/previous-quantities", watchedContractIdForItems],
    queryFn: async () => {
      if (!watchedContractIdForItems) return {};
      const response = await fetch(`/api/progress-payments/previous-quantities/${watchedContractIdForItems}`, {
        credentials: "include"
      });
      if (!response.ok) return {};
      return response.json();
    },
    enabled: !!watchedContractIdForItems && isUnitPriceContract,
  });

  // Initialize line item quantities when contract line items load
  // Sadece yeni kayıt oluşturulurken çalış (düzenleme modunda değilse)
  useEffect(() => {
    if (contractLineItems.length > 0 && isUnitPriceContract && !editingPayment) {
      const initialQuantities: Record<string, string> = {};
      contractLineItems.forEach(item => {
        initialQuantities[item.id] = "0";
      });
      setLineItemQuantities(initialQuantities);
    }
  }, [contractLineItems, isUnitPriceContract, editingPayment]);

  // Calculate total for unit price contract
  const unitPriceTotal = useMemo(() => {
    if (!isUnitPriceContract) return 0;
    let total = 0;
    
    // Add contract line items
    contractLineItems.forEach(item => {
      const qty = parseFloat(lineItemQuantities[item.id] || "0");
      const unitPrice = parseFloat(item.unitPrice);
      total += qty * unitPrice;
    });
    
    // Add custom line items
    Object.keys(lineItemQuantities).forEach(key => {
      if (key.startsWith("new_")) {
        const qty = parseFloat(lineItemQuantities[key] || "0");
        const priceKey = key.replace("new_", "newPrice_");
        const unitPrice = parseFloat(lineItemQuantities[priceKey] || "0");
        total += qty * unitPrice;
      }
    });
    
    return total;
  }, [lineItemQuantities, contractLineItems, isUnitPriceContract]);

  // Update form amount when unit price total changes
  useEffect(() => {
    if (isUnitPriceContract) {
      form.setValue("amount", unitPriceTotal.toFixed(2));
    }
  }, [unitPriceTotal, isUnitPriceContract, form]);

  // Filter all transactions (income and expense) for selected project
  // Sadece hakedişe dahil edilmemiş veya şu an düzenlenen hakedişe ait transaction'ları göster
  const projectTransactions = useMemo(() => {
    const projectId = form.watch("projectId");
    if (!projectId) return [];
    
    return allTransactions.filter(
      (t) => t.projectId === projectId && 
             (!t.progressPaymentId || t.progressPaymentId === editingPayment?.id)
    );
  }, [allTransactions, form.watch("projectId"), editingPayment?.id]);

  // Calculate remaining advance for selected project
  const remainingAdvance = useMemo(() => {
    const selectedProjectId = form.watch("projectId");
    if (!selectedProjectId) return { total: 0, used: 0, remaining: 0 };
    
    const project = projects.find(p => p.id === selectedProjectId);
    const totalAdvance = parseFloat(project?.advancePayment as string || "0");
    
    // Sum all advance deductions for this project (excluding current editing payment)
    const usedAdvance = payments
      .filter(p => p.projectId === selectedProjectId && p.id !== editingPayment?.id)
      .reduce((sum, p) => sum + parseFloat(p.advanceDeduction as string || "0"), 0);
    
    return {
      total: totalAdvance,
      used: usedAdvance,
      remaining: totalAdvance - usedAdvance
    };
  }, [form.watch("projectId"), projects, payments, editingPayment]);

  // Calculate amounts from selected transactions
  // Gelirler (Income) -> Tahsil Edilen tutara ekle
  // Giderler (Expense) -> Brüt Tutar'a ekle
  useEffect(() => {
    let incomeTotal = 0;
    let expenseTotal = 0;
    
    selectedTransactionIds.forEach((id) => {
      const transaction = allTransactions.find((t) => t.id === id);
      if (transaction) {
        const amount = parseFloat(transaction.amount as string);
        if (transaction.type === "Gelir") {
          incomeTotal += amount;
        } else if (transaction.type === "Gider") {
          expenseTotal += amount;
        }
      }
    });
    
    // Giderler toplamı = Amount (Brüt Tutar'ın hesaplanması için baz)
    form.setValue("amount", expenseTotal.toFixed(2));
    
    // Gelirler toplamı = Tahsil Edilen (otomatik hesaplanan)
    form.setValue("receivedAmount", incomeTotal.toFixed(2));
  }, [selectedTransactionIds, allTransactions, form]);

  // Watch projectId for auto-fill when project changes in the form
  const watchedProjectId = form.watch("projectId");

  // Auto-fill when project changes (only for new payments)
  useEffect(() => {
    if (!editingPayment && watchedProjectId && isDialogOpen) {
      const project = projects.find(p => p.id === watchedProjectId);
      if (project) {
        // Müşteriye yönü için müşteriyi projeden al
        const paymentDirection = form.watch("paymentDirection");
        if (paymentDirection === "Müşteriye" && project.customerId) {
          form.setValue("customerId", project.customerId);
        }
        
        // Projenin sözleşmesini otomatik seç (tek sözleşme varsa)
        const projectContracts = contracts.filter(c => c.projectId === watchedProjectId);
        if (projectContracts.length === 1) {
          const contract = projectContracts[0];
          form.setValue("contractId", contract.id);
          // Sözleşme tipine göre müteahhitlik oranı
          if (contract.contractType === "Maliyet + Kar") {
            form.setValue("contractorFeeRate", contract.profitMargin || "0");
          } else {
            form.setValue("contractorFeeRate", "0");
          }
          form.setValue("advanceDeductionRate", contract.advanceDeductionRate || "0");
        } else {
          // Birden fazla sözleşme varsa veya hiç yoksa projeden al
          form.setValue("contractorFeeRate", "0");
          form.setValue("advanceDeductionRate", project.advanceDeductionRate || "0");
        }
        
        // Auto-increment payment number - calculate inline
        const projectPayments = payments.filter(p => p.projectId === watchedProjectId);
        const nextPaymentNumber = projectPayments.length === 0 ? 1 : Math.max(...projectPayments.map(p => p.paymentNumber)) + 1;
        form.setValue("paymentNumber", nextPaymentNumber);
      }
    }
  }, [watchedProjectId, projects, payments, contracts, editingPayment, isDialogOpen]);

  // Watch contractId for auto-fill when contract changes
  const watchedContractId = form.watch("contractId");
  
  // Auto-fill rates from contract when contract is selected and reset line items
  useEffect(() => {
    if (watchedContractId && isDialogOpen) {
      const contract = contracts.find(c => c.id === watchedContractId);
      if (contract) {
        // Sözleşme tipine göre müteahhitlik oranı
        if (contract.contractType === "Maliyet + Kar") {
          const profitMargin = contract.profitMargin ? String(contract.profitMargin) : "0";
          form.setValue("contractorFeeRate", profitMargin);
        } else {
          form.setValue("contractorFeeRate", "0");
        }
        const advanceRate = contract.advanceDeductionRate ? String(contract.advanceDeductionRate) : "0";
        form.setValue("advanceDeductionRate", advanceRate);
        
        // Sözleşme değiştiğinde custom line items'ı temizle
        // Düzenleme modunda aynı sözleşme ise sıfırlama yapma (handleEditPayment'ta zaten yükleniyor)
        if (!editingPayment || editingPayment.contractId !== watchedContractId) {
          setLineItemQuantities({});
        }
      }
    }
  }, [watchedContractId, contracts, isDialogOpen, form, editingPayment]);

  // Auto-set advance deduction rate to 0 if no remaining advance
  useEffect(() => {
    if (remainingAdvance.remaining <= 0) {
      form.setValue("advanceDeductionRate", "0");
    }
  }, [remainingAdvance.remaining, form]);

  // Create payment mutation
  const createPaymentMutation = useMutation({
    mutationFn: async (data: InsertProgressPayment) => {
      const response = await apiRequest("POST", "/api/progress-payments", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/progress-payments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] }); // Transaction'ların progressPaymentId'si güncellendiği için
      toast({
        title: "Başarılı",
        description: "Hakediş kaydı başarıyla oluşturuldu",
      });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "Hakediş oluşturulurken bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  // Update payment mutation
  const updatePaymentMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertProgressPayment> }) => {
      const response = await apiRequest("PATCH", `/api/progress-payments/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/progress-payments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] }); // Transaction'ların progressPaymentId'si güncellendiği için
      toast({
        title: "Başarılı",
        description: "Hakediş kaydı başarıyla güncellendi",
      });
      setIsDialogOpen(false);
      setEditingPayment(null);
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "Hakediş güncellenirken bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  // Delete payment mutation
  const deletePaymentMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/progress-payments/${id}`);
      if (!response.ok) throw new Error("Hakediş silinemedi");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/progress-payments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] }); // Transaction'ların progressPaymentId'si null yapıldığı için
      toast({
        title: "Başarılı",
        description: "Hakediş kaydı başarıyla silindi",
      });
      setDeletePaymentId(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "Hakediş silinirken bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  // Approve payment mutation (creates linked transaction)
  const approvePaymentMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("POST", `/api/progress-payments/${id}/approve`);
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Hakediş onaylanamadı");
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/progress-payments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      toast({
        title: "Başarılı",
        description: `Hakediş onaylandı ve ${data.payment?.paymentDirection === "Müşteriye" ? "gelir" : "gider"} işlemi oluşturuldu`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "Hakediş onaylanırken bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  // Filter payments
  const filteredPayments = useMemo(() => {
    return payments.filter((payment) => {
      const project = projects.find(p => p.id === payment.projectId);
      const projectName = project?.name || "";
      const matchesSearch =
        searchTerm === "" ||
        projectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        payment.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
        payment.paymentNumber.toString().includes(searchTerm);

      const matchesProject = selectedProject === "all" || payment.projectId === selectedProject;
      const matchesStatus = selectedStatus === "all" || payment.status === selectedStatus;

      return matchesSearch && matchesProject && matchesStatus;
    });
  }, [payments, projects, searchTerm, selectedProject, selectedStatus]);

  // Calculate summary statistics
  const summary = useMemo(() => {
    const totalAmount = filteredPayments.reduce((sum, p) => sum + parseFloat(p.amount as string), 0);
    const totalReceived = filteredPayments.reduce((sum, p) => sum + parseFloat(p.receivedAmount as string), 0);
    // Bekleyen ödeme = TÜM kayıtlar için (Net Ödeme - Tahsil Edilen) toplamı
    // Sadece pozitif bakiyeleri (henüz tahsil edilmemiş tutarlar) topla
    // Fallback to amount if netPayment is not available (legacy records)
    const pendingAmount = filteredPayments
      .reduce((sum, p) => {
        const netPayment = parseFloat(p.netPayment as string || p.amount as string || "0");
        const received = parseFloat(p.receivedAmount as string || "0");
        const balance = netPayment - received;
        // Sadece pozitif bakiyeleri topla (henüz ödenmemiş tutarlar)
        return sum + (balance > 0 ? balance : 0);
      }, 0);

    return { totalAmount, totalReceived, pendingAmount };
  }, [filteredPayments]);

  // Calculate next payment number for a project
  const getNextPaymentNumber = (projectId: string): number => {
    if (!projectId) return 1;
    const projectPayments = payments.filter(p => p.projectId === projectId);
    if (projectPayments.length === 0) return 1;
    const maxNumber = Math.max(...projectPayments.map(p => p.paymentNumber));
    return maxNumber + 1;
  };

  // Handlers
  const handleAddPayment = () => {
    const projectId = activeProjectId || "";
    const project = projectId ? projects.find(p => p.id === projectId) : null;
    const nextPaymentNumber = getNextPaymentNumber(projectId);
    
    // Projenin sözleşmesini bul (tek sözleşme varsa)
    const projectContracts = contracts.filter(c => c.projectId === projectId);
    const autoContract = projectContracts.length === 1 ? projectContracts[0] : null;
    
    // Sözleşme tipine göre müteahhitlik oranı
    let contractorFeeRate = "0";
    let advanceDeductionRate = project?.advanceDeductionRate || "0";
    
    if (autoContract) {
      if (autoContract.contractType === "Maliyet + Kar") {
        contractorFeeRate = autoContract.profitMargin || "0";
      }
      advanceDeductionRate = autoContract.advanceDeductionRate || "0";
    }
    
    form.reset({
      projectId: projectId,
      paymentNumber: nextPaymentNumber,
      date: new Date().toISOString().split("T")[0],
      description: "",
      amount: "0",
      receivedAmount: "0",
      status: "Bekliyor",
      transactionIds: [],
      contractorFeeRate: contractorFeeRate,
      advanceDeductionRate: advanceDeductionRate,
      paymentDirection: "Müşteriye",
      contractId: autoContract?.id || null,
      customerId: project?.customerId || null,
      subcontractorId: null,
    });
    setSelectedTransactionIds([]);
    setEditingPayment(null);
    setIsDialogOpen(true);
  };

  const handleEditPayment = async (payment: ProgressPayment) => {
    setEditingPayment(payment);
    const txIds = (payment.transactionIds as string[]) || [];
    setSelectedTransactionIds(txIds);
    
    // Birim fiyatlı sözleşme için mevcut iş kalemlerini yükle
    // Not: payment.contractType doğrudan ProgressPayment'ta yok, sözleşmeden kontrol et
    const paymentContract = contracts.find(c => c.id === payment.contractId);
    if (paymentContract?.contractType === "Birim Fiyatlı" && payment.contractId) {
      try {
        const response = await fetch(`/api/progress-payments/${payment.id}/line-items`, {
          credentials: "include"
        });
        if (response.ok) {
          const existingLineItems = await response.json();
          const quantities: Record<string, string> = {};
          existingLineItems.forEach((item: any) => {
            if (item.contractLineItemId) {
              // Sözleşme iş kalemi
              quantities[item.contractLineItemId] = item.currentQuantity || "0";
            } else {
              // Sözleşme dışı kalem
              const newIndex = item.id || Date.now().toString();
              quantities[`newName_${newIndex}`] = item.itemName;
              quantities[`newUnit_${newIndex}`] = item.unit;
              quantities[`newPrice_${newIndex}`] = item.unitPrice;
              quantities[`new_${newIndex}`] = item.currentQuantity || "0";
            }
          });
          setLineItemQuantities(quantities);
        }
      } catch (error) {
        console.error("Error loading line items:", error);
        setLineItemQuantities({});
      }
    } else {
      setLineItemQuantities({});
    }
    
    form.reset({
      projectId: payment.projectId,
      paymentNumber: payment.paymentNumber,
      date: payment.date as string,
      description: payment.description,
      amount: payment.amount as string,
      receivedAmount: payment.receivedAmount as string,
      status: payment.status,
      transactionIds: txIds,
      contractorFeeRate: payment.contractorFeeRate as string,
      grossAmount: payment.grossAmount as string,
      advanceDeductionRate: payment.advanceDeductionRate as string,
      advanceDeduction: payment.advanceDeduction as string,
      netPayment: payment.netPayment as string,
      paymentDirection: payment.paymentDirection || "Müşteriye",
      contractId: payment.contractId || null,
      customerId: payment.customerId || null,
      subcontractorId: payment.subcontractorId || null,
    });
    setIsDialogOpen(true);
  };

  const handleDeletePayment = (id: string) => {
    setDeletePaymentId(id);
  };

  const confirmDelete = () => {
    if (deletePaymentId) {
      deletePaymentMutation.mutate(deletePaymentId);
    }
  };

  const onSubmit = async (data: InsertProgressPayment) => {
    // Yön bazlı validation
    if (data.paymentDirection === "Taşeron/Tedarikçiye" && !data.subcontractorId) {
      toast({
        title: "Uyarı",
        description: "Taşeron/Tedarikçiye hakediş için taşeron/tedarikçi seçmelisiniz",
        variant: "destructive",
      });
      return;
    }
    
    // Birim fiyatlı sözleşme için iş kalemlerini hazırla
    const lineItemsToSave: Array<{
      contractLineItemId?: string;
      sequenceNo: number;
      itemName: string;
      unit: string;
      contractQuantity: string;
      previousQuantity: string;
      currentQuantity: string;
      cumulativeQuantity: string;
      unitPrice: string;
      currentTotal: string;
      cumulativeTotal: string;
      isOutOfContract?: boolean;
    }> = [];
    
    if (isUnitPriceContract) {
      let seqNo = 1;
      
      // Sözleşme iş kalemlerinden sıfır olmayan miktarları ekle
      contractLineItems.forEach(item => {
        const currentQty = parseFloat(lineItemQuantities[item.id] || "0");
        if (currentQty > 0) {
          const previousQty = parseFloat(previousQuantities[item.id] || "0");
          const cumulativeQty = previousQty + currentQty;
          const unitPrice = parseFloat(item.unitPrice);
          
          lineItemsToSave.push({
            contractLineItemId: item.id,
            sequenceNo: seqNo++,
            itemName: item.itemName,
            unit: item.unit,
            contractQuantity: item.quantity,
            previousQuantity: previousQty.toString(),
            currentQuantity: currentQty.toString(),
            cumulativeQuantity: cumulativeQty.toString(),
            unitPrice: item.unitPrice,
            currentTotal: (currentQty * unitPrice).toFixed(2),
            cumulativeTotal: (cumulativeQty * unitPrice).toFixed(2),
          });
        }
      });
      
      // Sözleşme dışı iş kalemlerini ekle
      const newItemKeys = Object.keys(lineItemQuantities).filter(key => key.startsWith("newName_"));
      for (const nameKey of newItemKeys) {
        const itemIndex = nameKey.replace("newName_", "");
        const qty = parseFloat(lineItemQuantities[`new_${itemIndex}`] || "0");
        
        if (qty > 0) {
          const itemName = lineItemQuantities[nameKey] || "";
          const unit = lineItemQuantities[`newUnit_${itemIndex}`] || "";
          const unitPrice = parseFloat(lineItemQuantities[`newPrice_${itemIndex}`] || "0");
          
          lineItemsToSave.push({
            sequenceNo: seqNo++,
            itemName,
            unit,
            contractQuantity: "0", // Sözleşme dışı
            previousQuantity: "0",
            currentQuantity: qty.toString(),
            cumulativeQuantity: qty.toString(),
            unitPrice: unitPrice.toString(),
            currentTotal: (qty * unitPrice).toFixed(2),
            cumulativeTotal: (qty * unitPrice).toFixed(2),
            isOutOfContract: true,
          });
        }
      }
    }
    
    const submitData = {
      ...data,
      transactionIds: isUnitPriceContract ? [] : selectedTransactionIds,
      contractType: selectedContract?.contractType,
    };
    
    try {
      if (editingPayment) {
        await updatePaymentMutation.mutateAsync({ id: editingPayment.id, data: submitData });
        // Birim fiyatlı için iş kalemlerini kaydet (boş liste bile olsa eski kalemleri silmek için)
        if (isUnitPriceContract) {
          await saveLineItems(editingPayment.id, lineItemsToSave);
        }
      } else {
        const response = await createPaymentMutation.mutateAsync(submitData);
        // Birim fiyatlı için iş kalemlerini kaydet
        if (isUnitPriceContract && response?.id) {
          await saveLineItems(response.id, lineItemsToSave);
        }
      }
    } catch (error) {
      // Hata zaten mutation onError'da handle ediliyor
      console.error("Submit error:", error);
    }
  };

  // İş kalemlerini kaydet ve sözleşme dışı kalemleri sözleşmeye ekle
  const saveLineItems = async (paymentId: string, items: any[]) => {
    try {
      // Önce mevcut iş kalemlerini sil
      await apiRequest("DELETE", `/api/progress-payments/${paymentId}/line-items`);
      
      // Sadece kalem varsa bulk insert yap (boş array ile POST yapmayı engelle)
      if (items.length > 0) {
        await apiRequest("POST", `/api/progress-payments/${paymentId}/line-items/bulk`, { items });
      }
      
      // Sözleşme dışı kalemleri sözleşmeye ekle
      const outOfContractItems = items.filter(item => item.isOutOfContract);
      if (outOfContractItems.length > 0 && watchedContractIdForItems) {
        // Mevcut sözleşme iş kalemlerinin sayısını al
        const existingItems = await fetch(`/api/contracts/${watchedContractIdForItems}/line-items`, {
          credentials: "include"
        }).then(r => r.json());
        
        let maxSeqNo = existingItems.length > 0 
          ? Math.max(...existingItems.map((i: any) => i.sequenceNo)) 
          : 0;
        
        for (const item of outOfContractItems) {
          const contractItem = {
            sequenceNo: ++maxSeqNo,
            itemName: `${item.itemName} (Sözleşme Dışı)`,
            unit: item.unit,
            quantity: item.currentQuantity,
            unitPrice: item.unitPrice,
            total: item.currentTotal,
          };
          
          await apiRequest("POST", `/api/contracts/${watchedContractIdForItems}/line-items`, contractItem);
        }
        
        // Sözleşme iş kalemlerini yenile
        queryClient.invalidateQueries({ queryKey: ["/api/contracts", watchedContractIdForItems, "line-items"] });
      }
      
      queryClient.invalidateQueries({ queryKey: ["/api/progress-payments"] });
    } catch (error) {
      console.error("Error saving line items:", error);
    }
  };

  // Yeni iş kalemi ekleme
  const handleAddNewLineItem = () => {
    if (!newLineItem.itemName || !newLineItem.unit || !newLineItem.unitPrice) {
      toast({
        title: "Uyarı",
        description: "Lütfen tüm alanları doldurun",
        variant: "destructive",
      });
      return;
    }
    
    const newIndex = Date.now().toString();
    setLineItemQuantities(prev => ({
      ...prev,
      [`newName_${newIndex}`]: newLineItem.itemName,
      [`newUnit_${newIndex}`]: newLineItem.unit,
      [`newPrice_${newIndex}`]: newLineItem.unitPrice,
      [`new_${newIndex}`]: newLineItem.quantity || "0",
    }));
    
    setNewLineItem({ itemName: "", unit: "", unitPrice: "", quantity: "" });
    setIsAddLineItemDialogOpen(false);
    
    toast({
      title: "Başarılı",
      description: "İş kalemi eklendi. Kayıt yapıldığında sözleşmeye de eklenecektir.",
    });
  };

  return (
    <div className="space-y-6">
      <PrintHeader documentTitle="HAKEDİŞ LİSTESİ" />
      
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-3xl font-bold">Hakediş</h1>
          <p className="text-muted-foreground mt-1">Proje bazlı hakediş ve ödeme yönetimi</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={handleAddPayment} data-testid="button-add-payment">
            <Plus className="h-4 w-4 mr-2" />
            Yeni Hakediş Ekle
          </Button>
          <ExportToExcel
            data={filteredPayments.map((payment) => {
              const projectName = projects.find(p => p.id === payment.projectId)?.name || "-";
              return {
                "Hakediş No": payment.paymentNumber,
                "Proje": projectName,
                "Tarih": format(parseISO(payment.date as string), "dd.MM.yyyy"),
                "Brüt Tutar": parseFloat(payment.grossAmount || "0"),
                "Avans Kesinti Oranı (%)": parseFloat(payment.advanceDeductionRate || "0"),
                "Avans Kesintisi": parseFloat(payment.advanceDeduction || "0"),
                "Net Ödeme": parseFloat(payment.netPayment || "0"),
                "Durum": payment.status,
                "Açıklama": payment.description || "",
              };
            })}
            filename="hakedis"
            sheetName="Hakediş"
            documentTitle="HAKEDİŞ LİSTESİ"
          />
          <PrintButton />
        </div>
      </div>

      <div className="flex flex-col gap-4 no-print">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Proje, açıklama veya hakediş numarasında ara..."
              className="pl-10"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              data-testid="input-search-payment"
            />
          </div>
          <Select value={selectedProject} onValueChange={setSelectedProject}>
            <SelectTrigger className="w-full sm:w-[200px]" data-testid="select-project-filter">
              <SelectValue placeholder="Proje" />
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
          <Select value={selectedStatus} onValueChange={setSelectedStatus}>
            <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-status-filter">
              <SelectValue placeholder="Durum" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tüm Durumlar</SelectItem>
              {progressPaymentStatusEnum.map((status) => (
                <SelectItem key={status} value={status}>
                  {status}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Toplam Hakediş</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold font-mono" data-testid="text-total-amount">
                {summary.totalAmount.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {filteredPayments.length} kayıt
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Tahsil Edilen</CardTitle>
              <TrendingUp className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold font-mono text-green-600" data-testid="text-total-received">
                {summary.totalReceived.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Toplam ödenen tutar
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-1 space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Bekleyen Ödeme</CardTitle>
              <TrendingDown className="h-4 w-4 text-orange-600" />
            </CardHeader>
            <CardContent>
              <div className="text-xl sm:text-2xl font-bold font-mono text-orange-600" data-testid="text-pending-amount">
                {summary.pendingAmount.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Ödenmemiş tutar
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Payments Table */}
      <Card>
        <CardHeader>
          <CardTitle>Hakediş Listesi</CardTitle>
          <CardDescription>
            Tüm proje hakedişleri ve ödeme durumları
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingPayments ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : paymentsError ? (
            <div className="py-12 text-center text-destructive">
              Veriler yüklenirken bir hata oluştu
            </div>
          ) : filteredPayments.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              {payments.length === 0 ? "Henüz hakediş kaydı eklenmemiş" : "Hakediş kaydı bulunamadı"}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Hakediş No</TableHead>
                    <TableHead className="hidden sm:table-cell">Proje</TableHead>
                    <TableHead className="hidden sm:table-cell">Yön</TableHead>
                    <TableHead className="hidden md:table-cell">Tarih</TableHead>
                    <TableHead className="text-right">Tutar</TableHead>
                    <TableHead className="hidden lg:table-cell text-right">Müt. %</TableHead>
                    <TableHead className="hidden lg:table-cell text-right">Brüt Tutar</TableHead>
                    <TableHead className="hidden lg:table-cell text-right">Avans Kesinti</TableHead>
                    <TableHead className="hidden md:table-cell text-right">Net Ödeme</TableHead>
                    <TableHead className="hidden lg:table-cell text-right">Tahsil</TableHead>
                    <TableHead className="hidden md:table-cell text-right">Bakiye</TableHead>
                    <TableHead className="hidden sm:table-cell">Durum</TableHead>
                    <TableHead className="text-right no-print">İşlemler</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPayments.map((payment) => {
                    const project = projects.find(p => p.id === payment.projectId);
                    const amount = parseFloat(payment.amount as string);
                    const contractorFeeRate = parseFloat(payment.contractorFeeRate as string) || 0;
                    const grossAmount = parseFloat(payment.grossAmount as string) || (amount + (amount * contractorFeeRate / 100));
                    const advanceDeduction = parseFloat(payment.advanceDeduction as string) || 0;
                    // Fallback to grossAmount - advanceDeduction if netPayment is not set (legacy records)
                    const netPayment = parseFloat(payment.netPayment as string || "0") || (grossAmount - advanceDeduction);
                    const receivedAmount = parseFloat(payment.receivedAmount as string || "0");
                    const balance = netPayment - receivedAmount;
                    
                    return (
                      <TableRow key={payment.id} data-testid={`row-payment-${payment.id}`}>
                        <TableCell className="font-medium text-sm">{payment.paymentNumber}</TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <Badge variant="outline">
                            {project?.name || "Bilinmiyor"}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <Badge 
                            variant={payment.paymentDirection === "Müşteriye" ? "default" : "secondary"}
                            className={payment.paymentDirection === "Müşteriye" ? "bg-green-600" : "bg-orange-600"}
                          >
                            {payment.paymentDirection === "Müşteriye" ? "Müşteriye" : "Taşerona"}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-sm whitespace-nowrap">
                          {formatDate(payment.date as string)}
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm whitespace-nowrap">
                          {amount.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-right font-mono text-sm text-muted-foreground">
                          {contractorFeeRate > 0 ? `%${contractorFeeRate.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}` : "-"}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-right font-mono font-semibold text-sm whitespace-nowrap">
                          {grossAmount.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-right font-mono text-destructive text-sm whitespace-nowrap">
                          {advanceDeduction > 0 ? `-${advanceDeduction.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL` : "-"}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-right font-mono font-semibold text-sm whitespace-nowrap">
                          {netPayment.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-right font-mono text-sm whitespace-nowrap">
                          {receivedAmount.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-right font-mono font-semibold text-sm whitespace-nowrap">
                          <span className={balance > 0 ? "text-orange-600" : balance < 0 ? "text-green-600" : ""}>
                            {balance.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                          </span>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <Badge 
                            variant={
                              payment.status === "Ödendi" ? "default" : 
                              payment.status === "Kısmi Ödendi" ? "secondary" : 
                              "outline"
                            }
                          >
                            {payment.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right no-print">
                          <div className="flex items-center justify-end gap-2">
                            {!payment.linkedTransactionId && payment.status !== "Ödendi" && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => approvePaymentMutation.mutate(payment.id)}
                                disabled={approvePaymentMutation.isPending}
                                data-testid={`button-approve-${payment.id}`}
                                title="Onayla ve işlem oluştur"
                                className="text-green-600 hover:text-green-700"
                              >
                                {approvePaymentMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <CheckCircle className="h-4 w-4" />
                                )}
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setViewingPaymentDetail(payment)}
                              data-testid={`button-view-${payment.id}`}
                              title="Detayları görüntüle"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEditPayment(payment)}
                              data-testid={`button-edit-${payment.id}`}
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeletePayment(payment.id)}
                              data-testid={`button-delete-${payment.id}`}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              
              {/* Özet Bilgiler - Sadece yazdırmada görünür */}
              {filteredPayments.length > 0 && (
                <div className="mt-8 pt-6 border-t-2 border-border print-only">
                  <div className="grid grid-cols-3 gap-6 max-w-3xl ml-auto">
                    <div className="text-right">
                      <div className="text-sm text-muted-foreground mb-1">Toplam Hakediş</div>
                      <div className="text-xl sm:text-2xl font-bold">
                        {summary.totalAmount.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-muted-foreground mb-1">Tahsil Edilen</div>
                      <div className="text-2xl font-bold text-green-600 whitespace-nowrap">
                        {summary.totalReceived.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-muted-foreground mb-1">Bekleyen Ödeme</div>
                      <div className="text-2xl font-bold text-orange-600 whitespace-nowrap">
                        {summary.pendingAmount.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Form Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingPayment ? "Hakediş Kaydını Düzenle" : "Yeni Hakediş Kaydı"}
            </DialogTitle>
            <DialogDescription>
              Hakediş bilgilerini girin. * işaretli alanlar zorunludur.
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Project */}
                <FormField
                  control={form.control}
                  name="projectId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Proje *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-project">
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

                {/* Payment Direction */}
                <FormField
                  control={form.control}
                  name="paymentDirection"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Hakediş Yönü *</FormLabel>
                      <Select 
                        onValueChange={(value) => {
                          field.onChange(value);
                          const projectId = form.watch("projectId");
                          const project = projects.find(p => p.id === projectId);
                          
                          if (value === "Müşteriye") {
                            form.setValue("subcontractorId", null);
                            // Müşteriye yönünde müşteriyi projeden al
                            if (project?.customerId) {
                              form.setValue("customerId", project.customerId);
                            }
                            // Projenin sözleşmesini otomatik seç
                            const projectContracts = contracts.filter(c => c.projectId === projectId);
                            if (projectContracts.length === 1) {
                              const contract = projectContracts[0];
                              form.setValue("contractId", contract.id);
                              // Sözleşme tipine göre müteahhitlik oranı
                              if (contract.contractType === "Maliyet + Kar") {
                                form.setValue("contractorFeeRate", contract.profitMargin || "0");
                              } else {
                                form.setValue("contractorFeeRate", "0");
                              }
                              form.setValue("advanceDeductionRate", contract.advanceDeductionRate || "0");
                            }
                          } else {
                            form.setValue("customerId", null);
                          }
                        }} 
                        value={field.value || "Müşteriye"}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-payment-direction">
                            <SelectValue placeholder="Hakediş yönü seçin" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Müşteriye">
                            <div className="flex items-center gap-2">
                              <Users className="h-4 w-4 text-green-600" />
                              <span>Müşteriye (Gelir)</span>
                            </div>
                          </SelectItem>
                          <SelectItem value="Taşeron/Tedarikçiye">
                            <div className="flex items-center gap-2">
                              <Building2 className="h-4 w-4 text-orange-600" />
                              <span>Taşeron/Tedarikçiye (Gider)</span>
                            </div>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        {form.watch("paymentDirection") === "Müşteriye" 
                          ? "Onaylandığında gelir işlemi oluşturulur" 
                          : "Onaylandığında gider işlemi oluşturulur"}
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Contract Selection */}
                <FormField
                  control={form.control}
                  name="contractId"
                  render={({ field }) => {
                    const projectId = form.watch("projectId");
                    const projectContracts = contracts.filter(c => c.projectId === projectId);
                    return (
                      <FormItem>
                        <FormLabel>Sözleşme</FormLabel>
                        <Select 
                          onValueChange={(value) => {
                            field.onChange(value === "none" ? null : value);
                            // Sözleşmeden otomatik değer çek
                            if (value && value !== "none") {
                              const contract = contracts.find(c => c.id === value);
                              if (contract) {
                                // Sadece Maliyet + Kar sözleşmelerinde müteahhitlik oranı
                                if (contract.contractType === "Maliyet + Kar") {
                                  form.setValue("contractorFeeRate", contract.profitMargin || "0");
                                } else {
                                  form.setValue("contractorFeeRate", "0");
                                }
                                form.setValue("advanceDeductionRate", contract.advanceDeductionRate || "0");
                              }
                            } else {
                              form.setValue("contractorFeeRate", "0");
                              form.setValue("advanceDeductionRate", "0");
                            }
                          }} 
                          value={field.value || "none"}
                        >
                          <FormControl>
                            <SelectTrigger data-testid="select-contract">
                              <SelectValue placeholder="Sözleşme seçin (opsiyonel)" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none">Sözleşme seçilmedi</SelectItem>
                            {projectContracts.map((contract) => (
                              <SelectItem key={contract.id} value={contract.id}>
                                {contract.contractNumber} - {contract.contractType}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                {/* Customer - only for Müşteriye direction */}
                {form.watch("paymentDirection") === "Müşteriye" && (
                  <FormField
                    control={form.control}
                    name="customerId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Müşteri</FormLabel>
                        <Select 
                          onValueChange={(value) => field.onChange(value === "none" ? null : value)} 
                          value={field.value || "none"}
                        >
                          <FormControl>
                            <SelectTrigger data-testid="select-customer">
                              <SelectValue placeholder="Müşteri seçin" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none">Müşteri seçilmedi</SelectItem>
                            {customers.map((customer) => (
                              <SelectItem key={customer.id} value={customer.id}>
                                {customer.companyName ? (customer.name ? `${customer.companyName} (${customer.name})` : customer.companyName) : (customer.name ?? "")}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                {/* Subcontractor - only for Taşeron/Tedarikçiye direction */}
                {form.watch("paymentDirection") === "Taşeron/Tedarikçiye" && (
                  <FormField
                    control={form.control}
                    name="subcontractorId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Taşeron/Tedarikçi *</FormLabel>
                        <Select 
                          onValueChange={(value) => field.onChange(value === "none" ? null : value)} 
                          value={field.value || "none"}
                        >
                          <FormControl>
                            <SelectTrigger data-testid="select-subcontractor">
                              <SelectValue placeholder="Taşeron/Tedarikçi seçin" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none">Taşeron seçilmedi</SelectItem>
                            {subcontractors.map((sub) => (
                              <SelectItem key={sub.id} value={sub.id}>
                                {sub.name} ({sub.type || "Taşeron"})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                {/* Payment Number */}
                <FormField
                  control={form.control}
                  name="paymentNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Hakediş No *</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="0"
                          {...field}
                          onChange={(e) => field.onChange(parseInt(e.target.value))}
                          data-testid="input-payment-number"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Date */}
                <FormField
                  control={form.control}
                  name="date"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>Tarih *</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              className={cn(
                                "justify-start text-left font-normal",
                                !field.value && "text-muted-foreground"
                              )}
                              data-testid="button-date-picker"
                            >
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {field.value ? format(parseISO(field.value as string), "dd MMM yyyy", { locale: tr }) : "Tarih seçin"}
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={field.value ? parseISO(field.value as string) : undefined}
                            onSelect={(date) => field.onChange(date?.toISOString().split("T")[0] || "")}
                            locale={tr}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Status */}
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Durum *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-status">
                            <SelectValue placeholder="Durum seçin" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {progressPaymentStatusEnum.map((status) => (
                            <SelectItem key={status} value={status}>
                              {status}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Amount - Auto-calculated from selected transactions */}
                <FormField
                  control={form.control}
                  name="amount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Hakediş Tutarı (TL) *</FormLabel>
                      <FormControl>
                        <Input
                          type="text"
                          value={parseFloat(field.value || "0").toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          readOnly
                          className="bg-muted font-mono font-semibold"
                          data-testid="input-amount"
                        />
                      </FormControl>
                      <p className="text-xs text-muted-foreground mt-1">
                        Seçilen gider kalemlerinin toplamı
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Contractor Fee Rate - Sadece Maliyet + Kar sözleşmelerinde göster */}
                {contracts.find(c => c.id === form.watch("contractId"))?.contractType === "Maliyet + Kar" && (
                  <FormField
                    control={form.control}
                    name="contractorFeeRate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Müteahhitlik Oranı (%)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            step="0.01"
                            placeholder="0"
                            {...field}
                            value={field.value || ""}
                            data-testid="input-contractor-fee-rate"
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground">
                          Maliyet + Kar sözleşmesinden alınmıştır
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                {/* Gross Amount (calculated) */}
                <FormField
                  control={form.control}
                  name="grossAmount"
                  render={({ field }) => {
                    const amount = parseFloat(form.watch("amount") || "0");
                    const contractorFeeRate = parseFloat(form.watch("contractorFeeRate") || "0");
                    const grossAmount = amount + (amount * contractorFeeRate / 100);
                    
                    // Update form value
                    if (field.value !== grossAmount.toFixed(2)) {
                      form.setValue("grossAmount", grossAmount.toFixed(2));
                    }

                    return (
                      <FormItem>
                        <FormLabel>Brüt Tutar (TL)</FormLabel>
                        <FormControl>
                          <Input
                            type="text"
                            value={grossAmount.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            readOnly
                            className="bg-muted"
                            data-testid="input-gross-amount"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                {/* Advance Deduction Rate */}
                <FormField
                  control={form.control}
                  name="advanceDeductionRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Avans Kesinti Oranı (%)</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          placeholder="0"
                          {...field}
                          value={field.value || ""}
                          disabled={remainingAdvance.remaining <= 0}
                          data-testid="input-advance-deduction-rate"
                        />
                      </FormControl>
                      {remainingAdvance.remaining <= 0 && (
                        <p className="text-xs text-destructive">
                          Proje avansı tükenmiştir, kesinti yapılamaz
                        </p>
                      )}
                      {remainingAdvance.total > 0 && (
                        <div className="text-xs space-y-1 mt-2 p-3 bg-muted/30 rounded-lg">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Toplam Avans:</span>
                            <span className="font-mono font-medium">
                              {remainingAdvance.total.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Kullanılan:</span>
                            <span className="font-mono text-destructive">
                              -{remainingAdvance.used.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                            </span>
                          </div>
                          <div className="flex justify-between border-t pt-1">
                            <span className="text-muted-foreground font-semibold">Kalan Avans:</span>
                            <span className="font-mono font-bold text-green-600">
                              {remainingAdvance.remaining.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                            </span>
                          </div>
                        </div>
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Advance Deduction (calculated) */}
                <FormField
                  control={form.control}
                  name="advanceDeduction"
                  render={({ field }) => {
                    const amount = parseFloat(form.watch("amount") || "0");
                    const contractorFeeRate = parseFloat(form.watch("contractorFeeRate") || "0");
                    const advanceDeductionRate = parseFloat(form.watch("advanceDeductionRate") || "0");
                    const grossAmount = amount + (amount * contractorFeeRate / 100);
                    const advanceDeduction = grossAmount * (advanceDeductionRate / 100);
                    
                    // Update form value
                    if (field.value !== advanceDeduction.toFixed(2)) {
                      form.setValue("advanceDeduction", advanceDeduction.toFixed(2));
                    }

                    return (
                      <FormItem>
                        <FormLabel>Avans Kesintisi (TL)</FormLabel>
                        <FormControl>
                          <Input
                            type="text"
                            value={advanceDeduction.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            readOnly
                            className="bg-muted"
                            data-testid="input-advance-deduction"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                {/* Net Payment (calculated) */}
                <FormField
                  control={form.control}
                  name="netPayment"
                  render={({ field }) => {
                    const amount = parseFloat(form.watch("amount") || "0");
                    const contractorFeeRate = parseFloat(form.watch("contractorFeeRate") || "0");
                    const advanceDeductionRate = parseFloat(form.watch("advanceDeductionRate") || "0");
                    const grossAmount = amount + (amount * contractorFeeRate / 100);
                    const advanceDeduction = grossAmount * (advanceDeductionRate / 100);
                    const netPayment = grossAmount - advanceDeduction;
                    
                    // Update form value
                    if (field.value !== netPayment.toFixed(2)) {
                      form.setValue("netPayment", netPayment.toFixed(2));
                    }

                    return (
                      <FormItem>
                        <FormLabel>Net Ödeme (TL)</FormLabel>
                        <FormControl>
                          <Input
                            type="text"
                            value={netPayment.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            readOnly
                            className="bg-muted font-semibold"
                            data-testid="input-net-payment"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />

                {/* Received Amount (auto-calculated from income transactions) */}
                <FormField
                  control={form.control}
                  name="receivedAmount"
                  render={({ field }) => {
                    const receivedAmount = parseFloat(field.value || "0");
                    
                    return (
                      <FormItem>
                        <FormLabel>Tahsil Edilen Tutar (TL)</FormLabel>
                        <FormControl>
                          <Input
                            type="text"
                            value={receivedAmount.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            readOnly
                            className="bg-muted font-mono font-semibold text-green-600"
                            data-testid="input-received-amount"
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground mt-1">
                          Seçilen gelir kalemlerinin toplamı
                        </p>
                        <FormMessage />
                      </FormItem>
                    );
                  }}
                />
              </div>

              {/* Birim Fiyatlı Sözleşme için İş Kalemleri */}
              {isUnitPriceContract && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">İş Kalemleri (Birim Fiyatlı)</label>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setIsAddLineItemDialogOpen(true)}
                      data-testid="button-add-line-item"
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      İş Kalemi Ekle
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground bg-muted/30 p-3 rounded-lg">
                    Sözleşmedeki iş kalemlerinin bu hakedişteki miktarlarını girin. Sıfır bırakılan kalemler hakedişe dahil edilmez.
                  </p>
                  {/* Sözleşme Kalemleri */}
                  <div className="border rounded-lg max-h-60 overflow-y-auto">
                    <Table>
                      <TableHeader className="sticky top-0 bg-background z-10">
                        <TableRow>
                          <TableHead className="w-12">No</TableHead>
                          <TableHead>İş Kalemi</TableHead>
                          <TableHead>Birim</TableHead>
                          <TableHead className="text-right">Sözleşme Mik.</TableHead>
                          <TableHead className="text-right">Önceki Mik.</TableHead>
                          <TableHead className="w-28">Bu Hakediş</TableHead>
                          <TableHead className="text-right">Birim Fiyat</TableHead>
                          <TableHead className="text-right">Tutar</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {contractLineItems.map((item, index) => {
                          const currentQty = parseFloat(lineItemQuantities[item.id] || "0");
                          const previousQty = parseFloat(previousQuantities[item.id] || "0");
                          const itemTotal = currentQty * parseFloat(item.unitPrice);
                          
                          return (
                            <TableRow key={item.id} className={currentQty > 0 ? "bg-green-50 dark:bg-green-900/10" : ""}>
                              <TableCell className="text-sm font-mono">{item.sequenceNo}</TableCell>
                              <TableCell className="text-sm font-medium">{item.itemName}</TableCell>
                              <TableCell className="text-sm text-muted-foreground">{item.unit}</TableCell>
                              <TableCell className="text-right font-mono text-sm">
                                {parseFloat(item.quantity).toLocaleString("tr-TR", { minimumFractionDigits: 2 })}
                              </TableCell>
                              <TableCell className="text-right font-mono text-sm text-muted-foreground">
                                {previousQty.toLocaleString("tr-TR", { minimumFractionDigits: 2 })}
                              </TableCell>
                              <TableCell>
                                <Input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  className="w-24 h-8 text-sm font-mono"
                                  value={lineItemQuantities[item.id] || "0"}
                                  onChange={(e) => {
                                    setLineItemQuantities(prev => ({
                                      ...prev,
                                      [item.id]: e.target.value
                                    }));
                                  }}
                                  data-testid={`input-qty-${item.id}`}
                                />
                              </TableCell>
                              <TableCell className="text-right font-mono text-sm">
                                {parseFloat(item.unitPrice).toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                              </TableCell>
                              <TableCell className="text-right font-mono text-sm font-semibold">
                                {itemTotal > 0 ? `${itemTotal.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL` : "-"}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                  
                  {/* Sözleşme Kalemleri Ara Toplamı */}
                  {(() => {
                    const contractItemsTotal = contractLineItems.reduce((sum, item) => {
                      const qty = parseFloat(lineItemQuantities[item.id] || "0");
                      return sum + (qty * parseFloat(item.unitPrice));
                    }, 0);
                    return contractItemsTotal > 0 ? (
                      <div className="flex justify-end p-2 bg-green-50 dark:bg-green-900/10 rounded-lg border border-green-200 dark:border-green-800">
                        <div className="text-right">
                          <span className="text-sm text-muted-foreground mr-4">Sözleşme Kalemleri Toplamı:</span>
                          <span className="text-base font-semibold font-mono text-green-700 dark:text-green-400">
                            {contractItemsTotal.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                          </span>
                        </div>
                      </div>
                    ) : null;
                  })()}
                  
                  {/* Sözleşme Dışı İşler Bölümü */}
                  {Object.keys(lineItemQuantities).filter(key => key.startsWith("newName_")).length > 0 && (
                    <div className="space-y-2 mt-4">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300">
                          Sözleşme Dışı İşler
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          Aşağıdaki kalemler sözleşmede tanımlı değildir
                        </span>
                      </div>
                      <div className="border rounded-lg border-blue-200 dark:border-blue-800 overflow-hidden">
                        <Table>
                          <TableHeader className="bg-blue-50 dark:bg-blue-900/20">
                            <TableRow>
                              <TableHead className="w-12">No</TableHead>
                              <TableHead>İş Kalemi</TableHead>
                              <TableHead>Birim</TableHead>
                              <TableHead className="w-28">Miktar</TableHead>
                              <TableHead className="text-right">Birim Fiyat</TableHead>
                              <TableHead className="text-right">Tutar</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {Object.keys(lineItemQuantities)
                              .filter(key => key.startsWith("newName_"))
                              .map((nameKey, index) => {
                                const itemIndex = nameKey.replace("newName_", "");
                                const itemName = lineItemQuantities[nameKey] || "";
                                const unit = lineItemQuantities[`newUnit_${itemIndex}`] || "";
                                const unitPrice = parseFloat(lineItemQuantities[`newPrice_${itemIndex}`] || "0");
                                const qty = parseFloat(lineItemQuantities[`new_${itemIndex}`] || "0");
                                const itemTotal = qty * unitPrice;
                                
                                return (
                                  <TableRow key={nameKey} className="bg-blue-50/50 dark:bg-blue-900/10">
                                    <TableCell className="text-sm font-mono">{index + 1}</TableCell>
                                    <TableCell className="text-sm font-medium">{itemName}</TableCell>
                                    <TableCell className="text-sm text-muted-foreground">{unit}</TableCell>
                                    <TableCell>
                                      <Input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        className="w-24 h-8 text-sm font-mono"
                                        value={lineItemQuantities[`new_${itemIndex}`] || "0"}
                                        onChange={(e) => {
                                          setLineItemQuantities(prev => ({
                                            ...prev,
                                            [`new_${itemIndex}`]: e.target.value
                                          }));
                                        }}
                                        data-testid={`input-qty-new-${itemIndex}`}
                                      />
                                    </TableCell>
                                    <TableCell className="text-right font-mono text-sm">
                                      {unitPrice.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                                    </TableCell>
                                    <TableCell className="text-right font-mono text-sm font-semibold">
                                      {itemTotal > 0 ? `${itemTotal.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL` : "-"}
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                          </TableBody>
                        </Table>
                      </div>
                      
                      {/* Sözleşme Dışı İşler Ara Toplamı */}
                      {(() => {
                        const outOfContractTotal = Object.keys(lineItemQuantities)
                          .filter(key => key.startsWith("newName_"))
                          .reduce((sum, nameKey) => {
                            const itemIndex = nameKey.replace("newName_", "");
                            const qty = parseFloat(lineItemQuantities[`new_${itemIndex}`] || "0");
                            const unitPrice = parseFloat(lineItemQuantities[`newPrice_${itemIndex}`] || "0");
                            return sum + (qty * unitPrice);
                          }, 0);
                        return outOfContractTotal > 0 ? (
                          <div className="flex justify-end p-2 bg-blue-50 dark:bg-blue-900/10 rounded-lg border border-blue-200 dark:border-blue-800">
                            <div className="text-right">
                              <span className="text-sm text-muted-foreground mr-4">Sözleşme Dışı İşler Toplamı:</span>
                              <span className="text-base font-semibold font-mono text-blue-700 dark:text-blue-400">
                                {outOfContractTotal.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                              </span>
                            </div>
                          </div>
                        ) : null;
                      })()}
                    </div>
                  )}
                  
                  {/* Genel Toplam */}
                  <div className="flex justify-end p-3 bg-muted/50 rounded-lg border-2 border-primary/20 mt-4">
                    <div className="text-right">
                      <span className="text-sm font-medium text-muted-foreground mr-4">GENEL TOPLAM:</span>
                      <span className="text-xl font-bold font-mono text-primary">
                        {unitPriceTotal.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Transaction Selection - Only for non-unit-price contracts */}
              {!isUnitPriceContract && projectTransactions.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-sm font-medium">Gelir & Gider Kalemleri Seçimi</label>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (selectedTransactionIds.length === projectTransactions.length) {
                            setSelectedTransactionIds([]);
                          } else {
                            setSelectedTransactionIds(projectTransactions.map(t => t.id));
                          }
                        }}
                        data-testid="button-select-all-transactions"
                      >
                        {selectedTransactionIds.length === projectTransactions.length ? "Tümünü Kaldır" : "Tümünü Seç"}
                      </Button>
                      <Badge variant="secondary">
                        {selectedTransactionIds.length} / {projectTransactions.length} seçildi
                      </Badge>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground bg-muted/30 p-3 rounded-lg">
                    <span className="font-semibold text-green-600">Gelirler</span> tahsil edilen tutara,{" "}
                    <span className="font-semibold text-blue-600">Giderler</span> brüt tutara otomatik eklenir.
                  </p>
                  <div className="border rounded-lg max-h-64 overflow-y-auto">
                    <Table>
                      <TableHeader className="sticky top-0 bg-background">
                        <TableRow>
                          <TableHead className="w-12"></TableHead>
                          <TableHead>Tarih</TableHead>
                          <TableHead>Tip</TableHead>
                          <TableHead>Açıklama</TableHead>
                          <TableHead>İş Grubu</TableHead>
                          <TableHead className="text-right">Tutar</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {projectTransactions.map((transaction) => (
                          <TableRow key={transaction.id} className="hover-elevate">
                            <TableCell>
                              <Checkbox
                                checked={selectedTransactionIds.includes(transaction.id)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setSelectedTransactionIds([...selectedTransactionIds, transaction.id]);
                                  } else {
                                    setSelectedTransactionIds(selectedTransactionIds.filter(id => id !== transaction.id));
                                  }
                                }}
                                data-testid={`checkbox-transaction-${transaction.id}`}
                              />
                            </TableCell>
                            <TableCell className="text-sm whitespace-nowrap">
                              {formatDate(transaction.date as string)}
                            </TableCell>
                            <TableCell className="text-sm">
                              <Badge variant={transaction.type === "Gelir" ? "default" : "secondary"} className="text-xs">
                                {transaction.type}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-sm">{transaction.description}</TableCell>
                            <TableCell className="text-sm">
                              <Badge variant="outline" className="text-xs">
                                {transaction.isGrubu || "-"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right font-mono text-sm">
                              {parseFloat(transaction.amount as string).toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Hakediş kapsamına dahil edilecek gelir ve gider kalemlerini seçin. Tutar otomatik hesaplanacaktır.
                  </p>
                </div>
              )}

              {/* Description */}
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Açıklama *</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Gerçekleştirilen işlerin detayları..."
                        className="resize-none"
                        rows={4}
                        {...field}
                        data-testid="input-description"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                  data-testid="button-cancel"
                >
                  İptal
                </Button>
                <Button
                  type="submit"
                  disabled={createPaymentMutation.isPending || updatePaymentMutation.isPending}
                  data-testid="button-save"
                >
                  {(createPaymentMutation.isPending || updatePaymentMutation.isPending) && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {editingPayment ? "Güncelle" : "Kaydet"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deletePaymentId !== null} onOpenChange={(open) => !open && setDeletePaymentId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hakediş kaydını silmek istediğinize emin misiniz?</AlertDialogTitle>
            <AlertDialogDescription>
              Bu işlem geri alınamaz. Hakediş kaydı kalıcı olarak silinecektir.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">İptal</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deletePaymentMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deletePaymentMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Sil
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Payment Detail Dialog */}
      <Dialog open={viewingPaymentDetail !== null} onOpenChange={(open) => !open && setViewingPaymentDetail(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-end gap-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                className="no-print shrink-0"
                data-testid="button-print-hakedis"
              >
                <FileText className="h-4 w-4 mr-2" />
                Yazdır
              </Button>
            </div>
          </DialogHeader>

          {viewingPaymentDetail && (
            <div className="space-y-6">
              <PrintHeader 
                documentTitle="HAKEDİŞ TUTANAĞI"
                documentNumber={viewingPaymentDetail.paymentNumber?.toString()}
              />
              
              {/* Hakediş Date Info - Separate from PrintHeader to avoid CSS conflicts */}
              <div className="hidden print:block" style={{ 
                width: '100%', 
                marginTop: '-12px',
                marginBottom: '16px'
              }}>
                <div style={{ 
                  width: '100%', 
                  display: 'block', 
                  padding: '10px 0', 
                  borderBottom: '2px solid #000',
                  marginBottom: '8px',
                  fontSize: '12px',
                  lineHeight: '1.5'
                }}>
                  <strong style={{ marginRight: '12px', fontWeight: '700' }}>Proje:</strong>
                  <span>{projects.find(p => p.id === viewingPaymentDetail?.projectId)?.name || "Bilinmiyor"}</span>
                </div>
                <div style={{ 
                  width: '100%', 
                  display: 'block', 
                  padding: '10px 0', 
                  borderBottom: '2px solid #000',
                  fontSize: '12px',
                  lineHeight: '1.5'
                }}>
                  <strong style={{ marginRight: '12px', fontWeight: '700' }}>Hakediş Tarihi:</strong>
                  <span>{formatDate(viewingPaymentDetail.date as string)}</span>
                </div>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 print:grid-cols-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Toplam Tutar</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-base font-bold font-mono whitespace-nowrap">
                      {parseFloat(viewingPaymentDetail.amount as string).toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Müteahhitlik Karı</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-base font-bold font-mono text-blue-600 whitespace-nowrap">
                      +{((parseFloat(viewingPaymentDetail.grossAmount as string || "0") - parseFloat(viewingPaymentDetail.amount as string))).toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                    </p>
                    <p className="text-xs text-muted-foreground">
                      %{parseFloat(viewingPaymentDetail.contractorFeeRate as string || "0").toFixed(2)}
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Brüt Tutar</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-base font-bold font-mono text-primary whitespace-nowrap">
                      {parseFloat(viewingPaymentDetail.grossAmount as string || "0").toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Net Ödeme</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-base font-bold font-mono text-green-600 whitespace-nowrap">
                      {parseFloat(viewingPaymentDetail.netPayment as string || "0").toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                    </p>
                    <p className="text-xs text-muted-foreground whitespace-nowrap">
                      Avans kesintisi: {parseFloat(viewingPaymentDetail.advanceDeduction as string || "0").toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Transaction Items */}
              <div>
                <h3 className="text-sm font-semibold mb-3">Hakediş Kapsamındaki İşlem Kalemleri</h3>
                {(() => {
                  const txIds = (viewingPaymentDetail.transactionIds as string[]) || [];
                  const transactions = allTransactions.filter(t => txIds.includes(t.id));
                  
                  if (transactions.length === 0) {
                    return (
                      <p className="text-sm text-muted-foreground py-8 text-center">
                        Bu hakediş için seçilmiş işlem kalemi bulunmuyor
                      </p>
                    );
                  }

                  return (
                    <div className="border rounded-lg">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Tarih</TableHead>
                            <TableHead>Tip</TableHead>
                            <TableHead>Açıklama</TableHead>
                            <TableHead>İş Grubu</TableHead>
                            <TableHead>Rayiç Grubu</TableHead>
                            <TableHead className="text-right">Tutar</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {transactions.map((transaction) => (
                            <TableRow key={transaction.id}>
                              <TableCell className="text-sm whitespace-nowrap">
                                {formatDate(transaction.date as string)}
                              </TableCell>
                              <TableCell className="text-sm">
                                <Badge variant={transaction.type === "Gelir" ? "default" : "secondary"} className="text-xs">
                                  {transaction.type}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-sm break-words">{transaction.description}</TableCell>
                              <TableCell className="text-sm">
                                <Badge variant="outline" className="text-xs">
                                  {transaction.isGrubu || "-"}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-sm">
                                <Badge variant="outline" className="text-xs">
                                  {transaction.rayicGrubu || "-"}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right font-mono text-sm whitespace-nowrap">
                                {parseFloat(transaction.amount as string).toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                              </TableCell>
                            </TableRow>
                          ))}
                          <TableRow className="font-semibold bg-muted/50">
                            <TableCell colSpan={5} className="text-right">Toplam</TableCell>
                            <TableCell className="text-right font-mono whitespace-nowrap">
                              {transactions.reduce((sum, t) => sum + parseFloat(t.amount as string), 0).toLocaleString("tr-TR", { minimumFractionDigits: 2 })} TL
                            </TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  );
                })()}
              </div>

              {/* Description */}
              <div>
                <h3 className="text-sm font-semibold mb-2">Açıklama</h3>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap break-words bg-muted/30 p-3 rounded-lg print:bg-white print:border print:border-gray-300">
                  {viewingPaymentDetail.description}
                </p>
              </div>

              {/* Print-only Signature Section */}
              <div className="hidden print:block mt-12 pt-8 border-t">
                <div className="grid grid-cols-2 gap-12">
                  <div className="text-center">
                    <div className="h-16"></div>
                    <div className="border-t border-black pt-2">
                      <p className="text-sm font-semibold">Müteahhit</p>
                      <p className="text-xs leading-tight">
                        Eska Yapı Mühendislik İnşaat<br />
                        Emlak Turizm ve Ticaret Limited Şirketi
                      </p>
                    </div>
                  </div>
                  <div className="text-center">
                    <div className="h-16"></div>
                    <div className="border-t border-black pt-2">
                      <p className="text-sm font-semibold">Onay</p>
                      <p className="text-xs">Müşteri / Proje Sorumlusu</p>
                    </div>
                  </div>
                </div>
                
                <div className="mt-8 text-xs text-center text-gray-500">
                  <p>Bu hakediş tutanağı {format(new Date(), "dd/MM/yyyy")} tarihinde {format(new Date(), "HH:mm")} saatinde düzenlenmiştir.</p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* İş Kalemi Ekleme Dialog */}
      <Dialog open={isAddLineItemDialogOpen} onOpenChange={setIsAddLineItemDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Yeni İş Kalemi Ekle</DialogTitle>
            <DialogDescription>
              Sözleşme dışı yeni iş kalemi ekleyin. Hakediş kaydedildiğinde bu kalem otomatik olarak sözleşmeye de eklenecektir.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">İş Kalemi Adı *</label>
              <Input
                placeholder="Örn: Ek duvar işleri"
                value={newLineItem.itemName}
                onChange={(e) => setNewLineItem(prev => ({ ...prev, itemName: e.target.value }))}
                data-testid="input-new-item-name"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Birim *</label>
                <Select
                  value={newLineItem.unit}
                  onValueChange={(value) => setNewLineItem(prev => ({ ...prev, unit: value }))}
                >
                  <SelectTrigger data-testid="select-new-item-unit">
                    <SelectValue placeholder="Seçin" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="m2">m²</SelectItem>
                    <SelectItem value="m3">m³</SelectItem>
                    <SelectItem value="m">m</SelectItem>
                    <SelectItem value="adet">Adet</SelectItem>
                    <SelectItem value="kg">kg</SelectItem>
                    <SelectItem value="ton">Ton</SelectItem>
                    <SelectItem value="lt">Lt</SelectItem>
                    <SelectItem value="set">Set</SelectItem>
                    <SelectItem value="takım">Takım</SelectItem>
                    <SelectItem value="gün">Gün</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium">Birim Fiyat (TL) *</label>
                <Input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={newLineItem.unitPrice}
                  onChange={(e) => setNewLineItem(prev => ({ ...prev, unitPrice: e.target.value }))}
                  data-testid="input-new-item-price"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium">Miktar</label>
              <Input
                type="number"
                step="0.01"
                placeholder="0"
                value={newLineItem.quantity}
                onChange={(e) => setNewLineItem(prev => ({ ...prev, quantity: e.target.value }))}
                data-testid="input-new-item-quantity"
              />
              <p className="text-xs text-muted-foreground">
                Miktarı boş bırakabilirsiniz, sonra tabloda da girebilirsiniz.
              </p>
            </div>
          </div>
          
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddLineItemDialogOpen(false)}
              data-testid="button-cancel-new-item"
            >
              İptal
            </Button>
            <Button
              type="button"
              onClick={handleAddNewLineItem}
              data-testid="button-save-new-item"
            >
              Ekle
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
