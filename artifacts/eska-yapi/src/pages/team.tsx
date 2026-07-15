import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { tr } from "date-fns/locale";
import { 
  Users, 
  UserPlus, 
  Mail, 
  Building2, 
  Shield, 
  Clock, 
  Trash2,
  Edit,
  Crown,
  Loader2,
  Send,
  CheckCircle,
  XCircle,
  AlertCircle
} from "lucide-react";

interface Organization {
  id: string;
  name: string;
  plan: string;
  maxUsers: number;
  ownerId: string;
  createdAt: string;
}

interface OrganizationMember {
  id: string;
  organizationId: string;
  userId: string;
  role: string;
  createdAt: string;
  user: {
    id: string;
    username: string;
    fullName?: string;
    email?: string;
  } | null;
}

interface Invitation {
  id: string;
  organizationId: string;
  email: string;
  role: string;
  status: string;
  invitedBy: string;
  expiresAt: string;
  createdAt: string;
}

const roleDisplayNames: Record<string, string> = {
  owner: "Firma Yöneticisi",
  project_manager: "Proje Müdürü",
  site_supervisor: "Şantiye Şefi",
  accountant: "Muhasebeci",
  field_staff: "Saha Personeli",
};

const roleDescriptions: Record<string, string> = {
  owner: "Tüm yetkilere sahip, firma sahibi",
  project_manager: "Projeleri ve ekipleri yönetebilir",
  site_supervisor: "Şantiye günlüğü ve puantaj yönetimi",
  accountant: "Mali işlemler ve faturalar",
  field_staff: "Saha verileri ve günlük giriş",
};

export default function TeamPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("field_staff");
  const [showCreateOrgDialog, setShowCreateOrgDialog] = useState(false);
  const [orgName, setOrgName] = useState("");
  const [editingMember, setEditingMember] = useState<OrganizationMember | null>(null);
  const [newRole, setNewRole] = useState("");

  const { data: orgData, isLoading: loadingOrg } = useQuery<{
    organization: Organization;
    membership: { role: string };
  } | null>({
    queryKey: ["/api/organization"],
  });

  const { data: members = [], isLoading: loadingMembers } = useQuery<OrganizationMember[]>({
    queryKey: ["/api/organizations", orgData?.organization?.id, "members"],
    enabled: !!orgData?.organization?.id,
  });

  const { data: invitations = [], isLoading: loadingInvitations } = useQuery<Invitation[]>({
    queryKey: ["/api/organizations", orgData?.organization?.id, "invitations"],
    enabled: !!orgData?.organization?.id,
  });

  const createOrgMutation = useMutation({
    mutationFn: async (name: string) => {
      return await apiRequest("POST", "/api/organizations", { name });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organization"] });
      setShowCreateOrgDialog(false);
      setOrgName("");
      toast({ title: "Firma başarıyla oluşturuldu" });
    },
    onError: (error: Error) => {
      toast({ title: "Hata", description: error.message, variant: "destructive" });
    },
  });

  const inviteMutation = useMutation({
    mutationFn: async ({ email, role }: { email: string; role: string }) => {
      return await apiRequest("POST", `/api/organizations/${orgData?.organization?.id}/invitations`, { email, role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", orgData?.organization?.id, "invitations"] });
      setShowInviteDialog(false);
      setInviteEmail("");
      setInviteRole("field_staff");
      toast({ title: "Davet gönderildi", description: "Kullanıcıya e-posta ile bildirim gönderildi" });
    },
    onError: (error: Error) => {
      toast({ title: "Hata", description: error.message, variant: "destructive" });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ memberId, role }: { memberId: string; role: string }) => {
      return await apiRequest("PATCH", `/api/organizations/${orgData?.organization?.id}/members/${memberId}`, { role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", orgData?.organization?.id, "members"] });
      setEditingMember(null);
      toast({ title: "Rol güncellendi" });
    },
    onError: (error: Error) => {
      toast({ title: "Hata", description: error.message, variant: "destructive" });
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: async (memberId: string) => {
      return await apiRequest("DELETE", `/api/organizations/${orgData?.organization?.id}/members/${memberId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", orgData?.organization?.id, "members"] });
      toast({ title: "Üye çıkarıldı" });
    },
    onError: (error: Error) => {
      toast({ title: "Hata", description: error.message, variant: "destructive" });
    },
  });

  const cancelInvitationMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/invitations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/organizations", orgData?.organization?.id, "invitations"] });
      toast({ title: "Davet iptal edildi" });
    },
    onError: (error: Error) => {
      toast({ title: "Hata", description: error.message, variant: "destructive" });
    },
  });

  const isOwnerOrManager = orgData?.membership?.role === "owner" || orgData?.membership?.role === "project_manager";
  const isOwner = orgData?.membership?.role === "owner";
  const pendingInvitations = invitations.filter(i => i.status === "Bekliyor");

  if (loadingOrg) {
    return (
      <div className="container mx-auto p-6 flex justify-center items-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!orgData || !orgData.organization) {
    return (
      <div className="container mx-auto p-6">
        <Card className="max-w-xl mx-auto">
          <CardHeader className="text-center">
            <Building2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <CardTitle>Firma Oluşturun</CardTitle>
            <CardDescription>
              Ekibinizi yönetmek için önce bir firma oluşturmanız gerekiyor.
              Pro veya Enterprise planınız varsa ekip üyelerini davet edebilirsiniz.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Dialog open={showCreateOrgDialog} onOpenChange={setShowCreateOrgDialog}>
              <DialogTrigger asChild>
                <Button data-testid="button-create-org">
                  <Building2 className="h-4 w-4 mr-2" />
                  Firma Oluştur
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Yeni Firma Oluştur</DialogTitle>
                  <DialogDescription>
                    Firmanız için bir isim belirleyin. Bu isim ekip üyelerinize görünecektir.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="org-name">Firma Adı</Label>
                    <Input
                      id="org-name"
                      placeholder="Örn: ABC İnşaat A.Ş."
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      data-testid="input-org-name"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowCreateOrgDialog(false)}>
                    İptal
                  </Button>
                  <Button
                    onClick={() => createOrgMutation.mutate(orgName)}
                    disabled={!orgName.trim() || createOrgMutation.isPending}
                    data-testid="button-confirm-create-org"
                  >
                    {createOrgMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Oluştur
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Users className="h-6 w-6" />
            Takım Yönetimi
          </h1>
          <p className="text-muted-foreground">
            {orgData.organization.name} - {members.length} üye
          </p>
        </div>
        
        {isOwnerOrManager && (
          <Dialog open={showInviteDialog} onOpenChange={setShowInviteDialog}>
            <DialogTrigger asChild>
              <Button data-testid="button-invite-member">
                <UserPlus className="h-4 w-4 mr-2" />
                Üye Davet Et
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Yeni Üye Davet Et</DialogTitle>
                <DialogDescription>
                  E-posta adresi ile ekibinize yeni bir üye davet edin.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="invite-email">E-posta Adresi</Label>
                  <Input
                    id="invite-email"
                    type="email"
                    placeholder="ornek@firma.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    data-testid="input-invite-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="invite-role">Rol</Label>
                  <Select value={inviteRole} onValueChange={setInviteRole}>
                    <SelectTrigger id="invite-role" data-testid="select-invite-role">
                      <SelectValue placeholder="Rol seçin" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(roleDisplayNames).filter(([key]) => key !== "owner").map(([key, name]) => (
                        <SelectItem key={key} value={key}>
                          <div className="flex flex-col">
                            <span>{name}</span>
                            <span className="text-xs text-muted-foreground">{roleDescriptions[key]}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowInviteDialog(false)}>
                  İptal
                </Button>
                <Button
                  onClick={() => inviteMutation.mutate({ email: inviteEmail, role: inviteRole })}
                  disabled={!inviteEmail.trim() || inviteMutation.isPending}
                  data-testid="button-confirm-invite"
                >
                  {inviteMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  <Send className="h-4 w-4 mr-2" />
                  Davet Gönder
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        )}
      </div>

      <Card className="bg-primary/5 border-primary/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Firma Bilgileri
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <div>
              <p className="text-sm text-muted-foreground">Firma Adı</p>
              <p className="font-semibold text-lg">{orgData.organization.name}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Plan</p>
              <Badge variant="default" className="mt-1">
                {orgData.organization.plan === "pro" ? "Pro" : orgData.organization.plan === "enterprise" ? "Enterprise" : orgData.organization.plan}
              </Badge>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Kullanıcı Limiti</p>
              <p className="font-semibold">{orgData.organization.maxUsers === -1 ? "Sınırsız" : `${members.length} / ${orgData.organization.maxUsers}`}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Oluşturulma</p>
              <p className="font-semibold">
                {orgData.organization.createdAt ? format(new Date(orgData.organization.createdAt), "d MMM yyyy", { locale: tr }) : "-"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Aktif Üyeler</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{members.length}</div>
            <p className="text-xs text-muted-foreground">
              {orgData.organization.plan === "pro" ? "Maks. 5 üye" : "Sınırsız"}
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Bekleyen Davetler</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingInvitations.length}</div>
            <p className="text-xs text-muted-foreground">
              Onay bekliyor
            </p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Sizin Rolünüz</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold flex items-center gap-2">
              {orgData.membership.role === "owner" && <Crown className="h-5 w-5 text-yellow-500" />}
              {roleDisplayNames[orgData.membership.role] || orgData.membership.role}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Ekip Üyeleri
          </CardTitle>
          <CardDescription>Firmanızdaki tüm kullanıcılar ve rolleri</CardDescription>
        </CardHeader>
        <CardContent>
          {loadingMembers ? (
            <p className="text-muted-foreground">Yükleniyor...</p>
          ) : members.length === 0 ? (
            <p className="text-muted-foreground">Henüz üye yok</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kullanıcı</TableHead>
                  <TableHead>E-posta</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Katılım</TableHead>
                  {isOwnerOrManager && <TableHead className="text-right">İşlemler</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {members.map((member) => (
                  <TableRow key={member.id} data-testid={`row-member-${member.id}`}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {member.role === "owner" && <Crown className="h-4 w-4 text-yellow-500" />}
                        <span className="font-medium">{member.user?.fullName || member.user?.username}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {member.user?.email || "-"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={member.role === "owner" ? "default" : "secondary"}>
                        {roleDisplayNames[member.role] || member.role}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {member.createdAt ? format(new Date(member.createdAt), "d MMM yyyy", { locale: tr }) : "-"}
                    </TableCell>
                    {isOwnerOrManager && (
                      <TableCell className="text-right">
                        {member.role !== "owner" && (
                          <div className="flex justify-end gap-2">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => {
                                setEditingMember(member);
                                setNewRole(member.role);
                              }}
                              data-testid={`button-edit-member-${member.id}`}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            {isOwner && (
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => removeMemberMutation.mutate(member.id)}
                                disabled={removeMemberMutation.isPending}
                                data-testid={`button-remove-member-${member.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {pendingInvitations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Bekleyen Davetler
            </CardTitle>
            <CardDescription>Henüz kabul edilmemiş davetler</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>E-posta</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead>Durum</TableHead>
                  <TableHead>Son Geçerlilik</TableHead>
                  {isOwnerOrManager && <TableHead className="text-right">İşlemler</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {pendingInvitations.map((invitation) => {
                  const isExpired = new Date(invitation.expiresAt) < new Date();
                  return (
                    <TableRow key={invitation.id} data-testid={`row-invitation-${invitation.id}`}>
                      <TableCell className="font-medium">{invitation.email}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {roleDisplayNames[invitation.role] || invitation.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {isExpired ? (
                          <Badge variant="outline" className="text-red-600">
                            <XCircle className="h-3 w-3 mr-1" />
                            Süresi Doldu
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-yellow-600">
                            <Clock className="h-3 w-3 mr-1" />
                            Bekliyor
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {format(new Date(invitation.expiresAt), "d MMM yyyy", { locale: tr })}
                      </TableCell>
                      {isOwnerOrManager && (
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => cancelInvitationMutation.mutate(invitation.id)}
                            disabled={cancelInvitationMutation.isPending}
                            data-testid={`button-cancel-invitation-${invitation.id}`}
                          >
                            <Trash2 className="h-4 w-4 mr-1" />
                            İptal
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Rol Yetkileri ve Görev Dağılımı
          </CardTitle>
          <CardDescription>Her rolün erişebileceği modüller ve yapabileceği işlemler</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Object.entries(roleDisplayNames).map(([key, name]) => (
              <div key={key} className="border rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-2">
                  {key === "owner" && <Crown className="h-4 w-4 text-yellow-500" />}
                  <h4 className="font-semibold">{name}</h4>
                </div>
                <p className="text-sm text-muted-foreground">{roleDescriptions[key]}</p>
                <div className="text-xs space-y-1">
                  {key === "owner" && (
                    <ul className="list-disc list-inside text-muted-foreground">
                      <li>Tüm modüllere tam erişim</li>
                      <li>Takım yönetimi</li>
                      <li>Firma ayarları</li>
                    </ul>
                  )}
                  {key === "project_manager" && (
                    <ul className="list-disc list-inside text-muted-foreground">
                      <li>Projeler, Sözleşmeler</li>
                      <li>Hakediş, Bütçe</li>
                      <li>Müşteriler, Taşeronlar</li>
                    </ul>
                  )}
                  {key === "site_supervisor" && (
                    <ul className="list-disc list-inside text-muted-foreground">
                      <li>Şantiye Günlüğü</li>
                      <li>Puantaj Kayıtları</li>
                      <li>Görevler</li>
                    </ul>
                  )}
                  {key === "accountant" && (
                    <ul className="list-disc list-inside text-muted-foreground">
                      <li>Gelir/Gider İşlemleri</li>
                      <li>Faturalar</li>
                      <li>Ödeme Planları</li>
                    </ul>
                  )}
                  {key === "field_staff" && (
                    <ul className="list-disc list-inside text-muted-foreground">
                      <li>Şantiye Günlüğü (sadece giriş)</li>
                      <li>Puantaj (sadece giriş)</li>
                    </ul>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t pt-4">
            <h4 className="font-medium mb-2 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-blue-500" />
              Davet Akışı Nasıl Çalışır?
            </h4>
            <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
              <li><strong>"Üye Davet Et"</strong> butonuna tıklayın, e-posta ve rol seçin</li>
              <li>Davet edilen kişiye e-posta gönderilir</li>
              <li>Kişi e-postadaki linke tıklar ve <strong>Kayıt Ol</strong> sayfasında hesap oluşturur</li>
              <li>Kayıt sırasında kendi <strong>kullanıcı adı</strong> ve <strong>şifresini</strong> belirler</li>
              <li>Kayıt sonrası daveti otomatik kabul eder ve firmaya katılır</li>
            </ol>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!editingMember} onOpenChange={() => setEditingMember(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rol Değiştir</DialogTitle>
            <DialogDescription>
              {editingMember?.user?.fullName || editingMember?.user?.username} için yeni rol seçin
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Yeni Rol</Label>
              <Select value={newRole} onValueChange={setNewRole}>
                <SelectTrigger data-testid="select-new-role">
                  <SelectValue placeholder="Rol seçin" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(roleDisplayNames).filter(([key]) => key !== "owner").map(([key, name]) => (
                    <SelectItem key={key} value={key}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingMember(null)}>
              İptal
            </Button>
            <Button
              onClick={() => editingMember && updateRoleMutation.mutate({ memberId: editingMember.id, role: newRole })}
              disabled={updateRoleMutation.isPending || newRole === editingMember?.role}
              data-testid="button-confirm-role-change"
            >
              {updateRoleMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Kaydet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
