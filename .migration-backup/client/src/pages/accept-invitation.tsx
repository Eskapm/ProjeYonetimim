import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useLocation, useRoute } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { 
  Users, 
  Building2, 
  Clock, 
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader2,
  LogIn
} from "lucide-react";

interface InvitationInfo {
  id: string;
  email: string;
  role: string;
  status: string;
  expiresAt: string;
  organizationName?: string;
  inviterName?: string;
}

const roleDisplayNames: Record<string, string> = {
  owner: "Firma Yöneticisi",
  project_manager: "Proje Müdürü",
  site_supervisor: "Şantiye Şefi",
  accountant: "Muhasebeci",
  field_staff: "Saha Personeli",
};

export default function AcceptInvitationPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/davet/:token");
  const token = params?.token;

  const { data: invitation, isLoading, error } = useQuery<InvitationInfo>({
    queryKey: ["/api/invitations/token", token],
    enabled: !!token,
  });

  const acceptMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/invitations/accept", { token });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/organization"] });
      toast({ title: "Daveti kabul ettiniz", description: `${data.organization?.name} firmasına katıldınız` });
      setLocation("/takim");
    },
    onError: (error: Error) => {
      toast({ title: "Hata", description: error.message, variant: "destructive" });
    },
  });

  if (isLoading || authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Loader2 className="h-12 w-12 animate-spin text-muted-foreground mb-4" />
            <p className="text-muted-foreground">Davet bilgileri yükleniyor...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !invitation) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="max-w-md w-full mx-4">
          <CardHeader className="text-center">
            <XCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
            <CardTitle>Geçersiz Davet</CardTitle>
            <CardDescription>
              Bu davet linki geçersiz veya süresi dolmuş olabilir.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Button onClick={() => setLocation("/")} data-testid="button-go-home">
              Ana Sayfaya Dön
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isExpired = new Date(invitation.expiresAt) < new Date();
  const isUsed = invitation.status !== "Bekliyor";

  if (isExpired || isUsed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="max-w-md w-full mx-4">
          <CardHeader className="text-center">
            <AlertCircle className="h-16 w-16 text-yellow-500 mx-auto mb-4" />
            <CardTitle>{isUsed ? "Davet Kullanılmış" : "Davet Süresi Dolmuş"}</CardTitle>
            <CardDescription>
              {isUsed 
                ? "Bu davet zaten kabul edilmiş veya iptal edilmiş."
                : "Bu davetin süresi dolmuş. Lütfen yeni bir davet isteyin."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Button onClick={() => setLocation("/")} data-testid="button-go-home">
              Ana Sayfaya Dön
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="max-w-md w-full mx-4">
          <CardHeader className="text-center">
            <Building2 className="h-16 w-16 text-primary mx-auto mb-4" />
            <CardTitle>Takım Daveti</CardTitle>
            <CardDescription>
              Devam etmek için giriş yapmanız gerekiyor.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="bg-muted/50 rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{invitation.organizationName}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span>Rol: {roleDisplayNames[invitation.role] || invitation.role}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span>Son Geçerlilik: {format(new Date(invitation.expiresAt), "d MMMM yyyy", { locale: tr })}</span>
              </div>
            </div>
            
            <div className="flex flex-col gap-3">
              <Button onClick={() => setLocation("/auth")} className="w-full" data-testid="button-login">
                <LogIn className="h-4 w-4 mr-2" />
                Giriş Yap
              </Button>
              <p className="text-xs text-center text-muted-foreground">
                Hesabınız yoksa kayıt olabilirsiniz.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Card className="max-w-md w-full mx-4">
        <CardHeader className="text-center">
          <Building2 className="h-16 w-16 text-primary mx-auto mb-4" />
          <CardTitle>Takım Daveti</CardTitle>
          <CardDescription>
            {invitation.inviterName} sizi {invitation.organizationName} firmasına davet ediyor.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-muted/50 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Firma</span>
              <span className="font-medium">{invitation.organizationName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Davet Eden</span>
              <span className="font-medium">{invitation.inviterName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Atanacak Rol</span>
              <Badge variant="secondary">
                {roleDisplayNames[invitation.role] || invitation.role}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Son Geçerlilik</span>
              <span className="text-sm">{format(new Date(invitation.expiresAt), "d MMMM yyyy", { locale: tr })}</span>
            </div>
          </div>
          
          <div className="flex flex-col gap-3">
            <Button 
              onClick={() => acceptMutation.mutate()} 
              className="w-full"
              disabled={acceptMutation.isPending}
              data-testid="button-accept-invitation"
            >
              {acceptMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle className="h-4 w-4 mr-2" />
              )}
              Daveti Kabul Et
            </Button>
            <Button 
              variant="outline" 
              onClick={() => setLocation("/")} 
              className="w-full"
              data-testid="button-decline"
            >
              Reddet
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
