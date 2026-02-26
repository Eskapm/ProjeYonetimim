import { useState, useMemo, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useProjectContext } from "@/hooks/use-project-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Plus, Search, Edit, Trash2, FileText, Loader2, X, Upload } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  insertContractSchema,
  type InsertContract,
  type Contract,
  type Project,
  type ContractLineItem,
  type Customer,
  type Subcontractor,
  contractStatusEnum,
  contractTypeEnum,
  contractPartyTypeEnum,
  vatRateEnum,
} from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

// Birim listesi
const unitOptions = ["m²", "m³", "m", "adet", "kg", "ton", "lt", "takım", "set", "gün", "saat"];

// İş kalemi tipi
interface LineItem {
  id?: string;
  sequenceNo: number;
  itemName: string;
  unit: string;
  quantity: string;
  unitPrice: string;
  total: string;
}

export default function Contracts() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [projectFilter, setProjectFilter] = useState("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);
  const [deleteContractId, setDeleteContractId] = useState<string | null>(null);
  const [location, setLocation] = useLocation();
  const { toast } = useToast();
  const { activeProjectId, setActiveProjectId } = useProjectContext();

  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [isInvoiced, setIsInvoiced] = useState(false);
  const [vatRate, setVatRate] = useState<number>(20);
  const [isSaving, setIsSaving] = useState(false);
  const [contractDocFiles, setContractDocFiles] = useState<File[]>([]);

  const handleContractDocUpload = async (file: File): Promise<{ fileUrl: string; fileType: string; fileSize: number } | null> => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!response.ok) throw new Error("Dosya yüklenemedi");
      const data = await response.json();
      return { fileUrl: data.fileUrl, fileType: data.fileType, fileSize: data.fileSize };
    } catch {
      toast({
        title: "Hata",
        description: `${file.name} yüklenirken hata oluştu`,
        variant: "destructive",
      });
      return null;
    }
  };

  // Sync project filter with active project
  useEffect(() => {
    setProjectFilter(activeProjectId || "all");
  }, [activeProjectId]);

  const { data: contracts = [], isLoading: isLoadingContracts } = useQuery<Contract[]>({
    queryKey: ["/api/contracts"],
  });

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ["/api/customers"],
  });

  const { data: subcontractors = [] } = useQuery<Subcontractor[]>({
    queryKey: ["/api/subcontractors"],
  });

  // İş kalemleri hesaplamaları
  const lineItemCalculations = useMemo(() => {
    const subtotal = lineItems.reduce((sum, item) => sum + Number(item.total || 0), 0);
    const vatAmount = isInvoiced ? subtotal * (vatRate / 100) : 0;
    const grandTotal = subtotal + vatAmount;
    return { subtotal, vatAmount, grandTotal };
  }, [lineItems, isInvoiced, vatRate]);

  // İş kalemi ekleme
  const addLineItem = () => {
    const newSequenceNo = lineItems.length > 0 
      ? Math.max(...lineItems.map(i => i.sequenceNo)) + 1 
      : 1;
    setLineItems([...lineItems, {
      sequenceNo: newSequenceNo,
      itemName: "",
      unit: "m²",
      quantity: "",
      unitPrice: "",
      total: "0",
    }]);
  };

  // İş kalemi silme
  const removeLineItem = (index: number) => {
    const newItems = lineItems.filter((_, i) => i !== index);
    // Sıra numaralarını yeniden düzenle
    setLineItems(newItems.map((item, i) => ({ ...item, sequenceNo: i + 1 })));
  };

  // İş kalemi güncelleme
  const updateLineItem = (index: number, field: keyof LineItem, value: string) => {
    const newItems = [...lineItems];
    newItems[index] = { ...newItems[index], [field]: value };
    
    // Tutar otomatik hesaplama
    if (field === "quantity" || field === "unitPrice") {
      const quantity = field === "quantity" ? Number(value) : Number(newItems[index].quantity);
      const unitPrice = field === "unitPrice" ? Number(value) : Number(newItems[index].unitPrice);
      newItems[index].total = (quantity * unitPrice).toFixed(2);
    }
    
    setLineItems(newItems);
  };

  const form = useForm<InsertContract>({
    resolver: zodResolver(insertContractSchema),
    defaultValues: {
      projectId: "",
      title: "",
      contractNumber: "",
      contractType: "",
      totalAmount: "",
      startDate: "",
      endDate: "",
      signDate: "",
      status: "Taslak",
      advancePaymentRate: "0",
      retentionRate: "0",
      description: "",
      terms: "",
      notes: "",
    },
  });

  const createContractMutation = useMutation({
    mutationFn: async (data: InsertContract) => {
      const response = await apiRequest("POST", "/api/contracts", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });
      toast({
        title: "Başarılı",
        description: "Sözleşme başarıyla oluşturuldu",
      });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "Sözleşme oluşturulurken bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  const updateContractMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertContract> }) => {
      const response = await apiRequest("PATCH", `/api/contracts/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });
      toast({
        title: "Başarılı",
        description: "Sözleşme başarıyla güncellendi",
      });
      setIsDialogOpen(false);
      setEditingContract(null);
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "Sözleşme güncellenirken bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  const deleteContractMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/contracts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });
      toast({
        title: "Başarılı",
        description: "Sözleşme başarıyla silindi",
      });
      setDeleteContractId(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "Sözleşme silinirken bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  const filteredContracts = useMemo(() => {
    return contracts.filter((contract) => {
      const project = projects.find(p => p.id === contract.projectId);
      const projectName = project?.name || "";
      
      const matchesSearch =
        contract.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        projectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (contract.contractNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false);
      
      const matchesStatus = statusFilter === "all" || contract.status === statusFilter;
      const matchesProject = projectFilter === "all" || contract.projectId === projectFilter;
      
      return matchesSearch && matchesStatus && matchesProject;
    });
  }, [contracts, projects, searchTerm, statusFilter, projectFilter]);

  const handleAddContract = useCallback((options?: { projectId?: string; startDate?: string; endDate?: string; customerId?: string }) => {
    setEditingContract(null);
    const projectId = options?.projectId || activeProjectId || "";
    form.reset({
      projectId,
      partyType: "Müşteri",
      relatedPartyId: options?.customerId || "",
      title: "",
      contractNumber: "",
      contractType: "",
      totalAmount: "",
      startDate: options?.startDate || "",
      endDate: options?.endDate || "",
      signDate: "",
      status: "Taslak",
      advancePaymentRate: "0",
      advanceDeductionRate: "0",
      retentionRate: "0",
      profitMargin: "0",
      paymentMethod: "",
      description: "",
      terms: "",
      notes: "",
    });
    setLineItems([]);
    setIsInvoiced(false);
    setVatRate(20);
    setContractDocFiles([]);
    if (projectId) {
      setActiveProjectId(projectId);
    }
    setIsDialogOpen(true);
  }, [form, activeProjectId, setActiveProjectId]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    const projectId = params.get('projectId');
    
    if (action === 'add' && !isDialogOpen) {
      setLocation('/sozlesmeler', { replace: true });
      const startDate = params.get('startDate') || undefined;
      const endDate = params.get('endDate') || undefined;
      const customerId = params.get('customerId') || undefined;
      handleAddContract({ projectId: projectId || undefined, startDate, endDate, customerId });
    }
  }, [location, isDialogOpen, setLocation, handleAddContract]);

  const handleEditContract = async (contract: Contract) => {
    setEditingContract(contract);
    form.reset({
      projectId: contract.projectId,
      partyType: contract.partyType || "Müşteri",
      relatedPartyId: contract.relatedPartyId || "",
      title: contract.title,
      contractNumber: contract.contractNumber || "",
      contractType: contract.contractType || "",
      totalAmount: contract.totalAmount,
      startDate: contract.startDate || "",
      endDate: contract.endDate || "",
      signDate: contract.signDate || "",
      status: contract.status,
      advancePaymentRate: contract.advancePaymentRate || "0",
      advanceDeductionRate: (contract as any).advanceDeductionRate || "0",
      retentionRate: contract.retentionRate || "0",
      profitMargin: (contract as any).profitMargin || "0",
      paymentMethod: (contract as any).paymentMethod || "",
      description: contract.description || "",
      terms: contract.terms || "",
      notes: contract.notes || "",
    });
    
    // Birim Fiyatlı ise iş kalemlerini yükle
    if (contract.contractType === "Birim Fiyatlı") {
      setIsInvoiced(contract.isInvoiced === "true");
      setVatRate(contract.vatRate || 20);
      
      try {
        const response = await fetch(`/api/contracts/${contract.id}/line-items`, {
          credentials: 'include'
        });
        if (response.ok) {
          const items: ContractLineItem[] = await response.json();
          setLineItems(items.map(item => ({
            id: item.id,
            sequenceNo: item.sequenceNo,
            itemName: item.itemName,
            unit: item.unit,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.total,
          })));
        }
      } catch (error) {
        console.error("İş kalemleri yüklenirken hata:", error);
      }
    } else {
      setLineItems([]);
      setIsInvoiced(false);
      setVatRate(20);
    }
    
    setContractDocFiles([]);
    setIsDialogOpen(true);
  };

  const saveLineItems = async (contractId: string) => {
    // Önce mevcut kalemleri sil
    await apiRequest("DELETE", `/api/contracts/${contractId}/line-items`);
    // Yeni kalemleri ekle
    for (const item of lineItems) {
      await apiRequest("POST", `/api/contracts/${contractId}/line-items`, {
        sequenceNo: item.sequenceNo,
        itemName: item.itemName,
        unit: item.unit,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        total: item.total,
      });
    }
  };

  const onSubmit = async (data: InsertContract) => {
    // Çoklu tıklamayı önle
    if (isSaving) return;
    setIsSaving(true);
    
    const contractType = form.watch("contractType");
    
    // Birim Fiyatlı sözleşme için tutarları ve KDV bilgilerini hesapla
    if (contractType === "Birim Fiyatlı") {
      data.subtotal = lineItemCalculations.subtotal.toFixed(2);
      data.vatAmount = lineItemCalculations.vatAmount.toFixed(2);
      data.totalAmount = lineItemCalculations.grandTotal.toFixed(2);
      data.isInvoiced = isInvoiced ? "true" : "false";
      data.vatRate = vatRate;
    }
    
    try {
      let contract: any;
      let isNewContract = false;
      
      if (editingContract) {
        const response = await apiRequest("PATCH", `/api/contracts/${editingContract.id}`, data);
        contract = await response.json();
        
        // Birim Fiyatlı ise iş kalemlerini kaydet
        if (contractType === "Birim Fiyatlı") {
          await saveLineItems(contract.id);
        }
      } else {
        isNewContract = true;
        const response = await apiRequest("POST", "/api/contracts", data);
        contract = await response.json();
        
        // Birim Fiyatlı ise iş kalemlerini kaydet
        if (contractType === "Birim Fiyatlı") {
          await saveLineItems(contract.id);
        }
      }
      
      // Proje bilgilerini güncelle (hem yeni hem düzenleme için)
      if (contract && contract.projectId) {
        const contractTotal = Number(contract.totalAmount) || 0;
        const advanceRate = Number(contract.advancePaymentRate) || 0;
        const advanceDeductionRate = Number(contract.advanceDeductionRate) || 0;
        const advanceAmount = contractTotal > 0 && advanceRate > 0 ? (contractTotal * advanceRate / 100) : 0;
        
        const projectUpdateData: any = {};
        if (isNewContract) {
          projectUpdateData.contractId = contract.id;
          projectUpdateData.contractType = contract.contractType || null;
        }
        if (contractTotal > 0) {
          projectUpdateData.contractAmount = contractTotal.toFixed(2);
        }
        if (!isNaN(advanceAmount)) {
          projectUpdateData.advancePayment = advanceAmount.toFixed(2);
        }
        if (!isNaN(advanceDeductionRate)) {
          projectUpdateData.advanceDeductionRate = advanceDeductionRate.toFixed(2);
        }
        
        if (Object.keys(projectUpdateData).length > 0) {
          try {
            await apiRequest("PATCH", `/api/projects/${contract.projectId}`, projectUpdateData);
            queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
          } catch (e) {
            console.error("Proje bilgileri güncellenemedi:", e);
            toast({
              title: "Uyarı",
              description: "Proje bilgileri güncellenemedi",
            });
          }
        }
        
        // Avans ödemesi kaydı yönetimi
        if (advanceRate > 0 && contractTotal > 0 && advanceAmount > 0) {
          try {
            // Mevcut avans kaydını bul
            const transactionsResponse = await fetch("/api/transactions");
            const allTransactions = await transactionsResponse.json();
            const existingAdvance = allTransactions.find((t: any) => 
              t.projectId === contract.projectId && 
              t.incomeKind === "Avans Ödemesi" &&
              t.description?.includes("Sözleşme Avansı")
            );
            
            const advanceData = {
              projectId: contract.projectId,
              type: "Gelir",
              incomeKind: "Avans Ödemesi",
              paymentMethod: contract.paymentMethod || null,
              description: `Sözleşme Avansı - ${contract.title} (%${advanceRate})`,
              amount: advanceAmount.toFixed(2),
              date: contract.signDate || new Date().toISOString().split('T')[0],
              status: "Beklemede",
            };
            
            if (existingAdvance) {
              // Mevcut kaydı güncelle
              await apiRequest("PATCH", `/api/transactions/${existingAdvance.id}`, advanceData);
            } else if (isNewContract) {
              // Yeni sözleşme için yeni kayıt oluştur
              await apiRequest("POST", "/api/transactions", advanceData);
            }
            queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
          } catch (e) {
            console.error("Avans kaydı işlenemedi:", e);
            toast({
              title: "Uyarı",
              description: "Avans kaydı güncellenemedi",
            });
          }
        }
      }
      
      if (contractDocFiles.length > 0 && contract) {
        for (const file of contractDocFiles) {
          const uploadResult = await handleContractDocUpload(file);
          if (uploadResult) {
            await apiRequest("POST", "/api/documents", {
              projectId: contract.projectId,
              name: `Sözleşme - ${contract.title || data.title} - ${file.name}`,
              category: "Sözleşme",
              fileUrl: uploadResult.fileUrl,
              fileType: uploadResult.fileType,
              fileSize: uploadResult.fileSize,
              description: `${contract.title || data.title} sözleşmesine ait döküman`,
            });
          }
        }
        queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
      }

      queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });
      toast({
        title: "Başarılı",
        description: editingContract ? "Sözleşme başarıyla güncellendi" : "Sözleşme başarıyla oluşturuldu",
      });
      setIsDialogOpen(false);
      setEditingContract(null);
      form.reset();
      setLineItems([]);
      setContractDocFiles([]);
    } catch (error: any) {
      toast({
        title: "Hata",
        description: error.message || "Sözleşme kaydedilirken bir hata oluştu",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const confirmDelete = () => {
    if (deleteContractId) {
      deleteContractMutation.mutate(deleteContractId);
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "-";
    const date = new Date(dateString);
    return date.toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  };

  const formatCurrency = (amount: string | null) => {
    if (!amount) return "-";
    return Number(amount).toLocaleString('tr-TR', { minimumFractionDigits: 2 }) + " TL";
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "Aktif": return "default";
      case "Tamamlandı": return "secondary";
      case "İptal": return "destructive";
      default: return "outline";
    }
  };

  const totalContractValue = filteredContracts.reduce((sum, c) => sum + Number(c.totalAmount || 0), 0);
  const activeContracts = filteredContracts.filter(c => c.status === "Aktif").length;

  if (isLoadingContracts) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-3xl font-bold">Sözleşme Yönetimi</h1>
          <p className="text-muted-foreground">Proje sözleşmelerini yönetin</p>
        </div>
        <Button onClick={() => handleAddContract()} data-testid="button-add-contract">
          <Plus className="h-4 w-4 mr-2" />
          Yeni Sözleşme
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Toplam Sözleşme</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{filteredContracts.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Aktif Sözleşmeler</CardTitle>
            <FileText className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{activeContracts}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Toplam Sözleşme Bedeli</CardTitle>
            <FileText className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{formatCurrency(totalContractValue.toString())}</div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Sözleşme adı, proje veya numara ile ara..."
            className="pl-10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            data-testid="input-search-contracts"
          />
        </div>
        <Select value={projectFilter} onValueChange={setProjectFilter}>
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
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-status-filter">
            <SelectValue placeholder="Durum" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tüm Durumlar</SelectItem>
            {contractStatusEnum.map((status) => (
              <SelectItem key={status} value={status}>
                {status}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sözleşme No</TableHead>
              <TableHead>Başlık</TableHead>
              <TableHead>Proje</TableHead>
              <TableHead>Tür</TableHead>
              <TableHead>Bedel</TableHead>
              <TableHead>Başlangıç</TableHead>
              <TableHead>Bitiş</TableHead>
              <TableHead>Durum</TableHead>
              <TableHead className="text-right">İşlemler</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredContracts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                  Sözleşme bulunamadı
                </TableCell>
              </TableRow>
            ) : (
              filteredContracts.map((contract) => {
                const project = projects.find(p => p.id === contract.projectId);
                return (
                  <TableRow key={contract.id} data-testid={`row-contract-${contract.id}`}>
                    <TableCell className="font-mono">{contract.contractNumber || "-"}</TableCell>
                    <TableCell className="font-medium">{contract.title}</TableCell>
                    <TableCell>{project?.name || "-"}</TableCell>
                    <TableCell>{contract.contractType || "-"}</TableCell>
                    <TableCell className="font-mono">{formatCurrency(contract.totalAmount)}</TableCell>
                    <TableCell>{formatDate(contract.startDate)}</TableCell>
                    <TableCell>{formatDate(contract.endDate)}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusBadgeVariant(contract.status)}>
                        {contract.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEditContract(contract)}
                          data-testid={`button-edit-contract-${contract.id}`}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteContractId(contract.id)}
                          data-testid={`button-delete-contract-${contract.id}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingContract ? "Sözleşme Düzenle" : "Yeni Sözleşme Ekle"}
            </DialogTitle>
            <DialogDescription>
              {editingContract
                ? "Sözleşme bilgilerini güncelleyin"
                : "Yeni bir sözleşme oluşturmak için bilgileri doldurun"}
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
                      <Select onValueChange={(value) => {
                        field.onChange(value);
                        const selectedProject = projects.find(p => p.id === value);
                        if (selectedProject?.customerId && form.getValues("partyType") === "Müşteri") {
                          form.setValue("relatedPartyId", selectedProject.customerId);
                        }
                        if (selectedProject) {
                          if (selectedProject.startDate && !form.getValues("startDate")) {
                            form.setValue("startDate", selectedProject.startDate);
                          }
                          if (selectedProject.endDate && !form.getValues("endDate")) {
                            form.setValue("endDate", selectedProject.endDate);
                          }
                        }
                      }} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-contract-project">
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
                  name="partyType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sözleşme Tarafı *</FormLabel>
                      <Select onValueChange={(value) => {
                        field.onChange(value);
                        // Müşteri seçilirse ve proje varsa, projenin müşterisini otomatik seç
                        if (value === "Müşteri") {
                          const selectedProjectId = form.getValues("projectId");
                          const selectedProject = projects.find(p => p.id === selectedProjectId);
                          if (selectedProject?.customerId) {
                            form.setValue("relatedPartyId", selectedProject.customerId);
                          } else {
                            form.setValue("relatedPartyId", "");
                          }
                        } else {
                          form.setValue("relatedPartyId", "");
                        }
                      }} value={field.value || "Müşteri"}>
                        <FormControl>
                          <SelectTrigger data-testid="select-contract-party-type">
                            <SelectValue placeholder="Taraf seçin" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {contractPartyTypeEnum.map((type) => (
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

                {/* Müşteri alanı - sadece partyType "Müşteri" ve proje müşterisi yoksa göster */}
                {form.watch("partyType") === "Müşteri" && (() => {
                  const selectedProjectId = form.watch("projectId");
                  const selectedProject = projects.find(p => p.id === selectedProjectId);
                  const projectCustomer = selectedProject?.customerId 
                    ? customers.find(c => c.id === selectedProject.customerId) 
                    : null;
                  
                  if (projectCustomer) {
                    return (
                      <FormItem>
                        <FormLabel>Müşteri</FormLabel>
                        <div className="flex items-center h-10 px-3 rounded-md border bg-muted/50">
                          <span className="text-sm">{projectCustomer.companyName ? (projectCustomer.name ? `${projectCustomer.companyName} (${projectCustomer.name})` : projectCustomer.companyName) : (projectCustomer.name ?? "")}</span>
                          <span className="text-xs text-muted-foreground ml-2">(Projeden otomatik)</span>
                        </div>
                      </FormItem>
                    );
                  }
                  return null;
                })()}

                {/* Müşteri seçimi - sadece proje müşterisi yoksa göster */}
                {form.watch("partyType") === "Müşteri" && (() => {
                  const selectedProjectId = form.watch("projectId");
                  const selectedProject = projects.find(p => p.id === selectedProjectId);
                  if (selectedProject?.customerId) return null;
                  
                  return (
                    <FormField
                      control={form.control}
                      name="relatedPartyId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Müşteri</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || ""}>
                            <FormControl>
                              <SelectTrigger data-testid="select-contract-related-party">
                                <SelectValue placeholder="Müşteri seçin" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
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
                  );
                })()}

                {/* Taşeron/Tedarikçi seçimi */}
                {form.watch("partyType") === "Taşeron/Tedarikçi" && (
                  <FormField
                    control={form.control}
                    name="relatedPartyId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Taşeron/Tedarikçi</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || ""}>
                          <FormControl>
                            <SelectTrigger data-testid="select-contract-related-party">
                              <SelectValue placeholder="Taşeron/Tedarikçi seçin" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {subcontractors.map((sub) => (
                              <SelectItem key={sub.id} value={sub.id}>
                                {sub.name}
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
                  name="contractNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sözleşme Numarası</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          placeholder="Örn: SZ-2024-001"
                          data-testid="input-contract-number"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Sözleşme Başlığı *</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder="Sözleşme başlığı"
                          data-testid="input-contract-title"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="contractType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sözleşme Türü</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || ""}>
                        <FormControl>
                          <SelectTrigger data-testid="select-contract-type">
                            <SelectValue placeholder="Tür seçin" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {contractTypeEnum.map((type) => (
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

                {form.watch("contractType") !== "Birim Fiyatlı" && (
                  <FormField
                    control={form.control}
                    name="totalAmount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Sözleşme Bedeli (TL) *</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            type="number"
                            step="0.01"
                            placeholder="0,00"
                            data-testid="input-contract-amount"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                {/* Birim Fiyatlı Sözleşme için İş Kalemleri Bölümü */}
                {form.watch("contractType") === "Birim Fiyatlı" && (
                  <div className="md:col-span-2 space-y-4 border rounded-lg p-4 bg-muted/30">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-lg">İş Kalemleri</h3>
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                          <Switch
                            id="isInvoiced"
                            checked={isInvoiced}
                            onCheckedChange={setIsInvoiced}
                            data-testid="switch-is-invoiced"
                          />
                          <Label htmlFor="isInvoiced">İş Faturalı</Label>
                        </div>
                        {isInvoiced && (
                          <div className="flex items-center gap-2">
                            <Label>KDV Oranı:</Label>
                            <Select value={String(vatRate)} onValueChange={(v) => setVatRate(Number(v))}>
                              <SelectTrigger className="w-24" data-testid="select-vat-rate">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {vatRateEnum.map((rate) => (
                                  <SelectItem key={rate} value={String(rate)}>
                                    %{rate}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="rounded-md border bg-background">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-16">Sıra No</TableHead>
                            <TableHead>İş Kalemi</TableHead>
                            <TableHead className="w-24">Birim</TableHead>
                            <TableHead className="w-28">Miktar</TableHead>
                            <TableHead className="w-32">Birim Fiyat (TL)</TableHead>
                            <TableHead className="w-32">Tutar (TL)</TableHead>
                            <TableHead className="w-12"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {lineItems.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={7} className="text-center text-muted-foreground py-4">
                                Henüz iş kalemi eklenmedi
                              </TableCell>
                            </TableRow>
                          ) : (
                            lineItems.map((item, index) => (
                              <TableRow key={index}>
                                <TableCell className="font-mono">{item.sequenceNo}</TableCell>
                                <TableCell>
                                  <Input
                                    value={item.itemName}
                                    onChange={(e) => updateLineItem(index, "itemName", e.target.value)}
                                    placeholder="İş kalemi adı"
                                    className="h-8"
                                    data-testid={`input-line-item-name-${index}`}
                                  />
                                </TableCell>
                                <TableCell>
                                  <Select value={item.unit} onValueChange={(v) => updateLineItem(index, "unit", v)}>
                                    <SelectTrigger className="h-8" data-testid={`select-line-item-unit-${index}`}>
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {unitOptions.map((unit) => (
                                        <SelectItem key={unit} value={unit}>{unit}</SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </TableCell>
                                <TableCell>
                                  <Input
                                    type="number"
                                    step="0.001"
                                    value={item.quantity}
                                    onChange={(e) => updateLineItem(index, "quantity", e.target.value)}
                                    placeholder="0"
                                    className="h-8"
                                    data-testid={`input-line-item-quantity-${index}`}
                                  />
                                </TableCell>
                                <TableCell>
                                  <Input
                                    type="number"
                                    step="0.01"
                                    value={item.unitPrice}
                                    onChange={(e) => updateLineItem(index, "unitPrice", e.target.value)}
                                    placeholder="0,00"
                                    className="h-8"
                                    data-testid={`input-line-item-price-${index}`}
                                  />
                                </TableCell>
                                <TableCell className="font-mono text-right">
                                  {Number(item.total).toLocaleString('tr-TR', { minimumFractionDigits: 2 })}
                                </TableCell>
                                <TableCell>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => removeLineItem(index)}
                                    data-testid={`button-remove-line-item-${index}`}
                                  >
                                    <X className="h-4 w-4 text-destructive" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </div>

                    <Button type="button" variant="outline" size="sm" onClick={addLineItem} data-testid="button-add-line-item">
                      <Plus className="h-4 w-4 mr-2" />
                      İş Kalemi Ekle
                    </Button>

                    {/* Toplam Hesaplama */}
                    <div className="flex flex-col items-end gap-2 pt-4 border-t">
                      <div className="flex items-center gap-4 text-sm">
                        <span className="text-muted-foreground">Toplam Tutar:</span>
                        <span className="font-mono font-semibold w-32 text-right">
                          {lineItemCalculations.subtotal.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL
                        </span>
                      </div>
                      {isInvoiced && (
                        <div className="flex items-center gap-4 text-sm">
                          <span className="text-muted-foreground">KDV (%{vatRate}):</span>
                          <span className="font-mono font-semibold w-32 text-right">
                            {lineItemCalculations.vatAmount.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL
                          </span>
                        </div>
                      )}
                      <div className="flex items-center gap-4 text-lg font-bold">
                        <span>{isInvoiced ? "KDV Dahil Toplam:" : "Genel Toplam:"}</span>
                        <span className="font-mono w-32 text-right text-primary">
                          {lineItemCalculations.grandTotal.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <FormField
                  control={form.control}
                  name="signDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>İmza Tarihi</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          type="date"
                          data-testid="input-contract-sign-date"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="startDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Başlangıç Tarihi</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          type="date"
                          data-testid="input-contract-start-date"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="endDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bitiş Tarihi</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? ""}
                          type="date"
                          data-testid="input-contract-end-date"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Durum</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-contract-status">
                            <SelectValue placeholder="Durum seçin" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {contractStatusEnum.map((status) => (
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

                {/* Kar Marjı - sadece Maliyet + Kar için */}
                {form.watch("contractType") === "Maliyet + Kar" && (
                  <FormField
                    control={form.control}
                    name="profitMargin"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Kar Marjı (%)</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            value={field.value ?? "0"}
                            type="number"
                            step="0.01"
                            placeholder="0"
                            data-testid="input-contract-profit-margin"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <FormField
                  control={form.control}
                  name="advancePaymentRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Avans Oranı (%)</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? "0"}
                          type="number"
                          step="0.01"
                          placeholder="0"
                          data-testid="input-contract-advance-rate"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="advanceDeductionRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Avans Kesinti Oranı (%)</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? "0"}
                          type="number"
                          step="0.01"
                          placeholder="0"
                          data-testid="input-contract-advance-deduction-rate"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="retentionRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Teminat Kesinti Oranı (%)</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          value={field.value ?? "0"}
                          type="number"
                          step="0.01"
                          placeholder="0"
                          data-testid="input-contract-retention-rate"
                        />
                      </FormControl>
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
                      <Select
                        onValueChange={field.onChange}
                        value={field.value ?? ""}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-contract-payment-method">
                            <SelectValue placeholder="Ödeme yöntemi seçin" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Nakit">Nakit</SelectItem>
                          <SelectItem value="Havale/EFT">Havale/EFT</SelectItem>
                          <SelectItem value="Çek">Çek</SelectItem>
                          <SelectItem value="Kredi Kartı">Kredi Kartı</SelectItem>
                        </SelectContent>
                      </Select>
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
                          placeholder="Sözleşme açıklaması..."
                          rows={3}
                          data-testid="input-contract-description"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="terms"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Sözleşme Maddeleri</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          value={field.value ?? ""}
                          placeholder="Sözleşme maddeleri ve koşulları..."
                          rows={4}
                          data-testid="input-contract-terms"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Notlar</FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          value={field.value ?? ""}
                          placeholder="Ek notlar..."
                          rows={2}
                          data-testid="input-contract-notes"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="md:col-span-2 space-y-2">
                  <Label className="text-sm font-medium flex items-center gap-1.5">
                    <Upload className="h-4 w-4" />
                    Sözleşme Dökümanı
                  </Label>
                  <Input
                    type="file"
                    multiple
                    accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
                    onChange={(e) => {
                      if (e.target.files) {
                        setContractDocFiles(prev => [...prev, ...Array.from(e.target.files!)]);
                      }
                    }}
                    data-testid="input-contract-doc-file"
                  />
                  {contractDocFiles.length > 0 && (
                    <div className="space-y-1">
                      {contractDocFiles.map((file, i) => (
                        <div key={i} className="flex items-center justify-between text-xs bg-muted/50 rounded px-2 py-1">
                          <span className="truncate">{file.name}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-5 w-5 shrink-0"
                            onClick={() => setContractDocFiles(prev => prev.filter((_, idx) => idx !== i))}
                            data-testid={`button-remove-contract-doc-${i}`}
                          >
                            <X className="h-3 w-3 text-destructive" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Yüklenen dosyalar otomatik olarak Dökümanlar modülüne eklenir.
                  </p>
                </div>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsDialogOpen(false);
                    setEditingContract(null);
                    form.reset();
                  }}
                  data-testid="button-cancel-contract"
                >
                  İptal
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  data-testid="button-save-contract"
                >
                  {isSaving && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {editingContract ? "Güncelle" : "Oluştur"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteContractId} onOpenChange={(open) => !open && setDeleteContractId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sözleşmeyi Sil</AlertDialogTitle>
            <AlertDialogDescription>
              Bu sözleşmeyi silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-contract">İptal</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              disabled={deleteContractMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-contract"
            >
              {deleteContractMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Sil
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
