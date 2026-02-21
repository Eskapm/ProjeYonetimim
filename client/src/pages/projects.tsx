import React, { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { ProjectCard } from "@/components/project-card";
import { PrintButton } from "@/components/print-button";
import { PrintHeader } from "@/components/print-header";
import { ExportToExcel } from "@/components/export-to-excel";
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
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Search, Loader2, UserPlus, FileText, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertProjectSchema, type InsertProject, type Project, type Customer, type Contract, type ContactPerson, projectStatusEnum, contractTypeEnum, contractStatusEnum, contractPartyTypeEnum, paymentMethodEnum } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useProjectContext } from "@/hooks/use-project-context";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type CustomerMode = "none" | "new" | "existing";
type ContractMode = "none" | "new" | "existing";

export default function Projects() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deleteProjectId, setDeleteProjectId] = useState<string | null>(null);
  const [location, setLocation] = useLocation();
  const { toast } = useToast();
  const { setActiveProjectId } = useProjectContext();

  const [customerMode, setCustomerMode] = useState<CustomerMode>("none");
  const [contractMode, setContractMode] = useState<ContractMode>("none");

  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerCompanyName, setNewCustomerCompanyName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerEmail, setNewCustomerEmail] = useState("");
  const [newCustomerContacts, setNewCustomerContacts] = useState<ContactPerson[]>([]);

  const [newContractTitle, setNewContractTitle] = useState("");
  const [newContractNumber, setNewContractNumber] = useState("");
  const [newContractType, setNewContractType] = useState("");
  const [newContractAmount, setNewContractAmount] = useState("");
  const [newContractAdvanceRate, setNewContractAdvanceRate] = useState("");
  const [newContractAdvanceDeductionRate, setNewContractAdvanceDeductionRate] = useState("");
  const [newContractRetentionRate, setNewContractRetentionRate] = useState("");
  const [newContractSignDate, setNewContractSignDate] = useState("");
  const [newContractStatus, setNewContractStatus] = useState("Taslak");
  const [newContractProfitMargin, setNewContractProfitMargin] = useState("");
  const [newContractPaymentMethod, setNewContractPaymentMethod] = useState("");
  const [newContractDescription, setNewContractDescription] = useState("");
  const [newContractTerms, setNewContractTerms] = useState("");
  const [newContractNotes, setNewContractNotes] = useState("");
  const [newContractPartyType, setNewContractPartyType] = useState("Müşteri");
  const [newContractRelatedPartyId, setNewContractRelatedPartyId] = useState("");
  const [contractFiles, setContractFiles] = useState<File[]>([]);

  const [customerSectionOpen, setCustomerSectionOpen] = useState(false);
  const [contractSectionOpen, setContractSectionOpen] = useState(false);

  const [isSaving, setIsSaving] = useState(false);

  const { data: projects = [], isLoading, error } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ["/api/customers"],
  });

  const { data: contracts = [] } = useQuery<Contract[]>({
    queryKey: ["/api/contracts"],
  });

  const { data: subcontractors = [] } = useQuery<any[]>({
    queryKey: ["/api/subcontractors"],
  });

  const updateProjectMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertProject> }) => {
      const response = await apiRequest("PATCH", `/api/projects/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Başarılı",
        description: "Proje başarıyla güncellendi",
      });
      setIsDialogOpen(false);
      setEditingProject(null);
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "Proje güncellenirken bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  const deleteProjectMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/projects/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Başarılı",
        description: "Proje başarıyla silindi",
      });
      setDeleteProjectId(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "Proje silinirken bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  const form = useForm<InsertProject>({
    resolver: zodResolver(insertProjectSchema),
    defaultValues: {
      name: "",
      location: "",
      area: "",
      startDate: "",
      endDate: "",
      status: "Planlama",
      description: "",
      notes: "",
      customerId: "none",
      contractId: "none",
      contractType: "",
      contractAmount: "",
      profitMargin: "",
      advancePayment: "",
      advanceDeductionRate: "",
    },
  });

  const handleContractFileUpload = async (file: File): Promise<{ fileUrl: string; fileType: string; fileSize: number } | null> => {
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
      return null;
    }
  };

  const resetInlineFields = () => {
    setCustomerMode("none");
    setContractMode("none");
    setNewCustomerName("");
    setNewCustomerCompanyName("");
    setNewCustomerPhone("");
    setNewCustomerEmail("");
    setNewCustomerContacts([]);
    setNewContractTitle("");
    setNewContractNumber("");
    setNewContractType("");
    setNewContractAmount("");
    setNewContractAdvanceRate("");
    setNewContractAdvanceDeductionRate("");
    setNewContractRetentionRate("");
    setNewContractSignDate("");
    setNewContractStatus("Taslak");
    setNewContractProfitMargin("");
    setNewContractPaymentMethod("");
    setNewContractDescription("");
    setNewContractTerms("");
    setNewContractNotes("");
    setNewContractPartyType("Müşteri");
    setNewContractRelatedPartyId("");
    setContractFiles([]);
    setCustomerSectionOpen(false);
    setContractSectionOpen(false);
  };

  const onSubmit = async (data: InsertProject) => {
    const cleanedData = {
      ...data,
      location: data.location || null,
      area: data.area || null,
      startDate: data.startDate || null,
      endDate: data.endDate || null,
      description: data.description || null,
      notes: data.notes || null,
      customerId: (data.customerId === "" || data.customerId === "none" || !data.customerId) ? null : data.customerId,
      contractId: (data.contractId === "" || data.contractId === "none" || !data.contractId) ? null : data.contractId,
      contractType: (data.contractType === "" || data.contractType === "none" || !data.contractType) ? null : data.contractType,
      contractAmount: data.contractAmount || null,
      profitMargin: data.profitMargin || null,
      advancePayment: data.advancePayment || null,
      advanceDeductionRate: data.advanceDeductionRate || null,
    };

    if (editingProject) {
      updateProjectMutation.mutate({ id: editingProject.id, data: cleanedData });
      return;
    }

    setIsSaving(true);
    try {
      let customerId: string | null = null;
      let contractId: string | null = null;

      if (customerMode === "new") {
        if (!newCustomerName.trim() && !newCustomerCompanyName.trim()) {
          toast({
            title: "Hata",
            description: "Müşteri için Ad Soyad veya Firma Adı alanlarından en az birini doldurun",
            variant: "destructive",
          });
          setIsSaving(false);
          return;
        }
        const customerRes = await apiRequest("POST", "/api/customers", {
          name: newCustomerName || "",
          companyName: newCustomerCompanyName || "",
          phone: newCustomerPhone || "",
          email: newCustomerEmail || "",
          contacts: newCustomerContacts.filter(c => c.name.trim()),
        });
        const newCustomer = await customerRes.json();
        customerId = newCustomer.id;
      } else if (customerMode === "existing") {
        customerId = cleanedData.customerId;
      }

      if (contractMode === "new") {
        if (!newContractTitle.trim()) {
          toast({ title: "Hata", description: "Sözleşme başlığı zorunludur", variant: "destructive" });
          setIsSaving(false);
          return;
        }
        if (newContractType !== "Birim Fiyatlı" && !newContractAmount.trim()) {
          toast({ title: "Hata", description: "Sözleşme tutarı zorunludur", variant: "destructive" });
          setIsSaving(false);
          return;
        }
      }

      const existingContractId = contractMode === "existing" ? cleanedData.contractId : null;

      const projectRes = await apiRequest("POST", "/api/projects", {
        ...cleanedData,
        customerId: customerId,
        contractId: existingContractId,
        contractType: contractMode === "new" ? (newContractType || null) : cleanedData.contractType,
        contractAmount: contractMode === "new" ? (newContractAmount || null) : cleanedData.contractAmount,
        advancePayment: contractMode === "new" ? (
          Number(newContractAmount || 0) > 0 && Number(newContractAdvanceRate || 0) > 0
            ? (Number(newContractAmount) * Number(newContractAdvanceRate) / 100).toFixed(2)
            : null
        ) : cleanedData.advancePayment,
        advanceDeductionRate: contractMode === "new" ? (newContractAdvanceDeductionRate || null) : cleanedData.advanceDeductionRate,
        profitMargin: contractMode === "new" ? (newContractProfitMargin || null) : cleanedData.profitMargin,
      });
      const newProject = await projectRes.json();

      if (contractMode === "new") {
        try {
          const relatedPartyId = newContractPartyType === "Müşteri" ? (customerId || newContractRelatedPartyId || null) : (newContractRelatedPartyId || null);
          
          const contractRes = await apiRequest("POST", "/api/contracts", {
            projectId: newProject.id,
            title: newContractTitle,
            contractNumber: newContractNumber || null,
            contractType: newContractType || null,
            totalAmount: newContractAmount || "0",
            startDate: cleanedData.startDate || null,
            endDate: cleanedData.endDate || null,
            signDate: newContractSignDate || null,
            advancePaymentRate: newContractAdvanceRate || "0",
            advanceDeductionRate: newContractAdvanceDeductionRate || "0",
            retentionRate: newContractRetentionRate || "0",
            profitMargin: newContractProfitMargin || null,
            paymentMethod: newContractPaymentMethod || null,
            status: newContractStatus || "Taslak",
            description: newContractDescription || null,
            terms: newContractTerms || null,
            notes: newContractNotes || null,
            relatedPartyId: relatedPartyId,
            partyType: newContractPartyType || "Müşteri",
          });
          const newContract = await contractRes.json();
          contractId = newContract.id;

          await apiRequest("PATCH", `/api/projects/${newProject.id}`, {
            contractId: contractId,
          });

          if (contractFiles.length > 0) {
            for (const file of contractFiles) {
              const uploadResult = await handleContractFileUpload(file);
              if (uploadResult) {
                await apiRequest("POST", "/api/documents", {
                  projectId: newProject.id,
                  name: `Sözleşme - ${newContractTitle} - ${file.name}`,
                  category: "Sözleşme",
                  fileUrl: uploadResult.fileUrl,
                  fileType: uploadResult.fileType,
                  fileSize: uploadResult.fileSize,
                  description: `${newContractTitle} sözleşmesine ait döküman`,
                });
              }
            }
            queryClient.invalidateQueries({ queryKey: ["/api/documents"] });
          }
        } catch (contractError: any) {
          toast({
            title: "Uyarı",
            description: "Proje oluşturuldu ancak sözleşme eklenirken hata oluştu. Sözleşmeyi daha sonra ekleyebilirsiniz.",
            variant: "destructive",
          });
        }
      }

      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/customers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/contracts"] });

      setActiveProjectId(newProject.id);

      toast({
        title: "Başarılı",
        description: "Proje başarıyla oluşturuldu",
      });
      setIsDialogOpen(false);
      form.reset();
      resetInlineFields();
    } catch (error: any) {
      toast({
        title: "Hata",
        description: error.message || "Proje oluşturulurken bir hata oluştu",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddProject = () => {
    setEditingProject(null);
    form.reset({
      name: "",
      location: "",
      area: "",
      startDate: "",
      endDate: "",
      status: "Planlama",
      description: "",
      notes: "",
      customerId: "none",
      contractId: "none",
      contractType: "",
      contractAmount: "",
      profitMargin: "",
      advancePayment: "",
      advanceDeductionRate: "",
    });
    resetInlineFields();
    setIsDialogOpen(true);
  };

  const handleEditProject = React.useCallback((project: Project) => {
    setEditingProject(project);
    form.reset({
      name: project.name,
      location: project.location ?? "",
      area: project.area ?? "",
      startDate: project.startDate ?? "",
      endDate: project.endDate ?? "",
      status: project.status,
      description: project.description ?? "",
      notes: project.notes ?? "",
      customerId: project.customerId ?? "none",
      contractId: (project as any).contractId ?? "none",
      contractType: project.contractType ?? "",
      contractAmount: project.contractAmount ?? "",
      profitMargin: project.profitMargin ?? "",
      advancePayment: project.advancePayment ?? "",
      advanceDeductionRate: project.advanceDeductionRate ?? "",
    });
    if (project.customerId) {
      setCustomerMode("existing");
    } else {
      setCustomerMode("none");
    }
    if ((project as any).contractId) {
      setContractMode("existing");
    } else {
      setContractMode("none");
    }
    setCustomerSectionOpen(false);
    setContractSectionOpen(false);
    setIsDialogOpen(true);
  }, [form]);

  const handleDeleteProject = (id: string) => {
    setDeleteProjectId(id);
  };

  const confirmDelete = () => {
    if (deleteProjectId) {
      deleteProjectMutation.mutate(deleteProjectId);
    }
  };

  const filteredProjects = projects.filter((project) => {
    const matchesSearch = project.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      project.location?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "all" || project.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getProjectWithCostPerSqm = (project: Project) => {
    return {
      ...project,
      costPerSqm: "0 TL",
    };
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const editId = params.get('edit');
    const action = params.get('action');
    
    if (editId && projects.length > 0 && !isDialogOpen) {
      const project = projects.find(p => p.id === editId);
      if (project) {
        handleEditProject(project);
      }
    } else if (action === 'new' && !isDialogOpen) {
      handleAddProject();
      const url = new URL(window.location.href);
      url.searchParams.delete('action');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  }, [location, projects, isDialogOpen, handleEditProject]);

  return (
    <div className="space-y-6">
      <PrintHeader documentTitle="PROJELER LİSTESİ" />
      
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Projeler</h1>
          <p className="text-muted-foreground mt-1">Tüm projelerinizi görüntüleyin ve yönetin</p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={handleAddProject} data-testid="button-add-project">
            <Plus className="h-4 w-4 mr-2" />
            Yeni Proje Ekle
          </Button>
          <ExportToExcel
            data={filteredProjects.map((project) => ({
              "Proje Adı": project.name,
              "Konum": project.location || "-",
              "Alan (m²)": project.area || "-",
              "Başlangıç Tarihi": project.startDate || "-",
              "Bitiş Tarihi": project.endDate || "-",
              "Durum": project.status,
              "Açıklama": project.description || "-",
              "Notlar": project.notes || "-",
            }))}
            filename="projeler"
            sheetName="Projeler"
            documentTitle="PROJELER LİSTESİ"
          />
          <PrintButton />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 no-print">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Proje adı veya konum ile ara..."
            className="pl-10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            data-testid="input-search-projects"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[200px]" data-testid="select-status-filter">
            <SelectValue placeholder="Durum filtrele" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tüm Durumlar</SelectItem>
            {projectStatusEnum.map((status) => (
              <SelectItem key={status} value={status}>
                {status}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error && (
        <div className="text-center py-12">
          <p className="text-destructive">Projeler yüklenirken bir hata oluştu</p>
          <p className="text-muted-foreground text-sm mt-2">{error.message}</p>
        </div>
      )}

      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="h-48 w-full rounded-lg" />
            </div>
          ))}
        </div>
      )}

      {!isLoading && !error && filteredProjects.length === 0 && (
        <div className="text-center py-12">
          <p className="text-muted-foreground text-lg">
            {searchTerm || statusFilter !== "all" 
              ? "Proje bulunamadı" 
              : "Henüz proje eklenmemiş"}
          </p>
          {!searchTerm && statusFilter === "all" && (
            <Button onClick={handleAddProject} className="mt-4" data-testid="button-add-first-project">
              <Plus className="h-4 w-4 mr-2" />
              İlk Projeyi Ekle
            </Button>
          )}
        </div>
      )}

      {!isLoading && !error && filteredProjects.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProjects.map((project) => {
            const projectWithCost = getProjectWithCostPerSqm(project);
            return (
              <ProjectCard
                key={project.id}
                id={project.id}
                name={project.name}
                location={project.location || undefined}
                area={project.area || undefined}
                startDate={project.startDate || undefined}
                endDate={project.endDate || undefined}
                status={project.status}
                costPerSqm={projectWithCost.costPerSqm}
                onView={() => {}}
                onEdit={() => handleEditProject(project)}
                onDelete={() => handleDeleteProject(project.id)}
              />
            );
          })}
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        if (!open) {
          setIsDialogOpen(false);
          setEditingProject(null);
          form.reset();
          resetInlineFields();
          if (window.location.search.includes('edit=')) {
            const url = new URL(window.location.href);
            url.searchParams.delete('edit');
            window.history.replaceState({}, '', url.pathname + url.search);
          }
        } else {
          setIsDialogOpen(true);
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingProject ? "Proje Düzenle" : "Yeni Proje Ekle"}
            </DialogTitle>
            <DialogDescription>
              {editingProject 
                ? "Proje bilgilerini güncelleyin" 
                : "Yeni bir proje oluşturmak için bilgileri doldurun. Müşteri ve sözleşme bilgilerini isterseniz buradan ekleyin."}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Proje Adı *</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Örn: Ataşehir Konut Projesi" data-testid="input-project-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Konum</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value ?? ""} placeholder="Örn: İstanbul, Ataşehir" data-testid="input-project-location" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="area"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Alan (m²)</FormLabel>
                      <FormControl>
                        <Input {...field} value={field.value ?? ""} type="number" step="0.01" placeholder="0,00" data-testid="input-project-area" />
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
                        <Input {...field} value={field.value ?? ""} type="date" data-testid="input-project-start-date" />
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
                        <Input {...field} value={field.value ?? ""} type="date" data-testid="input-project-end-date" />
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
                      <FormLabel>Durum *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-project-status">
                            <SelectValue placeholder="Durum seçin" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {projectStatusEnum.map((status) => (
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
              </div>

              {/* Müşteri Bölümü */}
              <div className="border rounded-md">
                <button
                  type="button"
                  className="flex items-center justify-between gap-2 w-full p-3 text-left"
                  onClick={() => setCustomerSectionOpen(!customerSectionOpen)}
                  data-testid="button-toggle-customer-section"
                >
                  <div className="flex items-center gap-2">
                    <UserPlus className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium text-sm">Müşteri Bilgileri</span>
                    {customerMode === "new" && <span className="text-xs text-muted-foreground">(Yeni müşteri eklenecek)</span>}
                    {customerMode === "existing" && <span className="text-xs text-muted-foreground">(Mevcut müşteri seçildi)</span>}
                    {customerMode === "none" && <span className="text-xs text-muted-foreground">(Opsiyonel)</span>}
                  </div>
                  {customerSectionOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>

                {customerSectionOpen && (
                  <div className="px-3 pb-3 space-y-3 border-t pt-3">
                    {!editingProject && (
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant={customerMode === "none" ? "default" : "outline"}
                          size="sm"
                          onClick={() => setCustomerMode("none")}
                          data-testid="button-customer-none"
                        >
                          Yok
                        </Button>
                        <Button
                          type="button"
                          variant={customerMode === "new" ? "default" : "outline"}
                          size="sm"
                          onClick={() => setCustomerMode("new")}
                          data-testid="button-customer-new"
                        >
                          <UserPlus className="h-3 w-3 mr-1" />
                          Yeni Müşteri
                        </Button>
                        {customers.length > 0 && (
                          <Button
                            type="button"
                            variant={customerMode === "existing" ? "default" : "outline"}
                            size="sm"
                            onClick={() => setCustomerMode("existing")}
                            data-testid="button-customer-existing"
                          >
                            Mevcut Müşteri
                          </Button>
                        )}
                      </div>
                    )}

                    {customerMode === "new" && !editingProject && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label className="text-sm">Ad Soyad</Label>
                          <Input
                            value={newCustomerName}
                            onChange={(e) => setNewCustomerName(e.target.value)}
                            placeholder="Kişi adı soyadı"
                            data-testid="input-new-customer-name"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Firma Adı</Label>
                          <Input
                            value={newCustomerCompanyName}
                            onChange={(e) => setNewCustomerCompanyName(e.target.value)}
                            placeholder="Firma adı"
                            data-testid="input-new-customer-company"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">Telefon</Label>
                          <Input
                            value={newCustomerPhone}
                            onChange={(e) => setNewCustomerPhone(e.target.value)}
                            placeholder="Telefon numarası"
                            data-testid="input-new-customer-phone"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-sm">E-posta</Label>
                          <Input
                            value={newCustomerEmail}
                            onChange={(e) => setNewCustomerEmail(e.target.value)}
                            placeholder="E-posta adresi"
                            type="email"
                            data-testid="input-new-customer-email"
                          />
                        </div>
                        <p className="text-xs text-muted-foreground md:col-span-2">
                          Ad Soyad veya Firma Adı alanlarından en az birini doldurun.
                        </p>

                        {newCustomerCompanyName.trim() && (
                          <div className="md:col-span-2 space-y-3 border rounded-lg p-3 mt-1">
                            <div className="flex items-center justify-between">
                              <Label className="text-sm font-medium">İletişim Kişileri</Label>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setNewCustomerContacts(prev => [...prev, { name: "", phone: "", email: "", title: "" }])}
                                data-testid="button-add-inline-contact"
                              >
                                <UserPlus className="h-4 w-4 mr-2" />
                                Kişi Ekle
                              </Button>
                            </div>
                            {newCustomerContacts.length === 0 ? (
                              <p className="text-xs text-muted-foreground text-center py-2">
                                Henüz iletişim kişisi eklenmemiş.
                              </p>
                            ) : (
                              newCustomerContacts.map((contact, index) => (
                                <div key={index} className="border rounded-md p-3 space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs font-medium">Kişi {index + 1}</span>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => setNewCustomerContacts(prev => prev.filter((_, i) => i !== index))}
                                      data-testid={`button-remove-inline-contact-${index}`}
                                    >
                                      <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    <div>
                                      <label className="text-xs font-medium">Ad Soyad *</label>
                                      <Input
                                        placeholder="Örn: Ahmet Yılmaz"
                                        value={contact.name}
                                        onChange={(e) => {
                                          const updated = [...newCustomerContacts];
                                          updated[index] = { ...updated[index], name: e.target.value };
                                          setNewCustomerContacts(updated);
                                        }}
                                        data-testid={`input-inline-contact-name-${index}`}
                                      />
                                    </div>
                                    <div>
                                      <label className="text-xs font-medium">Ünvan</label>
                                      <Input
                                        placeholder="Örn: Genel Müdür"
                                        value={contact.title || ""}
                                        onChange={(e) => {
                                          const updated = [...newCustomerContacts];
                                          updated[index] = { ...updated[index], title: e.target.value };
                                          setNewCustomerContacts(updated);
                                        }}
                                        data-testid={`input-inline-contact-title-${index}`}
                                      />
                                    </div>
                                    <div>
                                      <label className="text-xs font-medium">Telefon</label>
                                      <Input
                                        placeholder="Örn: +90 532 555 66 77"
                                        value={contact.phone || ""}
                                        onChange={(e) => {
                                          const updated = [...newCustomerContacts];
                                          updated[index] = { ...updated[index], phone: e.target.value };
                                          setNewCustomerContacts(updated);
                                        }}
                                        data-testid={`input-inline-contact-phone-${index}`}
                                      />
                                    </div>
                                    <div>
                                      <label className="text-xs font-medium">E-posta</label>
                                      <Input
                                        type="email"
                                        placeholder="Örn: ahmet@firma.com"
                                        value={contact.email || ""}
                                        onChange={(e) => {
                                          const updated = [...newCustomerContacts];
                                          updated[index] = { ...updated[index], email: e.target.value };
                                          setNewCustomerContacts(updated);
                                        }}
                                        data-testid={`input-inline-contact-email-${index}`}
                                      />
                                    </div>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {(customerMode === "existing" || editingProject) && (
                      <FormField
                        control={form.control}
                        name="customerId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Müşteri Seçin</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || "none"}>
                              <FormControl>
                                <SelectTrigger data-testid="select-project-customer">
                                  <SelectValue placeholder="Müşteri seçin" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="none">Müşteri yok</SelectItem>
                                {customers.map((customer) => (
                                  <SelectItem key={customer.id} value={customer.id}>
                                    {customer.companyName
                                      ? customer.name
                                        ? `${customer.companyName} (${customer.name})`
                                        : customer.companyName
                                      : customer.name ?? ""}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}
                  </div>
                )}
              </div>

              {/* Sözleşme Bölümü */}
              <div className="border rounded-md">
                <button
                  type="button"
                  className="flex items-center justify-between gap-2 w-full p-3 text-left"
                  onClick={() => setContractSectionOpen(!contractSectionOpen)}
                  data-testid="button-toggle-contract-section"
                >
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium text-sm">Sözleşme Bilgileri</span>
                    {contractMode === "new" && <span className="text-xs text-muted-foreground">(Yeni sözleşme eklenecek)</span>}
                    {contractMode === "existing" && <span className="text-xs text-muted-foreground">(Mevcut sözleşme seçildi)</span>}
                    {contractMode === "none" && <span className="text-xs text-muted-foreground">(Opsiyonel)</span>}
                  </div>
                  {contractSectionOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>

                {contractSectionOpen && (
                  <div className="px-3 pb-3 space-y-3 border-t pt-3">
                    {!editingProject && (
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant={contractMode === "none" ? "default" : "outline"}
                          size="sm"
                          onClick={() => setContractMode("none")}
                          data-testid="button-contract-none"
                        >
                          Yok
                        </Button>
                        <Button
                          type="button"
                          variant={contractMode === "new" ? "default" : "outline"}
                          size="sm"
                          onClick={() => setContractMode("new")}
                          data-testid="button-contract-new"
                        >
                          <FileText className="h-3 w-3 mr-1" />
                          Yeni Sözleşme
                        </Button>
                        {contracts.length > 0 && (
                          <Button
                            type="button"
                            variant={contractMode === "existing" ? "default" : "outline"}
                            size="sm"
                            onClick={() => setContractMode("existing")}
                            data-testid="button-contract-existing"
                          >
                            Mevcut Sözleşme
                          </Button>
                        )}
                      </div>
                    )}

                    {contractMode === "new" && !editingProject && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <Label className="text-sm">Sözleşme Tarafı *</Label>
                            <Select value={newContractPartyType} onValueChange={(value) => {
                              setNewContractPartyType(value);
                              setNewContractRelatedPartyId("");
                            }}>
                              <SelectTrigger data-testid="select-new-contract-party-type">
                                <SelectValue placeholder="Taraf seçin" />
                              </SelectTrigger>
                              <SelectContent>
                                {contractPartyTypeEnum.map((type) => (
                                  <SelectItem key={type} value={type}>{type}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          {newContractPartyType === "Müşteri" && customerMode === "new" && (
                            <div className="space-y-1.5">
                              <Label className="text-sm">Müşteri</Label>
                              <div className="flex items-center h-9 px-3 rounded-md border bg-muted/50">
                                <span className="text-sm">{newCustomerCompanyName || newCustomerName || "Yeni müşteri"}</span>
                                <span className="text-xs text-muted-foreground ml-2">(Yukarıdan otomatik)</span>
                              </div>
                            </div>
                          )}

                          {newContractPartyType === "Müşteri" && customerMode === "existing" && (() => {
                            const selectedCustomerId = form.watch("customerId");
                            const selectedCustomer = selectedCustomerId && selectedCustomerId !== "none" ? customers.find(c => c.id === selectedCustomerId) : null;
                            if (selectedCustomer) {
                              return (
                                <div className="space-y-1.5">
                                  <Label className="text-sm">Müşteri</Label>
                                  <div className="flex items-center h-9 px-3 rounded-md border bg-muted/50">
                                    <span className="text-sm">{selectedCustomer.companyName ? (selectedCustomer.name ? `${selectedCustomer.companyName} (${selectedCustomer.name})` : selectedCustomer.companyName) : (selectedCustomer.name ?? "")}</span>
                                    <span className="text-xs text-muted-foreground ml-2">(Seçilen müşteri)</span>
                                  </div>
                                </div>
                              );
                            }
                            return (
                              <div className="space-y-1.5">
                                <Label className="text-sm">Müşteri</Label>
                                <Select value={newContractRelatedPartyId} onValueChange={setNewContractRelatedPartyId}>
                                  <SelectTrigger data-testid="select-new-contract-customer">
                                    <SelectValue placeholder="Müşteri seçin" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {customers.map((customer) => (
                                      <SelectItem key={customer.id} value={customer.id}>
                                        {customer.companyName ? (customer.name ? `${customer.companyName} (${customer.name})` : customer.companyName) : (customer.name ?? "")}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            );
                          })()}

                          {newContractPartyType === "Müşteri" && customerMode === "none" && (
                            <div className="space-y-1.5">
                              <Label className="text-sm">Müşteri</Label>
                              <Select value={newContractRelatedPartyId} onValueChange={setNewContractRelatedPartyId}>
                                <SelectTrigger data-testid="select-new-contract-customer">
                                  <SelectValue placeholder="Müşteri seçin" />
                                </SelectTrigger>
                                <SelectContent>
                                  {customers.map((customer) => (
                                    <SelectItem key={customer.id} value={customer.id}>
                                      {customer.companyName ? (customer.name ? `${customer.companyName} (${customer.name})` : customer.companyName) : (customer.name ?? "")}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          )}

                          {newContractPartyType === "Taşeron/Tedarikçi" && (
                            <div className="space-y-1.5">
                              <Label className="text-sm">Taşeron/Tedarikçi</Label>
                              <Select value={newContractRelatedPartyId} onValueChange={setNewContractRelatedPartyId}>
                                <SelectTrigger data-testid="select-new-contract-subcontractor">
                                  <SelectValue placeholder="Taşeron/Tedarikçi seçin" />
                                </SelectTrigger>
                                <SelectContent>
                                  {subcontractors.map((sub: any) => (
                                    <SelectItem key={sub.id} value={sub.id}>
                                      {sub.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          )}

                          <div className="space-y-1.5">
                            <Label className="text-sm">Sözleşme No</Label>
                            <Input
                              value={newContractNumber}
                              onChange={(e) => setNewContractNumber(e.target.value)}
                              placeholder="Örn: SZ-2024-001"
                              data-testid="input-new-contract-number"
                            />
                          </div>
                          <div className="space-y-1.5 md:col-span-2">
                            <Label className="text-sm">Sözleşme Başlığı *</Label>
                            <Input
                              value={newContractTitle}
                              onChange={(e) => setNewContractTitle(e.target.value)}
                              placeholder="Sözleşme başlığı"
                              data-testid="input-new-contract-title"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-sm">Sözleşme Türü</Label>
                            <Select value={newContractType} onValueChange={setNewContractType}>
                              <SelectTrigger data-testid="select-new-contract-type">
                                <SelectValue placeholder="Tür seçin" />
                              </SelectTrigger>
                              <SelectContent>
                                {contractTypeEnum.map((type) => (
                                  <SelectItem key={type} value={type}>{type}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          {newContractType !== "Birim Fiyatlı" && (
                            <div className="space-y-1.5">
                              <Label className="text-sm">Sözleşme Bedeli (TL) *</Label>
                              <Input
                                value={newContractAmount}
                                onChange={(e) => setNewContractAmount(e.target.value)}
                                type="number"
                                step="0.01"
                                placeholder="0,00"
                                data-testid="input-new-contract-amount"
                              />
                            </div>
                          )}

                          {newContractType === "Birim Fiyatlı" && (
                            <div className="md:col-span-2 p-3 bg-muted/50 rounded-md">
                              <p className="text-sm text-muted-foreground">
                                Birim fiyatlı sözleşme için iş kalemleri, proje kaydedildikten sonra Sözleşmeler modülünden düzenlenebilir.
                              </p>
                            </div>
                          )}

                          <div className="space-y-1.5">
                            <Label className="text-sm">İmza Tarihi</Label>
                            <Input
                              value={newContractSignDate}
                              onChange={(e) => setNewContractSignDate(e.target.value)}
                              type="date"
                              data-testid="input-new-contract-sign-date"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-sm">Durum</Label>
                            <Select value={newContractStatus} onValueChange={setNewContractStatus}>
                              <SelectTrigger data-testid="select-new-contract-status">
                                <SelectValue placeholder="Durum seçin" />
                              </SelectTrigger>
                              <SelectContent>
                                {contractStatusEnum.map((status) => (
                                  <SelectItem key={status} value={status}>{status}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          {newContractType === "Maliyet + Kar" && (
                            <div className="space-y-1.5">
                              <Label className="text-sm">Kar Marjı (%)</Label>
                              <Input
                                value={newContractProfitMargin}
                                onChange={(e) => setNewContractProfitMargin(e.target.value)}
                                type="number"
                                step="0.01"
                                placeholder="0"
                                data-testid="input-new-contract-profit-margin"
                              />
                            </div>
                          )}

                          <div className="space-y-1.5">
                            <Label className="text-sm">Avans Oranı (%)</Label>
                            <Input
                              value={newContractAdvanceRate}
                              onChange={(e) => setNewContractAdvanceRate(e.target.value)}
                              type="number"
                              step="0.01"
                              placeholder="0"
                              data-testid="input-new-contract-advance-rate"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-sm">Avans Kesinti Oranı (%)</Label>
                            <Input
                              value={newContractAdvanceDeductionRate}
                              onChange={(e) => setNewContractAdvanceDeductionRate(e.target.value)}
                              type="number"
                              step="0.01"
                              placeholder="0"
                              data-testid="input-new-contract-advance-deduction-rate"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-sm">Teminat Kesinti Oranı (%)</Label>
                            <Input
                              value={newContractRetentionRate}
                              onChange={(e) => setNewContractRetentionRate(e.target.value)}
                              type="number"
                              step="0.01"
                              placeholder="0"
                              data-testid="input-new-contract-retention-rate"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-sm">Ödeme Yöntemi</Label>
                            <Select value={newContractPaymentMethod} onValueChange={setNewContractPaymentMethod}>
                              <SelectTrigger data-testid="select-new-contract-payment-method">
                                <SelectValue placeholder="Ödeme yöntemi seçin" />
                              </SelectTrigger>
                              <SelectContent>
                                {paymentMethodEnum.map((method) => (
                                  <SelectItem key={method} value={method}>{method}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1.5 md:col-span-2">
                            <Label className="text-sm">Açıklama</Label>
                            <Textarea
                              value={newContractDescription}
                              onChange={(e) => setNewContractDescription(e.target.value)}
                              placeholder="Sözleşme açıklaması..."
                              rows={2}
                              data-testid="input-new-contract-description"
                            />
                          </div>
                          <div className="space-y-1.5 md:col-span-2">
                            <Label className="text-sm">Sözleşme Maddeleri</Label>
                            <Textarea
                              value={newContractTerms}
                              onChange={(e) => setNewContractTerms(e.target.value)}
                              placeholder="Sözleşme maddeleri ve koşulları..."
                              rows={3}
                              data-testid="input-new-contract-terms"
                            />
                          </div>
                          <div className="space-y-1.5 md:col-span-2">
                            <Label className="text-sm">Notlar</Label>
                            <Textarea
                              value={newContractNotes}
                              onChange={(e) => setNewContractNotes(e.target.value)}
                              placeholder="Ek notlar..."
                              rows={2}
                              data-testid="input-new-contract-notes"
                            />
                          </div>
                          <div className="md:col-span-2 space-y-1.5">
                            <Label className="text-sm">Sözleşme Dökümanı (PDF, Tarama vb.)</Label>
                            <Input
                              type="file"
                              multiple
                              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
                              onChange={(e) => {
                                if (e.target.files) {
                                  setContractFiles(prev => [...prev, ...Array.from(e.target.files!)]);
                                }
                              }}
                              data-testid="input-new-contract-file"
                            />
                            {contractFiles.length > 0 && (
                              <div className="space-y-1 mt-2">
                                {contractFiles.map((file, i) => (
                                  <div key={i} className="flex items-center justify-between text-xs bg-muted/50 rounded px-2 py-1">
                                    <span className="truncate">{file.name}</span>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => setContractFiles(prev => prev.filter((_, idx) => idx !== i))}
                                      data-testid={`button-remove-contract-file-${i}`}
                                    >
                                      <Trash2 className="h-3 w-3 text-destructive" />
                                    </Button>
                                  </div>
                                ))}
                              </div>
                            )}
                            <p className="text-xs text-muted-foreground">
                              Başlangıç/bitiş tarihleri proje tarihlerinden otomatik alınır. Yüklenen dosyalar Dökümanlar modülünde de görünür.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {(contractMode === "existing" || editingProject) && (
                      <>
                        <FormField
                          control={form.control}
                          name="contractId"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Sözleşme Seçin</FormLabel>
                              <Select 
                                onValueChange={(value) => {
                                  field.onChange(value);
                                  if (value && value !== "none") {
                                    const selectedContract = contracts.find(c => c.id === value);
                                    if (selectedContract) {
                                      form.setValue("contractType", selectedContract.contractType || "");
                                      form.setValue("contractAmount", selectedContract.totalAmount || "");
                                      form.setValue("advanceDeductionRate", (selectedContract as any).advanceDeductionRate || "");
                                      form.setValue("profitMargin", (selectedContract as any).profitMargin || "");
                                      const advanceRate = Number(selectedContract.advancePaymentRate) || 0;
                                      const totalAmount = Number(selectedContract.totalAmount) || 0;
                                      const advancePayment = totalAmount > 0 && advanceRate > 0 ? (totalAmount * advanceRate / 100) : 0;
                                      form.setValue("advancePayment", advancePayment > 0 ? advancePayment.toFixed(2) : "");
                                    }
                                  } else {
                                    form.setValue("contractType", "");
                                    form.setValue("contractAmount", "");
                                    form.setValue("advancePayment", "");
                                    form.setValue("advanceDeductionRate", "");
                                    form.setValue("profitMargin", "");
                                  }
                                }} 
                                value={field.value || "none"}
                              >
                                <FormControl>
                                  <SelectTrigger data-testid="select-contract">
                                    <SelectValue placeholder="Sözleşme seçin" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="none">Sözleşme yok</SelectItem>
                                  {contracts.map((contract) => (
                                    <SelectItem key={contract.id} value={contract.id}>
                                      {contract.title} {contract.contractNumber ? `(${contract.contractNumber})` : ""}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {form.watch("contractId") && form.watch("contractId") !== "none" && (() => {
                          const selectedContract = contracts.find(c => c.id === form.watch("contractId"));
                          if (!selectedContract) return null;
                          
                          return (
                            <div className="p-3 rounded-md border bg-muted/30 space-y-2">
                              <h4 className="font-medium text-sm">Sözleşme Bilgileri (Otomatik)</h4>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
                                <div>
                                  <span className="text-muted-foreground">Tür:</span>
                                  <span className="ml-1">{selectedContract.contractType || "-"}</span>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Tutar:</span>
                                  <span className="ml-1 font-mono">{Number(selectedContract.totalAmount || 0).toLocaleString("tr-TR")} TL</span>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Avans Oranı:</span>
                                  <span className="ml-1">%{selectedContract.advancePaymentRate || "0"}</span>
                                </div>
                                <div>
                                  <span className="text-muted-foreground">Avans Kesinti:</span>
                                  <span className="ml-1">%{(selectedContract as any).advanceDeductionRate || "0"}</span>
                                </div>
                                {selectedContract.contractType === "Maliyet + Kar" && (
                                  <div>
                                    <span className="text-muted-foreground">Kar Marjı:</span>
                                    <span className="ml-1">%{(selectedContract as any).profitMargin || "0"}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </>
                    )}
                  </div>
                )}
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Açıklama</FormLabel>
                    <FormControl>
                      <Textarea 
                        {...field}
                        value={field.value ?? ""}
                        placeholder="Proje hakkında detaylı bilgi..."
                        rows={3}
                        data-testid="input-project-description"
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
                  <FormItem>
                    <FormLabel>Notlar</FormLabel>
                    <FormControl>
                      <Textarea 
                        {...field}
                        value={field.value ?? ""}
                        placeholder="Ekstra notlar..."
                        rows={3}
                        data-testid="input-project-notes"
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
                  onClick={() => {
                    setIsDialogOpen(false);
                    setEditingProject(null);
                    form.reset();
                    resetInlineFields();
                    if (window.location.search.includes('edit=')) {
                      const url = new URL(window.location.href);
                      url.searchParams.delete('edit');
                      window.history.replaceState({}, '', url.pathname + url.search);
                    }
                  }}
                  data-testid="button-cancel-project"
                >
                  İptal
                </Button>
                <Button 
                  type="submit" 
                  disabled={isSaving || updateProjectMutation.isPending}
                  data-testid="button-save-project"
                >
                  {(isSaving || updateProjectMutation.isPending) && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {editingProject ? "Güncelle" : "Oluştur"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteProjectId} onOpenChange={(open) => !open && setDeleteProjectId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Projeyi Sil</AlertDialogTitle>
            <AlertDialogDescription>
              Bu projeyi silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">İptal</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDelete}
              disabled={deleteProjectMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteProjectMutation.isPending && (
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