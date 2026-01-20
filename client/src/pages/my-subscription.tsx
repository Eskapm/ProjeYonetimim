import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  CreditCard, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Building, 
  Copy,
  Star,
  Zap,
  Building2,
  Loader2,
  Calendar
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Link } from "wouter";
import type { SubscriptionRequest } from "@shared/schema";

const planNames: Record<string, string> = {
  starter: "Starter",
  pro: "Pro",
  enterprise: "Enterprise"
};

const planIcons: Record<string, typeof Star> = {
  starter: Star,
  pro: Zap,
  enterprise: Building2,
};

const statusConfig: Record<string, { label: string; color: string; icon: typeof Clock }> = {
  "Bekliyor": { label: "Bekliyor", color: "bg-amber-500", icon: Clock },
  "Onaylandı": { label: "Onaylandı", color: "bg-green-500", icon: CheckCircle2 },
  "Reddedildi": { label: "Reddedildi", color: "bg-red-500", icon: XCircle },
  "İptal": { label: "İptal Edildi", color: "bg-gray-500", icon: XCircle },
};

const bankInfo = {
  bankName: "Ziraat Bankası",
  accountHolder: "Eska Yapı Mühendislik İnşaat Ltd. Şti.",
  iban: "TR12 0001 0012 3456 7890 1234 56",
  branch: "Kadıköy Şubesi",
};

export default function MySubscription() {
  const { user } = useAuth();
  const { toast } = useToast();

  const { data: subscriptionRequests = [], isLoading } = useQuery<SubscriptionRequest[]>({
    queryKey: ["/api/subscription-requests"],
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

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Kopyalandı",
      description: "IBAN numarası panoya kopyalandı.",
    });
  };

  const pendingRequest = subscriptionRequests.find(r => r.status === "Bekliyor");
  const historyRequests = subscriptionRequests.filter(r => r.status !== "Bekliyor");

  const renderCurrentSubscription = () => {
    if (!user) return null;

    if (user.role === "subscriber") {
      const PlanIcon = planIcons[user.subscriptionPlan || "starter"] || Star;
      
      return (
        <Card className="border-green-500/50" data-testid="card-active-subscription">
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-full bg-green-500/10 text-green-600">
                  <PlanIcon className="h-6 w-6" />
                </div>
                <div>
                  <CardTitle className="text-lg">Aktif Abonelik</CardTitle>
                  <CardDescription>Aboneliğiniz aktif ve kullanılabilir durumda</CardDescription>
                </div>
              </div>
              <Badge className="bg-green-500">Aktif</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <div>
                <p className="text-sm text-muted-foreground">Plan</p>
                <p className="text-lg font-semibold" data-testid="text-current-plan">
                  {planNames[user.subscriptionPlan || ""] || "Abone"}
                </p>
              </div>
              {user.subscriptionStartDate && (
                <div>
                  <p className="text-sm text-muted-foreground">Başlangıç Tarihi</p>
                  <p className="text-lg font-semibold" data-testid="text-start-date">
                    {new Date(user.subscriptionStartDate).toLocaleDateString('tr-TR')}
                  </p>
                </div>
              )}
              {user.subscriptionEndDate && (
                <div>
                  <p className="text-sm text-muted-foreground">Bitiş Tarihi</p>
                  <p className="text-lg font-semibold" data-testid="text-end-date">
                    {new Date(user.subscriptionEndDate).toLocaleDateString('tr-TR')}
                  </p>
                </div>
              )}
              {user.subscriptionEndDate && (
                <div>
                  <p className="text-sm text-muted-foreground">Kalan Süre</p>
                  <p className="text-lg font-semibold" data-testid="text-remaining">
                    {Math.max(0, Math.ceil((new Date(user.subscriptionEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))} gün
                  </p>
                </div>
              )}
            </div>
            <div className="mt-6 pt-6 border-t flex gap-3 flex-wrap">
              <Link href="/pricing">
                <Button variant="outline" data-testid="button-upgrade-plan">
                  <CreditCard className="h-4 w-4 mr-2" />
                  Plan Değiştir
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      );
    }

    if (user.role === "demo") {
      return (
        <Card className="border-amber-500/50 bg-amber-500/5" data-testid="card-demo-subscription">
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-full bg-amber-500/10 text-amber-600">
                  <AlertCircle className="h-6 w-6" />
                </div>
                <div>
                  <CardTitle className="text-lg">Demo Hesap</CardTitle>
                  <CardDescription>Sınırlı özellikler ve 1 proje limiti ile kullanıyorsunuz</CardDescription>
                </div>
              </div>
              <Badge variant="secondary">Demo</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              Tüm özelliklere erişmek ve sınırsız proje oluşturmak için bir abonelik planı seçin.
            </p>
            <Link href="/pricing">
              <Button data-testid="button-view-plans">
                <CreditCard className="h-4 w-4 mr-2" />
                Planları İncele
              </Button>
            </Link>
          </CardContent>
        </Card>
      );
    }

    return null;
  };

  const renderPendingRequest = () => {
    if (!pendingRequest) return null;

    const PlanIcon = planIcons[pendingRequest.plan] || Star;

    return (
      <Card className="border-amber-500/50" data-testid="card-pending-request">
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-full bg-amber-500/10 text-amber-600">
                <Clock className="h-6 w-6" />
              </div>
              <div>
                <CardTitle className="text-lg">Bekleyen Abonelik Talebi</CardTitle>
                <CardDescription>Ödeme onayı bekleniyor</CardDescription>
              </div>
            </div>
            <Badge className="bg-amber-500">Bekliyor</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-6">
            <div className="flex items-center gap-2">
              <PlanIcon className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">Plan</p>
                <p className="font-semibold">{planNames[pendingRequest.plan]}</p>
              </div>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Periyot</p>
              <p className="font-semibold">{pendingRequest.period === "yearly" ? "Yıllık" : "Aylık"}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Tutar</p>
              <p className="font-semibold">{Number(pendingRequest.amount).toLocaleString('tr-TR')} TL</p>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">Talep Tarihi</p>
                <p className="font-semibold">{new Date(pendingRequest.createdAt!).toLocaleDateString('tr-TR')}</p>
              </div>
            </div>
          </div>

          <div className="p-4 bg-muted/50 rounded-lg mb-4">
            <h4 className="font-medium mb-3 flex items-center gap-2">
              <Building className="h-4 w-4" />
              Banka Havale Bilgileri
            </h4>
            <div className="space-y-2 text-sm">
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

          <Button 
            variant="outline" 
            onClick={() => cancelRequestMutation.mutate(pendingRequest.id)}
            disabled={cancelRequestMutation.isPending}
            data-testid="button-cancel-request"
          >
            {cancelRequestMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <XCircle className="h-4 w-4 mr-2" />}
            Talebi İptal Et
          </Button>
        </CardContent>
      </Card>
    );
  };

  const renderRequestHistory = () => {
    if (historyRequests.length === 0) return null;

    return (
      <Card data-testid="card-request-history">
        <CardHeader>
          <CardTitle>Talep Geçmişi</CardTitle>
          <CardDescription>Geçmiş abonelik talepleriniz</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {historyRequests.map((request) => {
              const config = statusConfig[request.status] || statusConfig["Bekliyor"];
              const StatusIcon = config.icon;
              const PlanIcon = planIcons[request.plan] || Star;

              return (
                <div 
                  key={request.id} 
                  className="flex items-center justify-between p-4 border rounded-lg"
                  data-testid={`request-history-item-${request.id}`}
                >
                  <div className="flex items-center gap-4">
                    <div className="p-2 rounded-full bg-muted">
                      <PlanIcon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="font-medium">{planNames[request.plan]} - {request.period === "yearly" ? "Yıllık" : "Aylık"}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(request.createdAt!).toLocaleDateString('tr-TR')} - {Number(request.amount).toLocaleString('tr-TR')} TL
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusIcon className={`h-4 w-4 ${request.status === "Onaylandı" ? "text-green-500" : request.status === "Reddedildi" ? "text-red-500" : "text-gray-500"}`} />
                    <Badge variant={request.status === "Onaylandı" ? "default" : "secondary"}>
                      {config.label}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Abonelik Yönetimi</h1>
        <p className="text-muted-foreground">Abonelik durumunuzu ve geçmişinizi görüntüleyin</p>
      </div>

      {renderCurrentSubscription()}
      {renderPendingRequest()}
      {renderRequestHistory()}
    </div>
  );
}
