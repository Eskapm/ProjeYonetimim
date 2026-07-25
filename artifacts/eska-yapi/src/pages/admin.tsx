import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { 
  Shield, 
  Users, 
  Bell, 
  CheckCircle, 
  Clock, 
  UserPlus, 
  Crown,
  Eye,
  EyeOff,
  Trash2,
  Calendar,
  Mail,
  Phone,
  Building,
  MapPin,
  CreditCard,
  XCircle,
  Loader2,
  Star,
  Zap,
  Building2,
  AlertTriangle,
  ShieldOff
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import type { AdminNotification, PublicUser, SubscriptionRequest } from "@shared/schema";

interface SubscriptionRequestWithUser extends SubscriptionRequest {
  user?: {
    id: string;
    username: string;
    fullName?: string | null;
    email?: string | null;
    companyName?: string | null;
  } | null;
}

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

export default function AdminPanel() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [selectedUser, setSelectedUser] = useState<PublicUser | null>(null);
  const [showUserDialog, setShowUserDialog] = useState(false);
  const [subscriptionDate, setSubscriptionDate] = useState("");
  const [adminNotesMap, setAdminNotesMap] = useState<Record<string, string>>({});
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);

  useEffect(() => {
    if (user?.role !== "admin") {
      setLocation("/");
    }
  }, [user?.role, setLocation]);

  if (user?.role !== "admin") {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const getAdminNotes = (requestId: string) => adminNotesMap[requestId] || "";
  const setAdminNotes = (requestId: string, notes: string) => {
    setAdminNotesMap(prev => ({ ...prev, [requestId]: notes }));
  };
  const clearAdminNotes = (requestId: string) => {
    setAdminNotesMap(prev => {
      const newMap = { ...prev };
      delete newMap[requestId];
      return newMap;
    });
  };

  // Destek modu durumu
  const { data: supportMode = { active: false, activatedAt: null } } = useQuery<{
    active: boolean;
    activatedAt: string | null;
  }>({
    queryKey: ["/api/admin/support-mode"],
    refetchInterval: 30000,
  });

  const supportModeMutation = useMutation({
    mutationFn: async (active: boolean) => {
      const res = await apiRequest("POST", "/api/admin/support-mode", { active });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["/api/admin/support-mode"], data);
      // Destek modu kapanınca tüm veri cache'ini temizle — kısıtlı görünüme dön
      if (!data.active) queryClient.invalidateQueries();
      toast({
        title: data.active ? "Destek modu açıldı" : "Destek modu kapatıldı",
        description: data.active
          ? "Tüm şirket verilerine erişim açık. Her istek loglanıyor."
          : "Erişim kendi şirketinizle sınırlandırıldı.",
        variant: data.active ? "destructive" : "default",
      });
    },
  });

  const { data: notifications = [], isLoading: loadingNotifications } = useQuery<AdminNotification[]>({
    queryKey: ["/api/admin/notifications"],
  });

  const { data: users = [], isLoading: loadingUsers } = useQuery<PublicUser[]>({
    queryKey: ["/api/admin/users"],
  });

  const { data: subscriptionRequests = [], isLoading: loadingRequests } = useQuery<SubscriptionRequestWithUser[]>({
    queryKey: ["/api/admin/subscription-requests"],
  });

  interface EnterpriseRequestWithUser {
    id: string;
    userId: string;
    status: string;
    adminNotes?: string | null;
    processedBy?: string | null;
    processedAt?: string | null;
    createdAt?: string | null;
    user: {
      id: string;
      username: string;
      fullName?: string;
      email?: string;
      companyName?: string;
      city?: string;
      country?: string;
    } | null;
  }

  const { data: enterpriseRequests = [], isLoading: loadingEnterpriseRequests } = useQuery<EnterpriseRequestWithUser[]>({
    queryKey: ["/api/admin/enterprise-requests"],
  });

  const pendingRequests = subscriptionRequests.filter(r => r.status === "Bekliyor");
  const pendingEnterpriseRequests = enterpriseRequests.filter(r => r.status === "Bekliyor");

  const approveRequestMutation = useMutation({
    mutationFn: async ({ id, adminNotes }: { id: string; adminNotes: string }) => {
      return await apiRequest("PATCH", `/api/admin/subscription-requests/${id}/approve`, { adminNotes });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/subscription-requests"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      setProcessingRequestId(null);
      clearAdminNotes(variables.id);
      toast({ title: "Abonelik talebi onaylandı", description: "Kullanıcı artık abone statüsünde." });
    },
    onError: (error: Error) => {
      toast({ title: "Hata", description: error.message, variant: "destructive" });
    },
  });

  const rejectRequestMutation = useMutation({
    mutationFn: async ({ id, adminNotes }: { id: string; adminNotes: string }) => {
      return await apiRequest("PATCH", `/api/admin/subscription-requests/${id}/reject`, { adminNotes });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/subscription-requests"] });
      setProcessingRequestId(null);
      clearAdminNotes(variables.id);
      toast({ title: "Abonelik talebi reddedildi" });
    },
    onError: (error: Error) => {
      toast({ title: "Hata", description: error.message, variant: "destructive" });
    },
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("PATCH", `/api/admin/notifications/${id}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/notifications"] });
    },
  });

  const deleteNotificationMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/admin/notifications/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/notifications"] });
      toast({ title: "Bildirim silindi" });
    },
  });

  const updateEnterpriseStatusMutation = useMutation({
    mutationFn: async ({ id, status, adminNotes }: { id: string; status: string; adminNotes?: string }) => {
      return await apiRequest("PATCH", `/api/admin/enterprise-requests/${id}`, { status, adminNotes });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/enterprise-requests"] });
      toast({ title: "Enterprise talebi güncellendi" });
    },
    onError: (error: Error) => {
      toast({ title: "Hata", description: error.message, variant: "destructive" });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      return await apiRequest("PATCH", `/api/admin/users/${userId}/role`, { role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      toast({ title: "Kullanıcı rolü güncellendi" });
    },
  });

  const activateSubscriptionMutation = useMutation({
    mutationFn: async ({ userId, subscriptionExpiresAt }: { userId: string; subscriptionExpiresAt: string }) => {
      return await apiRequest("PATCH", `/api/admin/users/${userId}/subscription`, { subscriptionExpiresAt });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      setShowUserDialog(false);
      setSelectedUser(null);
      toast({ title: "Abonelik aktifleştirildi" });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      return await apiRequest("DELETE", `/api/admin/users/${userId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      toast({ title: "Kullanıcı silindi" });
    },
  });

  const unreadCount = notifications.filter(n => n.isRead === "false").length;
  const demoUsers = users.filter(u => u.role === "demo");
  const subscriberUsers = users.filter(u => u.role === "subscriber");
  const adminUsers = users.filter(u => u.role === "admin");

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "admin":
        return <Badge className="bg-purple-500 hover:bg-purple-600"><Crown className="h-3 w-3 mr-1" />Yönetici</Badge>;
      case "subscriber":
        return <Badge className="bg-green-500 hover:bg-green-600"><CheckCircle className="h-3 w-3 mr-1" />Abone</Badge>;
      case "demo":
        return <Badge variant="secondary"><Clock className="h-3 w-3 mr-1" />Demo</Badge>;
      default:
        return <Badge variant="outline">{role}</Badge>;
    }
  };

  const handleActivateSubscription = (userToActivate: PublicUser) => {
    setSelectedUser(userToActivate);
    const oneYearFromNow = new Date();
    oneYearFromNow.setFullYear(oneYearFromNow.getFullYear() + 1);
    setSubscriptionDate(oneYearFromNow.toISOString().split('T')[0]);
    setShowUserDialog(true);
  };

  return (
    <div className="space-y-6">
      {/* Destek Modu Uyarı Bandı */}
      {supportMode.active && (
        <div className="flex items-center gap-3 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-destructive">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div className="flex-1 text-sm font-medium">
            Destek modu aktif — tüm şirket verilerine erişim açık, her istek sunucu loguna yazılıyor.
            {supportMode.activatedAt && (
              <span className="ml-2 font-normal opacity-75">
                Açıldı: {new Date(supportMode.activatedAt).toLocaleString("tr-TR")}
              </span>
            )}
          </div>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => supportModeMutation.mutate(false)}
            disabled={supportModeMutation.isPending}
            className="shrink-0"
          >
            <ShieldOff className="mr-1.5 h-4 w-4" />
            Kapat
          </Button>
        </div>
      )}

      <div className="flex items-center gap-3">
        <Shield className="h-8 w-8 text-primary" />
        <div className="flex-1">
          <h1 className="text-3xl font-bold tracking-tight">Yönetim Paneli</h1>
          <p className="text-muted-foreground">Kullanıcıları ve bildirimleri yönetin</p>
        </div>
        {/* Destek Modu Toggle */}
        {!supportMode.active && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => supportModeMutation.mutate(true)}
            disabled={supportModeMutation.isPending}
            className="gap-2 border-amber-400 text-amber-700 hover:bg-amber-50"
          >
            <Eye className="h-4 w-4" />
            Destek Modu
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Toplam Kullanıcı</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{users.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Demo Kullanıcılar</CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{demoUsers.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Aboneler</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{subscriberUsers.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Okunmamış Bildirimler</CardTitle>
            <Bell className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{unreadCount}</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="notifications" className="space-y-4">
        <TabsList>
          <TabsTrigger value="notifications" className="gap-2">
            <Bell className="h-4 w-4" />
            Bildirimler
            {unreadCount > 0 && (
              <Badge variant="destructive" className="ml-1">{unreadCount}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="users" className="gap-2">
            <Users className="h-4 w-4" />
            Kullanıcılar
          </TabsTrigger>
          <TabsTrigger value="subscriptions" className="gap-2">
            <CreditCard className="h-4 w-4" />
            Abonelik Talepleri
            {pendingRequests.length > 0 && (
              <Badge variant="destructive" className="ml-1">{pendingRequests.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="enterprise" className="gap-2">
            <Building2 className="h-4 w-4" />
            Enterprise Talepleri
            {pendingEnterpriseRequests.length > 0 && (
              <Badge variant="destructive" className="ml-1">{pendingEnterpriseRequests.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="notifications" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Yeni Kayıt Bildirimleri</CardTitle>
              <CardDescription>Sisteme yeni kayıt olan kullanıcıların bilgileri</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingNotifications ? (
                <p className="text-muted-foreground">Yükleniyor...</p>
              ) : notifications.length === 0 ? (
                <p className="text-muted-foreground">Henüz bildirim yok</p>
              ) : (
                <div className="space-y-4">
                  {notifications.map((notification) => (
                    <div 
                      key={notification.id} 
                      className={`p-4 rounded-lg border ${notification.isRead === "false" ? "bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800" : "bg-muted/50"}`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <UserPlus className="h-4 w-4 text-primary" />
                            <span className="font-medium">{notification.title}</span>
                            {notification.isRead === "false" && (
                              <Badge variant="destructive" className="text-xs">Yeni</Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{notification.message}</p>
                          <p className="text-xs text-muted-foreground mt-2">
                            {notification.createdAt && format(new Date(notification.createdAt), "d MMMM yyyy HH:mm", { locale: tr })}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          {notification.isRead === "false" && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => markAsReadMutation.mutate(notification.id)}
                              disabled={markAsReadMutation.isPending}
                              data-testid={`button-mark-read-${notification.id}`}
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              Okundu
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteNotificationMutation.mutate(notification.id)}
                            disabled={deleteNotificationMutation.isPending}
                            data-testid={`button-delete-notification-${notification.id}`}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Kullanıcı Yönetimi</CardTitle>
              <CardDescription>Kayıtlı kullanıcıları görüntüleyin ve yönetin</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingUsers ? (
                <p className="text-muted-foreground">Yükleniyor...</p>
              ) : users.length === 0 ? (
                <p className="text-muted-foreground">Henüz kullanıcı yok</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Kullanıcı Adı</TableHead>
                      <TableHead>Ad Soyad</TableHead>
                      <TableHead>E-posta</TableHead>
                      <TableHead>Telefon</TableHead>
                      <TableHead>Firma</TableHead>
                      <TableHead>Konum</TableHead>
                      <TableHead>Rol</TableHead>
                      <TableHead>Kayıt Tarihi</TableHead>
                      <TableHead className="text-right">İşlemler</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">@{u.username}</TableCell>
                        <TableCell>{u.fullName || "-"}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Mail className="h-3 w-3 text-muted-foreground" />
                            {u.email || "-"}
                          </div>
                        </TableCell>
                        <TableCell>
                          {u.phone ? (
                            <div className="flex items-center gap-1">
                              <Phone className="h-3 w-3 text-muted-foreground" />
                              {u.phone}
                            </div>
                          ) : "-"}
                        </TableCell>
                        <TableCell>
                          {u.companyName ? (
                            <div className="flex items-center gap-1">
                              <Building className="h-3 w-3 text-muted-foreground" />
                              {u.companyName}
                            </div>
                          ) : "-"}
                        </TableCell>
                        <TableCell>
                          {u.city || u.country ? (
                            <div className="flex items-center gap-1">
                              <MapPin className="h-3 w-3 text-muted-foreground" />
                              {[u.city, u.country].filter(Boolean).join(", ")}
                            </div>
                          ) : "-"}
                        </TableCell>
                        <TableCell>{getRoleBadge(u.role || "demo")}</TableCell>
                        <TableCell>
                          {u.createdAt && format(new Date(u.createdAt), "d MMM yyyy", { locale: tr })}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {u.role === "demo" && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleActivateSubscription(u)}
                                data-testid={`button-activate-${u.id}`}
                              >
                                <Crown className="h-4 w-4 mr-1" />
                                Abone Yap
                              </Button>
                            )}
                            {u.id !== user?.id && (
                              <Select
                                value={u.role || "demo"}
                                onValueChange={(value) => updateRoleMutation.mutate({ userId: u.id, role: value })}
                              >
                                <SelectTrigger className="w-[120px]" data-testid={`select-role-${u.id}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="demo">Demo</SelectItem>
                                  <SelectItem value="subscriber">Abone</SelectItem>
                                  <SelectItem value="admin">Yönetici</SelectItem>
                                </SelectContent>
                              </Select>
                            )}
                            {u.id !== user?.id && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  if (confirm("Bu kullanıcıyı silmek istediğinizden emin misiniz?")) {
                                    deleteUserMutation.mutate(u.id);
                                  }
                                }}
                                data-testid={`button-delete-user-${u.id}`}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="subscriptions" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Abonelik Talepleri</CardTitle>
              <CardDescription>Banka havalesi ile yapılan abonelik taleplerini yönetin</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingRequests ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : subscriptionRequests.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">Henüz abonelik talebi yok</p>
              ) : (
                <div className="space-y-4">
                  {subscriptionRequests.map((request) => {
                    const PlanIcon = planIcons[request.plan] || Star;
                    const isPending = request.status === "Bekliyor";
                    const isProcessing = processingRequestId === request.id;

                    return (
                      <div 
                        key={request.id} 
                        className={`p-4 rounded-lg border ${
                          isPending 
                            ? "bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-800" 
                            : request.status === "Onaylandı"
                            ? "bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800"
                            : "bg-muted/50"
                        }`}
                        data-testid={`subscription-request-${request.id}`}
                      >
                        <div className="flex items-start justify-between gap-4 flex-wrap">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-2 flex-wrap">
                              <div className="p-2 rounded-full bg-muted">
                                <PlanIcon className="h-5 w-5" />
                              </div>
                              <div>
                                <p className="font-semibold">{request.user?.fullName || request.user?.username || "Bilinmeyen"}</p>
                                <p className="text-sm text-muted-foreground">@{request.user?.username} - {request.user?.email}</p>
                              </div>
                              <Badge 
                                className={
                                  request.status === "Bekliyor" ? "bg-amber-500" :
                                  request.status === "Onaylandı" ? "bg-green-500" :
                                  request.status === "Reddedildi" ? "bg-red-500" : ""
                                }
                              >
                                {request.status}
                              </Badge>
                            </div>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm mt-3">
                              <div>
                                <span className="text-muted-foreground">Plan:</span>
                                <p className="font-medium">{planNames[request.plan]}</p>
                              </div>
                              <div>
                                <span className="text-muted-foreground">Periyot:</span>
                                <p className="font-medium">{request.period === "yearly" ? "Yıllık" : "Aylık"}</p>
                              </div>
                              <div>
                                <span className="text-muted-foreground">Tutar:</span>
                                <p className="font-medium">{Number(request.amount).toLocaleString('tr-TR')} TL</p>
                              </div>
                              <div>
                                <span className="text-muted-foreground">Talep Tarihi:</span>
                                <p className="font-medium">
                                  {request.createdAt && format(new Date(request.createdAt), "d MMM yyyy HH:mm", { locale: tr })}
                                </p>
                              </div>
                            </div>

                            {request.notes && (
                              <div className="mt-3 p-2 bg-muted/50 rounded text-sm">
                                <span className="text-muted-foreground">Kullanıcı Notu: </span>
                                {request.notes}
                              </div>
                            )}

                            {request.adminNotes && (
                              <div className="mt-2 p-2 bg-blue-50 dark:bg-blue-950 rounded text-sm">
                                <span className="text-muted-foreground">Admin Notu: </span>
                                {request.adminNotes}
                              </div>
                            )}

                            {request.processedAt && (
                              <p className="text-xs text-muted-foreground mt-2">
                                İşlem Tarihi: {format(new Date(request.processedAt), "d MMM yyyy HH:mm", { locale: tr })}
                              </p>
                            )}
                          </div>

                          {isPending && (
                            <div className="flex flex-col gap-2">
                              {isProcessing ? (
                                <div className="space-y-3 w-full md:w-64">
                                  <Textarea
                                    placeholder="Admin notu (opsiyonel)"
                                    value={getAdminNotes(request.id)}
                                    onChange={(e) => setAdminNotes(request.id, e.target.value)}
                                    className="text-sm"
                                    data-testid="textarea-admin-notes"
                                  />
                                  <div className="flex gap-2">
                                    <Button
                                      size="sm"
                                      onClick={() => approveRequestMutation.mutate({ id: request.id, adminNotes: getAdminNotes(request.id) })}
                                      disabled={approveRequestMutation.isPending}
                                      data-testid="button-confirm-approve"
                                    >
                                      {approveRequestMutation.isPending ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                      ) : (
                                        <CheckCircle className="h-4 w-4 mr-1" />
                                      )}
                                      Onayla
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="destructive"
                                      onClick={() => rejectRequestMutation.mutate({ id: request.id, adminNotes: getAdminNotes(request.id) })}
                                      disabled={rejectRequestMutation.isPending}
                                      data-testid="button-confirm-reject"
                                    >
                                      {rejectRequestMutation.isPending ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                      ) : (
                                        <XCircle className="h-4 w-4 mr-1" />
                                      )}
                                      Reddet
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => {
                                        setProcessingRequestId(null);
                                        clearAdminNotes(request.id);
                                      }}
                                      data-testid="button-cancel-process"
                                    >
                                      İptal
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setProcessingRequestId(request.id)}
                                  data-testid={`button-process-${request.id}`}
                                >
                                  <CreditCard className="h-4 w-4 mr-1" />
                                  İşlem Yap
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="enterprise" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                Enterprise Plan Talepleri
              </CardTitle>
              <CardDescription>Kurumsal plan için iletişime geçmek isteyen kullanıcılar</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingEnterpriseRequests ? (
                <p className="text-muted-foreground">Yükleniyor...</p>
              ) : enterpriseRequests.length === 0 ? (
                <p className="text-muted-foreground">Henüz Enterprise talebi yok</p>
              ) : (
                <div className="space-y-4">
                  {enterpriseRequests.map((request) => {
                    const isPending = request.status === "Bekliyor";
                    
                    return (
                      <div key={request.id} className={`border rounded-lg p-4 ${isPending ? "border-purple-200 bg-purple-50/50 dark:border-purple-800 dark:bg-purple-950/20" : ""}`}>
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <Building2 className="h-4 w-4 text-purple-600" />
                              <span className="font-medium">{request.user?.fullName || request.user?.username || "Bilinmeyen"}</span>
                              <Badge variant={isPending ? "default" : request.status === "İletişime Geçildi" ? "secondary" : "outline"}>
                                {request.status}
                              </Badge>
                            </div>
                            
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-muted-foreground">
                              <div className="flex items-center gap-1">
                                <Mail className="h-3 w-3" />
                                {request.user?.email || "-"}
                              </div>
                              <div className="flex items-center gap-1">
                                <Building className="h-3 w-3" />
                                {request.user?.companyName || "-"}
                              </div>
                              <div className="flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {request.user?.city && request.user?.country 
                                  ? `${request.user.city}, ${request.user.country}` 
                                  : request.user?.city || request.user?.country || "-"}
                              </div>
                              <div className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {request.createdAt ? format(new Date(request.createdAt), "d MMMM yyyy HH:mm", { locale: tr }) : "-"}
                              </div>
                            </div>
                            
                            {request.adminNotes && (
                              <div className="text-sm bg-muted/50 p-2 rounded mt-2">
                                <span className="font-medium">Admin Notu:</span> {request.adminNotes}
                              </div>
                            )}
                          </div>

                          {isPending && (
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={() => updateEnterpriseStatusMutation.mutate({ id: request.id, status: "İletişime Geçildi" })}
                                disabled={updateEnterpriseStatusMutation.isPending}
                                data-testid={`button-contacted-${request.id}`}
                              >
                                <CheckCircle className="h-4 w-4 mr-1" />
                                İletişime Geçildi
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => updateEnterpriseStatusMutation.mutate({ id: request.id, status: "Tamamlandı" })}
                                disabled={updateEnterpriseStatusMutation.isPending}
                                data-testid={`button-complete-${request.id}`}
                              >
                                Tamamlandı
                              </Button>
                            </div>
                          )}
                          
                          {request.status === "İletişime Geçildi" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateEnterpriseStatusMutation.mutate({ id: request.id, status: "Tamamlandı" })}
                              disabled={updateEnterpriseStatusMutation.isPending}
                              data-testid={`button-complete-${request.id}`}
                            >
                              <CheckCircle className="h-4 w-4 mr-1" />
                              Tamamlandı
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={showUserDialog} onOpenChange={setShowUserDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Abonelik Aktifleştir</DialogTitle>
            <DialogDescription>
              {selectedUser?.fullName} ({selectedUser?.email}) için abonelik başlatın
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="subscription-date">Abonelik Bitiş Tarihi</Label>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <Input
                  id="subscription-date"
                  type="date"
                  value={subscriptionDate}
                  onChange={(e) => setSubscriptionDate(e.target.value)}
                  data-testid="input-subscription-date"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUserDialog(false)}>
              İptal
            </Button>
            <Button
              onClick={() => {
                if (selectedUser && subscriptionDate) {
                  activateSubscriptionMutation.mutate({
                    userId: selectedUser.id,
                    subscriptionExpiresAt: subscriptionDate,
                  });
                }
              }}
              disabled={activateSubscriptionMutation.isPending}
              data-testid="button-confirm-subscription"
            >
              {activateSubscriptionMutation.isPending ? "Aktifleştiriliyor..." : "Aboneliği Aktifleştir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
