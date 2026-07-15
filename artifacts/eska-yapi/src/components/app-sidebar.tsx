import { 
  Home, 
  FolderKanban, 
  ArrowLeftRight, 
  FileText, 
  Users, 
  Users2,
  UserCircle, 
  BarChart3,
  CalendarDays,
  Calculator,
  BookOpen,
  ClipboardList,
  Receipt,
  FileSignature,
  Wallet,
  FolderOpen,
  CreditCard,
  Shield,
  Bell,
  Lock
} from "lucide-react";
import { Link, useLocation } from "wouter";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import logoUrl from "@assets/ESKA LOGO TASARIMI_1761497797352.png";
import { useAuth } from "@/hooks/use-auth";

type UserRole = "admin" | "subscriber" | "demo";

interface MenuItem {
  title: string;
  url: string;
  icon: any;
  roles: UserRole[];
  isAdmin?: boolean;
}

const menuItems: MenuItem[] = [
  { title: "Ana Sayfa", url: "/", icon: Home, roles: ["admin", "subscriber", "demo"] },
  { title: "Projeler", url: "/projeler", icon: FolderKanban, roles: ["admin", "subscriber"] },
  { title: "Gelir/Gider", url: "/islemler", icon: ArrowLeftRight, roles: ["admin", "subscriber"] },
  { title: "Puantaj", url: "/puantaj", icon: ClipboardList, roles: ["admin", "subscriber"] },
  { title: "Şantiye Defteri", url: "/santiye-defteri", icon: BookOpen, roles: ["admin", "subscriber"] },
  { title: "Faturalar", url: "/faturalar", icon: FileText, roles: ["admin", "subscriber"] },
  { title: "Hakediş", url: "/hakedis", icon: Receipt, roles: ["admin", "subscriber"] },
  { title: "Sözleşmeler", url: "/sozlesmeler", icon: FileSignature, roles: ["admin", "subscriber"] },
  { title: "Ödeme Planları", url: "/odeme-planlari", icon: Wallet, roles: ["admin", "subscriber"] },
  { title: "Dökümanlar", url: "/dokumanlar", icon: FolderOpen, roles: ["admin", "subscriber"] },
  { title: "İş Programı", url: "/is-programi", icon: CalendarDays, roles: ["admin", "subscriber"] },
  { title: "Bütçe & Keşif", url: "/butce", icon: Calculator, roles: ["admin", "subscriber"] },
  { title: "Taşeron/Tedarikçi", url: "/taseronlar", icon: Users, roles: ["admin", "subscriber"] },
  { title: "Müşteriler", url: "/musteriler", icon: UserCircle, roles: ["admin", "subscriber"] },
  { title: "Raporlar", url: "/raporlar", icon: BarChart3, roles: ["admin", "subscriber"] },
  { title: "Abonelik Planları", url: "/abonelik", icon: CreditCard, roles: ["admin", "subscriber", "demo"] },
  { title: "Aboneliğim", url: "/aboneligim", icon: Wallet, roles: ["admin", "subscriber", "demo"] },
  { title: "Takım Yönetimi", url: "/takim", icon: Users2, roles: ["admin", "subscriber"] },
];

const adminMenuItems: MenuItem[] = [
  { title: "Yönetim Paneli", url: "/admin", icon: Shield, roles: ["admin"], isAdmin: true },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { user } = useAuth();
  
  const userRole = (user?.role as UserRole) || "demo";
  
  const filteredMenuItems = menuItems.filter(item => item.roles.includes(userRole));
  const showAdminMenu = userRole === "admin";

  return (
    <Sidebar>
      <SidebarHeader className="p-6 border-b border-sidebar-border bg-background">
        <Link href="/">
          <div className="flex flex-col items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity">
            <img 
              src={logoUrl} 
              alt="ESKA Logo" 
              className="h-16 w-auto object-contain"
            />
            <div className="text-center">
              <p className="text-xs font-medium text-sidebar-foreground leading-tight">İnşaat Proje Yönetim Sistemi</p>
            </div>
          </div>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        {userRole === "demo" && (
          <div className="mx-3 mb-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <Lock className="h-4 w-4" />
              <span className="text-xs font-medium">Demo Hesap</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Tüm özelliklere erişim için abonelik satın alın
            </p>
          </div>
        )}
        
        <SidebarGroup>
          <SidebarGroupLabel>Menü</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {filteredMenuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={location === item.url} data-testid={`link-${item.title.toLowerCase().replace(/\s+/g, '-').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')}`}>
                    <Link href={item.url}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {showAdminMenu && (
          <SidebarGroup>
            <SidebarGroupLabel className="flex items-center gap-2">
              <Shield className="h-3 w-3" />
              Yönetim
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {adminMenuItems.map((item) => (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={location === item.url} data-testid={`link-${item.title.toLowerCase().replace(/\s+/g, '-').replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')}`}>
                      <Link href={item.url}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>
    </Sidebar>
  );
}
