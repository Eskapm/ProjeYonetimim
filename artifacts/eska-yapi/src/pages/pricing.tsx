import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Check, X, Star, Zap, Building2, Clock, AlertCircle, CreditCard, Building, Copy, Loader2, CheckCircle } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { SubscriptionRequest } from "@shared/schema";

interface PlanFeature {
  name: string;
  starter: boolean | string;
  pro: boolean | string;
  enterprise: boolean | string;
}

const features: PlanFeature[] = [
  { name: "Proje Sayısı", starter: "3 proje", pro: "Sınırsız", enterprise: "Sınırsız" },
  { name: "Kullanıcı Sayısı", starter: "1 kullanıcı", pro: "5 kullanıcı", enterprise: "Sınırsız" },
  { name: "Gelir/Gider Takibi", starter: true, pro: true, enterprise: true },
  { name: "Şantiye Defteri", starter: true, pro: true, enterprise: true },
  { name: "Puantaj Yönetimi", starter: true, pro: true, enterprise: true },
  { name: "Fatura Yönetimi", starter: true, pro: true, enterprise: true },
  { name: "Hakediş Modülü", starter: false, pro: true, enterprise: true },
  { name: "Sözleşme Yönetimi", starter: false, pro: true, enterprise: true },
  { name: "Ödeme Planları", starter: false, pro: true, enterprise: true },
  { name: "Döküman Yönetimi", starter: false, pro: true, enterprise: true },
  { name: "Nakit Akış Tahmini", starter: false, pro: true, enterprise: true },
  { name: "Excel Export", starter: "Temel", pro: "Gelişmiş", enterprise: "Gelişmiş" },
  { name: "Raporlar", starter: "Temel", pro: "Gelişmiş", enterprise: "Gelişmiş + Özel" },
  { name: "Bütçe & Keşif", starter: false, pro: true, enterprise: true },
  { name: "Taşeron/Tedarikçi Yönetimi", starter: "10 kayıt", pro: "Sınırsız", enterprise: "Sınırsız" },
  { name: "Müşteri Yönetimi", starter: "10 kayıt", pro: "Sınırsız", enterprise: "Sınırsız" },
  { name: "API Erişimi", starter: false, pro: false, enterprise: true },
  { name: "Özel Entegrasyonlar", starter: false, pro: false, enterprise: true },
  { name: "Öncelikli Destek", starter: false, pro: true, enterprise: true },
  { name: "Özel Eğitim", starter: false, pro: false, enterprise: true },
  { name: "SLA Garantisi", starter: false, pro: false, enterprise: "99.9%" },
];

const planPrices = {
  starter: { monthly: 499, yearly: 4990 },
  pro: { monthly: 1499, yearly: 14990 },
  enterprise: { monthly: 0, yearly: 0 }, // Custom pricing
};

const planNames: Record<string, string> = {
  starter: "Starter",
  pro: "Pro",
  enterprise: "Enterprise"
};

const bankInfo = {
  bankName: "Ziraat Bankası",
  accountHolder: "Eska Yapı Mühendislik İnşaat Ltd. Şti.",
  iban: "TR12 0001 0012 3456 7890 1234 56",
  branch: "Kadıköy Şubesi",
};

export default function Pricing() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState<"monthly" | "yearly">("monthly");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEnterpriseDialogOpen, setIsEnterpriseDialogOpen] = useState(false);
  const [notes, setNotes] = useState("");

  const { data: subscriptionRequests = [] } = useQuery<SubscriptionRequest[]>({
    queryKey: ["/api/subscription-requests"],
    enabled: !!user,
  });

  const pendingRequest = subscriptionRequests.find(r => r.status === "Bekliyor");

  const createRequestMutation = useMutation({
    mutationFn: async (data: { plan: string; period: string; amount: string; notes: string }) => {
      const res = await apiRequest("POST", "/api/subscription-requests", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subscription-requests"] });
      toast({
        title: "Talep Oluşturuldu",
        description: "Abonelik talebiniz alındı. Ödeme onaylandıktan sonra hesabınız aktifleştirilecektir.",
      });
      setIsDialogOpen(false);
      setNotes("");
      setSelectedPlan(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "Talep oluşturulurken bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  const cancelRequestMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("PATCH", `/api/subscription-requests/${id}/cancel`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subscription-requests"] });
      toast({
        title: "Talep İptal Edildi",
        description: "Abonelik talebiniz iptal edildi.",
      });
    },
  });

  const [enterpriseSubmitted, setEnterpriseSubmitted] = useState(false);

  const createEnterpriseRequestMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/enterprise-requests", {});
      return res.json();
    },
    onSuccess: () => {
      setEnterpriseSubmitted(true);
      queryClient.invalidateQueries({ queryKey: ["/api/enterprise-requests"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "Talep oluşturulurken bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  const handleSelectPlan = (plan: string) => {
    if (!user) {
      toast({
        title: "Giriş Gerekli",
        description: "Plan seçmek için giriş yapmanız gerekmektedir.",
        variant: "destructive",
      });
      return;
    }

    if (pendingRequest) {
      toast({
        title: "Bekleyen Talep Var",
        description: "Zaten bekleyen bir abonelik talebiniz bulunmaktadır.",
        variant: "destructive",
      });
      return;
    }

    if (plan === "enterprise") {
      setEnterpriseSubmitted(false);
      setIsEnterpriseDialogOpen(true);
      createEnterpriseRequestMutation.mutate();
      return;
    }

    setSelectedPlan(plan);
    setIsDialogOpen(true);
  };

  const handleSubmitRequest = () => {
    if (!selectedPlan) return;

    const amount = planPrices[selectedPlan as keyof typeof planPrices][selectedPeriod];
    
    createRequestMutation.mutate({
      plan: selectedPlan,
      period: selectedPeriod,
      amount: amount.toString(),
      notes,
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Kopyalandı",
      description: "IBAN numarası panoya kopyalandı.",
    });
  };

  const renderFeatureValue = (value: boolean | string) => {
    if (typeof value === "boolean") {
      return value ? (
        <Check className="h-5 w-5 text-green-600" />
      ) : (
        <X className="h-5 w-5 text-muted-foreground" />
      );
    }
    return <span className="text-sm font-medium">{value}</span>;
  };

  const getCurrentPlanInfo = () => {
    if (!user) return null;
    
    switch (user.role) {
      case "admin":
        return {
          name: "Yönetici",
          description: "Tam yönetici erişimine sahipsiniz.",
          variant: "default" as const,
          icon: Building2,
          color: "text-purple-600"
        };
      case "subscriber": {
        const planName = user.subscriptionPlan ? (planNames[user.subscriptionPlan] || user.subscriptionPlan) : "Abone";
        return {
          name: planName,
          description: user.subscriptionEndDate 
            ? `Aboneliğiniz ${new Date(user.subscriptionEndDate).toLocaleDateString('tr-TR')} tarihine kadar geçerli.`
            : "Tüm özelliklere erişiminiz var.",
          variant: "default" as const,
          icon: user.subscriptionPlan === "enterprise" ? Building2 : user.subscriptionPlan === "pro" ? Zap : Star,
          color: user.subscriptionPlan === "enterprise" ? "text-purple-600" : user.subscriptionPlan === "pro" ? "text-primary" : "text-blue-600"
        };
      }
      case "demo":
      default:
        return {
          name: "Demo Kullanıcı",
          description: "1 proje limiti ve sınırlı özellikler. Tüm özelliklere erişmek için abone olun.",
          variant: "secondary" as const,
          icon: Clock,
          color: "text-orange-600"
        };
    }
  };

  const renderCurrentPlanCard = () => {
    const planInfo = getCurrentPlanInfo();
    if (!planInfo) return null;
    
    const IconComponent = planInfo.icon;
    
    return (
      <Card className="border-2 border-dashed" data-testid="card-current-plan">
        <CardContent className="py-6">
          <div className="flex items-center gap-4 flex-wrap">
            <div className={`p-3 rounded-full bg-muted ${planInfo.color}`}>
              <IconComponent className="h-6 w-6" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-semibold">Mevcut Planınız:</h3>
                <Badge variant={planInfo.variant} data-testid="badge-current-plan">
                  {planInfo.name}
                </Badge>
              </div>
              <p className="text-sm text-muted-foreground mt-1" data-testid="text-plan-description">
                {planInfo.description}
              </p>
            </div>
            {user?.role === "demo" && (
              <div className="flex items-center gap-2 text-orange-600">
                <AlertCircle className="h-5 w-5" />
                <span className="text-sm font-medium">Yükseltme Öneriliyor</span>
              </div>
            )}
          </div>
          {user?.subscriptionPlan && user.role === "subscriber" && (
            <div className="mt-4 pt-4 border-t grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Plan Türü:</span>
                <p className="font-medium" data-testid="text-subscription-type">
                  {planNames[user.subscriptionPlan] || user.subscriptionPlan}
                </p>
              </div>
              {user.subscriptionStartDate && (
                <div>
                  <span className="text-muted-foreground">Başlangıç:</span>
                  <p className="font-medium" data-testid="text-subscription-start">
                    {new Date(user.subscriptionStartDate).toLocaleDateString('tr-TR')}
                  </p>
                </div>
              )}
              {user.subscriptionEndDate && (
                <div>
                  <span className="text-muted-foreground">Bitiş:</span>
                  <p className="font-medium" data-testid="text-subscription-end">
                    {new Date(user.subscriptionEndDate).toLocaleDateString('tr-TR')}
                  </p>
                </div>
              )}
              <div>
                <span className="text-muted-foreground">Durum:</span>
                <p className="font-medium text-green-600" data-testid="text-subscription-status">Aktif</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  const renderPendingRequestCard = () => {
    if (!pendingRequest) return null;

    return (
      <Card className="border-amber-500/50 bg-amber-500/5" data-testid="card-pending-request">
        <CardContent className="py-6">
          <div className="flex items-start gap-4 flex-wrap">
            <div className="p-3 rounded-full bg-amber-500/20 text-amber-600">
              <Clock className="h-6 w-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-amber-700 dark:text-amber-400">Bekleyen Abonelik Talebi</h3>
              <p className="text-sm text-muted-foreground mt-1">
                <strong>{planNames[pendingRequest.plan]}</strong> planı için talebiniz alındı.
                Ödeme onaylandıktan sonra hesabınız aktifleştirilecektir.
              </p>
              <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Plan:</span>
                  <p className="font-medium">{planNames[pendingRequest.plan]}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Periyot:</span>
                  <p className="font-medium">{pendingRequest.period === "yearly" ? "Yıllık" : "Aylık"}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Tutar:</span>
                  <p className="font-medium">{Number(pendingRequest.amount).toLocaleString('tr-TR')} TL</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Talep Tarihi:</span>
                  <p className="font-medium">{new Date(pendingRequest.createdAt!).toLocaleDateString('tr-TR')}</p>
                </div>
              </div>
            </div>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => cancelRequestMutation.mutate(pendingRequest.id)}
              disabled={cancelRequestMutation.isPending}
              data-testid="button-cancel-request"
            >
              {cancelRequestMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "İptal Et"}
            </Button>
          </div>
          
          <div className="mt-4 pt-4 border-t">
            <h4 className="font-medium mb-2 flex items-center gap-2">
              <Building className="h-4 w-4" />
              Banka Havale Bilgileri
            </h4>
            <div className="bg-muted/50 p-4 rounded-lg space-y-2 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Banka:</span>
                <span className="font-medium">{bankInfo.bankName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Hesap Sahibi:</span>
                <span className="font-medium">{bankInfo.accountHolder}</span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-muted-foreground">IBAN:</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-medium">{bankInfo.iban}</span>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6"
                    onClick={() => copyToClipboard(bankInfo.iban.replace(/\s/g, ''))}
                    data-testid="button-copy-iban"
                  >
                    <Copy className="h-3 w-3" />
                  </Button>
                </div>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Şube:</span>
                <span className="font-medium">{bankInfo.branch}</span>
              </div>
              <div className="mt-2 pt-2 border-t text-amber-600 dark:text-amber-400">
                Havale açıklamasına kullanıcı adınızı yazınız: <strong>{user?.username}</strong>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-8">
      {renderCurrentPlanCard()}
      {renderPendingRequestCard()}
      
      <div className="text-center">
        <h1 className="text-3xl font-bold">Abonelik Planları</h1>
        <p className="text-muted-foreground mt-2">
          İşletmenize en uygun planı seçin
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="relative">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Star className="h-6 w-6 text-blue-600" />
              <CardTitle>Starter</CardTitle>
            </div>
            <CardDescription>
              Küçük inşaat firmaları için ideal başlangıç paketi
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-6">
              <span className="text-4xl font-bold">499 TL</span>
              <span className="text-muted-foreground">/ay</span>
              <p className="text-sm text-muted-foreground mt-1">veya 4.990 TL/yıl (%17 tasarruf)</p>
            </div>
            <ul className="space-y-3">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="text-sm">3 proje limiti</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="text-sm">Temel finansal takip</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="text-sm">Şantiye defteri</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="text-sm">E-posta desteği</span>
              </li>
            </ul>
          </CardContent>
          <CardFooter>
            <Button 
              className="w-full" 
              variant="outline" 
              onClick={() => handleSelectPlan("starter")}
              disabled={!!pendingRequest || user?.role === "subscriber"}
              data-testid="button-select-starter"
            >
              <CreditCard className="h-4 w-4 mr-2" />
              Planı Seç
            </Button>
          </CardFooter>
        </Card>

        <Card className="relative border-primary">
          <Badge className="absolute -top-3 left-1/2 -translate-x-1/2">
            En Popüler
          </Badge>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Zap className="h-6 w-6 text-primary" />
              <CardTitle>Pro</CardTitle>
            </div>
            <CardDescription>
              Büyüyen inşaat firmaları için kapsamlı çözüm
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-6">
              <span className="text-4xl font-bold">1.499 TL</span>
              <span className="text-muted-foreground">/ay</span>
              <p className="text-sm text-muted-foreground mt-1">veya 14.990 TL/yıl (%17 tasarruf)</p>
            </div>
            <ul className="space-y-3">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="text-sm">Sınırsız proje</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="text-sm">5 kullanıcı</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="text-sm">Hakediş ve sözleşme yönetimi</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="text-sm">Nakit akış tahmini</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="text-sm">Öncelikli destek</span>
              </li>
            </ul>
          </CardContent>
          <CardFooter>
            <Button 
              className="w-full" 
              onClick={() => handleSelectPlan("pro")}
              disabled={!!pendingRequest || user?.role === "subscriber"}
              data-testid="button-select-pro"
            >
              <CreditCard className="h-4 w-4 mr-2" />
              Planı Seç
            </Button>
          </CardFooter>
        </Card>

        <Card className="relative">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="h-6 w-6 text-orange-600" />
              <CardTitle>Enterprise</CardTitle>
            </div>
            <CardDescription>
              Büyük ölçekli kurumsal projeler için özel çözüm
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-6">
              <span className="text-4xl font-bold">Özel</span>
              <span className="text-muted-foreground"> fiyat</span>
              <p className="text-sm text-muted-foreground mt-1">İhtiyaçlarınıza göre özel fiyatlandırma</p>
            </div>
            <ul className="space-y-3">
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="text-sm">Sınırsız her şey</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="text-sm">API erişimi</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="text-sm">Özel entegrasyonlar</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="text-sm">Özel eğitim ve danışmanlık</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="h-4 w-4 text-green-600" />
                <span className="text-sm">%99.9 SLA garantisi</span>
              </li>
            </ul>
          </CardContent>
          <CardFooter>
            <Button 
              className="w-full" 
              variant="outline" 
              onClick={() => handleSelectPlan("enterprise")}
              data-testid="button-contact-enterprise"
            >
              İletişime Geç
            </Button>
          </CardFooter>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Özellik Karşılaştırması</CardTitle>
          <CardDescription>
            Tüm planların detaylı özellik karşılaştırması
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 font-medium">Özellik</th>
                  <th className="text-center py-3 px-4 font-medium">Starter</th>
                  <th className="text-center py-3 px-4 font-medium">Pro</th>
                  <th className="text-center py-3 px-4 font-medium">Enterprise</th>
                </tr>
              </thead>
              <tbody>
                {features.map((feature, index) => (
                  <tr key={index} className="border-b last:border-0">
                    <td className="py-3 px-4 text-sm">{feature.name}</td>
                    <td className="py-3 px-4 text-center">
                      {renderFeatureValue(feature.starter)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {renderFeatureValue(feature.pro)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {renderFeatureValue(feature.enterprise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-muted/30">
        <CardContent className="py-6">
          <div className="text-center space-y-4">
            <h3 className="text-xl font-semibold">Sorularınız mı var?</h3>
            <p className="text-muted-foreground max-w-lg mx-auto">
              İşletmeniz için en uygun planı seçmenize yardımcı olmak için bizimle iletişime geçin.
              Tüm planlarımız 14 günlük ücretsiz deneme süresi içermektedir.
            </p>
            <Button variant="outline" data-testid="button-contact-sales">
              Satış Ekibine Ulaşın
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Abonelik Talebi Oluştur
            </DialogTitle>
            <DialogDescription>
              {selectedPlan && `${planNames[selectedPlan]} planı için abonelik talebi oluşturun.`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-4">
            <div className="space-y-3">
              <Label>Ödeme Periyodu</Label>
              <RadioGroup value={selectedPeriod} onValueChange={(v) => setSelectedPeriod(v as "monthly" | "yearly")}>
                <div className="flex items-center space-x-2 p-3 border rounded-lg hover-elevate cursor-pointer">
                  <RadioGroupItem value="monthly" id="monthly" data-testid="radio-monthly" />
                  <Label htmlFor="monthly" className="flex-1 cursor-pointer">
                    <div className="flex justify-between items-center">
                      <span>Aylık</span>
                      <span className="font-bold">
                        {selectedPlan && planPrices[selectedPlan as keyof typeof planPrices]?.monthly.toLocaleString('tr-TR')} TL/ay
                      </span>
                    </div>
                  </Label>
                </div>
                <div className="flex items-center space-x-2 p-3 border rounded-lg hover-elevate cursor-pointer">
                  <RadioGroupItem value="yearly" id="yearly" data-testid="radio-yearly" />
                  <Label htmlFor="yearly" className="flex-1 cursor-pointer">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <span>Yıllık</span>
                        <Badge variant="secondary">%17 Tasarruf</Badge>
                      </div>
                      <span className="font-bold">
                        {selectedPlan && planPrices[selectedPlan as keyof typeof planPrices]?.yearly.toLocaleString('tr-TR')} TL/yıl
                      </span>
                    </div>
                  </Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-3">
              <Label className="flex items-center gap-2">
                <Building className="h-4 w-4" />
                Banka Havale Bilgileri
              </Label>
              <div className="bg-muted/50 p-4 rounded-lg space-y-2 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Banka:</span>
                  <span className="font-medium">{bankInfo.bankName}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Hesap Sahibi:</span>
                  <span className="font-medium">{bankInfo.accountHolder}</span>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span className="text-muted-foreground">IBAN:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-medium text-xs">{bankInfo.iban}</span>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-6 w-6"
                      onClick={() => copyToClipboard(bankInfo.iban.replace(/\s/g, ''))}
                      data-testid="button-copy-iban-dialog"
                    >
                      <Copy className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Şube:</span>
                  <span className="font-medium">{bankInfo.branch}</span>
                </div>
              </div>
              <p className="text-sm text-amber-600 dark:text-amber-400">
                Havale açıklamasına kullanıcı adınızı yazınız: <strong>{user?.username}</strong>
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Not (Opsiyonel)</Label>
              <Textarea
                id="notes"
                placeholder="Havale dekont numarası veya ek bilgi..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                data-testid="textarea-notes"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsDialogOpen(false)} data-testid="button-cancel-dialog">
              Vazgeç
            </Button>
            <Button 
              onClick={handleSubmitRequest} 
              disabled={createRequestMutation.isPending}
              data-testid="button-submit-request"
            >
              {createRequestMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <CreditCard className="h-4 w-4 mr-2" />
              )}
              Talep Oluştur
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEnterpriseDialogOpen} onOpenChange={setIsEnterpriseDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <Building2 className="h-6 w-6 text-purple-600" />
              Enterprise Plan
            </DialogTitle>
            <DialogDescription>
              Kurumsal çözümler için özel teklif
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-6">
            {createEnterpriseRequestMutation.isPending ? (
              <div className="flex flex-col items-center gap-4 py-8">
                <Loader2 className="h-10 w-10 animate-spin text-purple-600" />
                <p className="text-muted-foreground">Talebiniz gönderiliyor...</p>
              </div>
            ) : enterpriseSubmitted ? (
              <div className="bg-gradient-to-br from-purple-50 to-blue-50 dark:from-purple-950/30 dark:to-blue-950/30 rounded-lg p-6 text-center space-y-4">
                <div className="w-16 h-16 bg-purple-100 dark:bg-purple-900/50 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle className="h-8 w-8 text-purple-600" />
                </div>
                
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-foreground">
                    Talebiniz Alındı
                  </h3>
                  <p className="text-muted-foreground leading-relaxed">
                    Enterprise plan talebiniz için teşekkür ederiz. Uzman ekibimiz en kısa sürede sizinle iletişime geçerek firmanıza özel çözümler sunacaktır.
                  </p>
                </div>
                
                <div className="pt-4 border-t border-border/50">
                  <p className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">Beklenen Yanıt Süresi:</span> 1-2 iş günü
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-destructive/10 rounded-lg p-6 text-center space-y-4">
                <AlertCircle className="h-10 w-10 text-destructive mx-auto" />
                <p className="text-muted-foreground">Talep gönderilirken bir hata oluştu. Lütfen tekrar deneyin.</p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button 
              onClick={() => setIsEnterpriseDialogOpen(false)}
              className="w-full sm:w-auto"
              data-testid="button-close-enterprise-dialog"
              disabled={createEnterpriseRequestMutation.isPending}
            >
              {createEnterpriseRequestMutation.isPending ? "Bekleyin..." : "Tamam"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
