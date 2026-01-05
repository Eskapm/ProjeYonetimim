import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Building2, Lock, User, Mail, Eye, EyeOff, MapPin, Building, Globe, Phone, AtSign, Check, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import logoUrl from "@assets/ESKA LOGO TASARIMI_1761497797352.png";
import { sortedCountries, getCitiesByCountry } from "@shared/locations";

export default function AuthPage() {
  const { user, loginMutation } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  // Login state
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loginError, setLoginError] = useState("");
  
  // Load remembered username on mount
  useEffect(() => {
    const savedUsername = localStorage.getItem("rememberedUsername");
    const wasRemembered = localStorage.getItem("rememberMe") === "true";
    if (savedUsername && wasRemembered) {
      setLoginUsername(savedUsername);
      setRememberMe(true);
    }
  }, []);
  
  // Register state
  const [isRegistering, setIsRegistering] = useState(false);
  const [registerUsername, setRegisterUsername] = useState("");
  const [registerFullName, setRegisterFullName] = useState("");
  const [registerEmail, setRegisterEmail] = useState("");
  const [registerPhone, setRegisterPhone] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState("");
  const [registerCompanyName, setRegisterCompanyName] = useState("");
  const [registerCountry, setRegisterCountry] = useState("");
  const [registerCity, setRegisterCity] = useState("");
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [showRegisterConfirmPassword, setShowRegisterConfirmPassword] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<{
    available: boolean | null;
    message: string;
    suggestions: string[];
    checking: boolean;
  }>({ available: null, message: "", suggestions: [], checking: false });

  // Kullanıcı adı kontrolü - debounce ile
  useEffect(() => {
    if (registerUsername.length < 3) {
      setUsernameStatus({ available: null, message: "", suggestions: [], checking: false });
      return;
    }

    setUsernameStatus(prev => ({ ...prev, checking: true }));
    
    const timeoutId = setTimeout(async () => {
      try {
        const response = await fetch(`/api/check-username/${encodeURIComponent(registerUsername)}`);
        const data = await response.json();
        setUsernameStatus({
          available: data.available,
          message: data.message,
          suggestions: data.suggestions || [],
          checking: false
        });
      } catch (error) {
        setUsernameStatus({ available: null, message: "Kontrol edilemedi", suggestions: [], checking: false });
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [registerUsername]);

  const registerMutation = useMutation({
    mutationFn: async (data: {
      username: string;
      fullName: string;
      email: string;
      phone: string;
      password: string;
      confirmPassword: string;
      companyName?: string;
      country: string;
      city: string;
    }) => {
      return await apiRequest("POST", "/api/register", data);
    },
    onSuccess: () => {
      toast({
        title: "Başarılı",
        description: "Hesabınız oluşturuldu. Şimdi giriş yapabilirsiniz.",
      });
      setIsRegistering(false);
      resetRegisterForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Hata",
        description: error.message || "Kayıt sırasında bir hata oluştu",
        variant: "destructive",
      });
    },
  });

  const resetRegisterForm = () => {
    setRegisterUsername("");
    setRegisterFullName("");
    setRegisterEmail("");
    setRegisterPhone("");
    setRegisterPassword("");
    setRegisterConfirmPassword("");
    setRegisterCompanyName("");
    setRegisterCountry("");
    setRegisterCity("");
  };

  // Ülkeye göre şehirleri getir
  const availableCities = useMemo(() => {
    if (!registerCountry) return [];
    return getCitiesByCountry(registerCountry);
  }, [registerCountry]);

  // Ülke değiştiğinde şehri sıfırla
  useEffect(() => {
    setRegisterCity("");
  }, [registerCountry]);

  // Şifre politikası kontrolleri
  const passwordChecks = useMemo(() => {
    const pwd = registerPassword;
    return {
      minLength: pwd.length >= 6,
      hasUppercase: /[A-Z]/.test(pwd),
      hasLowercase: /[a-z]/.test(pwd),
      hasNumber: /[0-9]/.test(pwd),
      hasSpecial: /[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\\/~`]/.test(pwd),
    };
  }, [registerPassword]);

  const isPasswordValid = Object.values(passwordChecks).every(Boolean);
  const passwordsMatch = registerPassword === registerConfirmPassword && registerConfirmPassword.length > 0;

  useEffect(() => {
    if (user) {
      setLocation("/");
    }
  }, [user, setLocation]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    
    // Save or remove remembered username
    if (rememberMe) {
      localStorage.setItem("rememberedUsername", loginUsername);
      localStorage.setItem("rememberMe", "true");
    } else {
      localStorage.removeItem("rememberedUsername");
      localStorage.removeItem("rememberMe");
    }
    
    loginMutation.mutate(
      { username: loginUsername, password: loginPassword },
      {
        onError: () => {
          setLoginError("Kullanıcı adı veya şifre hatalı");
        },
      }
    );
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (registerPassword !== registerConfirmPassword) {
      toast({
        title: "Hata",
        description: "Şifreler eşleşmiyor",
        variant: "destructive",
      });
      return;
    }

    registerMutation.mutate({
      username: registerUsername,
      fullName: registerFullName,
      email: registerEmail,
      phone: registerPhone,
      password: registerPassword,
      confirmPassword: registerConfirmPassword,
      companyName: registerCompanyName || undefined,
      country: registerCountry,
      city: registerCity,
    });
  };

  if (user) {
    return null;
  }

  return (
    <div className="min-h-screen flex">
      {/* Sol taraf - Form */}
      <div className="flex-1 flex items-center justify-center p-8 bg-background">
        <div className="w-full max-w-md space-y-6">
          <div className="flex flex-col items-center mb-8">
            <img src={logoUrl} alt="ESKA Logo" className="h-[13.5rem] w-auto object-contain" />
            <p className="text-lg font-medium text-foreground mt-4">İnşaat Proje Yönetim Sistemi</p>
          </div>

          {!isRegistering ? (
            <Card>
              <CardContent className="pt-6">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="login-username">Kullanıcı Adı</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="login-username"
                        type="text"
                        placeholder="Kullanıcı adınızı girin"
                        className="pl-10"
                        value={loginUsername}
                        onChange={(e) => setLoginUsername(e.target.value)}
                        required
                        data-testid="input-login-username"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="login-password">Şifre</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="login-password"
                        type={showLoginPassword ? "text" : "password"}
                        placeholder="Şifrenizi girin"
                        className="pl-10 pr-12"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        required
                        data-testid="input-login-password"
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-1/2 -translate-y-1/2"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        data-testid="button-toggle-login-password"
                      >
                        {showLoginPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </button>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="remember-me"
                      checked={rememberMe}
                      onCheckedChange={(checked) => setRememberMe(checked === true)}
                      data-testid="checkbox-remember-me"
                    />
                    <Label 
                      htmlFor="remember-me" 
                      className="text-sm font-normal cursor-pointer"
                    >
                      Beni Hatırla
                    </Label>
                  </div>
                  
                  {loginError && (
                    <p className="text-sm text-destructive" data-testid="text-login-error">
                      {loginError}
                    </p>
                  )}
                  
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={loginMutation.isPending}
                    data-testid="button-login-submit"
                  >
                    {loginMutation.isPending ? "Giriş yapılıyor..." : "Giriş Yap"}
                  </Button>
                </form>
                
                <div className="mt-4 flex flex-col items-center gap-2">
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={() => setIsRegistering(true)}
                    data-testid="button-show-register"
                  >
                    Kayıt Ol
                  </Button>
                  
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button 
                        variant="ghost" 
                        className="text-sm text-muted-foreground hover:text-primary h-auto p-0 font-normal underline-offset-4 hover:underline"
                        data-testid="button-forgot-password"
                      >
                        Şifremi Unuttum?
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                          <Mail className="h-5 w-5" />
                          Şifre Sıfırlama
                        </DialogTitle>
                        <DialogDescription className="pt-4 space-y-4">
                          <p>
                            Şifrenizi sıfırlamak için sistem yöneticisi ile iletişime geçin.
                          </p>
                          <div className="bg-muted p-4 rounded-lg space-y-2">
                            <p className="font-medium text-foreground">İletişim Bilgileri:</p>
                            <p className="text-sm">E-posta: info@eskayapi.com</p>
                            <p className="text-sm">Telefon: +90 XXX XXX XX XX</p>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            E-posta ile otomatik şifre sıfırlama özelliği yakında eklenecektir.
                          </p>
                        </DialogDescription>
                      </DialogHeader>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Kayıt Ol</CardTitle>
                <CardDescription>
                  Yeni hesap oluşturmak için bilgilerinizi girin
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleRegister} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="register-username">
                      Kullanıcı Adı <span className="text-destructive">*</span>
                    </Label>
                    <div className="relative">
                      <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="register-username"
                        type="text"
                        placeholder="Kullanıcı adınızı belirleyin"
                        className={`pl-10 pr-10 ${usernameStatus.available === false ? 'border-destructive' : usernameStatus.available === true ? 'border-green-500' : ''}`}
                        value={registerUsername}
                        onChange={(e) => setRegisterUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, ''))}
                        required
                        minLength={3}
                        data-testid="input-register-username"
                      />
                      {registerUsername.length >= 3 && (
                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                          {usernameStatus.checking ? (
                            <div className="h-4 w-4 border-2 border-muted-foreground border-t-transparent rounded-full animate-spin" />
                          ) : usernameStatus.available === true ? (
                            <Check className="h-4 w-4 text-green-600" />
                          ) : usernameStatus.available === false ? (
                            <X className="h-4 w-4 text-destructive" />
                          ) : null}
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Harf, rakam ve alt çizgi kullanılabilir
                    </p>
                    {usernameStatus.available === false && usernameStatus.message && (
                      <div className="text-xs space-y-2">
                        <p className="text-destructive">{usernameStatus.message}</p>
                        {usernameStatus.suggestions.length > 0 && (
                          <div className="space-y-1">
                            <p className="text-muted-foreground">Önerilen kullanıcı adları:</p>
                            <div className="flex flex-wrap gap-1">
                              {usernameStatus.suggestions.map((suggestion) => (
                                <Button
                                  key={suggestion}
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-6 text-xs"
                                  onClick={() => setRegisterUsername(suggestion)}
                                  data-testid={`button-username-suggestion-${suggestion}`}
                                >
                                  {suggestion}
                                </Button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                    {usernameStatus.available === true && (
                      <p className="text-xs text-green-600">{usernameStatus.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="register-fullname">
                      Ad Soyad <span className="text-destructive">*</span>
                    </Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="register-fullname"
                        type="text"
                        placeholder="Adınızı ve soyadınızı girin"
                        className="pl-10"
                        value={registerFullName}
                        onChange={(e) => setRegisterFullName(e.target.value)}
                        required
                        data-testid="input-register-fullname"
                      />
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="register-email">
                        E-Posta <span className="text-destructive">*</span>
                      </Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="register-email"
                          type="email"
                          placeholder="E-posta adresi"
                          className="pl-10"
                          value={registerEmail}
                          onChange={(e) => setRegisterEmail(e.target.value)}
                          required
                          data-testid="input-register-email"
                        />
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="register-phone">
                        Telefon <span className="text-destructive">*</span>
                      </Label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="register-phone"
                          type="tel"
                          placeholder="Telefon numarası"
                          className="pl-10"
                          value={registerPhone}
                          onChange={(e) => setRegisterPhone(e.target.value)}
                          required
                          minLength={10}
                          data-testid="input-register-phone"
                        />
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="register-password">
                      Şifre <span className="text-destructive">*</span>
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="register-password"
                        type={showRegisterPassword ? "text" : "password"}
                        placeholder="Şifrenizi girin"
                        className="pl-10 pr-12"
                        value={registerPassword}
                        onChange={(e) => setRegisterPassword(e.target.value)}
                        required
                        minLength={6}
                        data-testid="input-register-password"
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-1/2 -translate-y-1/2"
                        onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                        data-testid="button-toggle-register-password"
                      >
                        {showRegisterPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </button>
                    </div>
                    {registerPassword && (
                      <div className="text-xs space-y-1 mt-2 p-2 bg-muted/50 rounded-md">
                        <div className="flex items-center gap-1.5">
                          {passwordChecks.minLength ? <Check className="h-3 w-3 text-green-600" /> : <X className="h-3 w-3 text-destructive" />}
                          <span className={passwordChecks.minLength ? "text-green-600" : "text-muted-foreground"}>En az 6 karakter</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {passwordChecks.hasUppercase ? <Check className="h-3 w-3 text-green-600" /> : <X className="h-3 w-3 text-destructive" />}
                          <span className={passwordChecks.hasUppercase ? "text-green-600" : "text-muted-foreground"}>Büyük harf (A-Z)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {passwordChecks.hasLowercase ? <Check className="h-3 w-3 text-green-600" /> : <X className="h-3 w-3 text-destructive" />}
                          <span className={passwordChecks.hasLowercase ? "text-green-600" : "text-muted-foreground"}>Küçük harf (a-z)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {passwordChecks.hasNumber ? <Check className="h-3 w-3 text-green-600" /> : <X className="h-3 w-3 text-destructive" />}
                          <span className={passwordChecks.hasNumber ? "text-green-600" : "text-muted-foreground"}>Rakam (0-9)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {passwordChecks.hasSpecial ? <Check className="h-3 w-3 text-green-600" /> : <X className="h-3 w-3 text-destructive" />}
                          <span className={passwordChecks.hasSpecial ? "text-green-600" : "text-muted-foreground"}>Özel karakter (!@#$%...)</span>
                        </div>
                      </div>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="register-confirm-password">
                      Şifre (Tekrar) <span className="text-destructive">*</span>
                    </Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="register-confirm-password"
                        type={showRegisterConfirmPassword ? "text" : "password"}
                        placeholder="Şifrenizi tekrar girin"
                        className="pl-10 pr-12"
                        value={registerConfirmPassword}
                        onChange={(e) => setRegisterConfirmPassword(e.target.value)}
                        required
                        minLength={6}
                        data-testid="input-register-confirm-password"
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-1/2 -translate-y-1/2"
                        onClick={() => setShowRegisterConfirmPassword(!showRegisterConfirmPassword)}
                        data-testid="button-toggle-register-confirm-password"
                      >
                        {showRegisterConfirmPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </button>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="register-company">Firma Adı</Label>
                    <div className="relative">
                      <Building className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="register-company"
                        type="text"
                        placeholder="Firma adınızı girin (opsiyonel)"
                        className="pl-10"
                        value={registerCompanyName}
                        onChange={(e) => setRegisterCompanyName(e.target.value)}
                        data-testid="input-register-company"
                      />
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="register-country">
                        Ülke <span className="text-destructive">*</span>
                      </Label>
                      <Select 
                        value={registerCountry} 
                        onValueChange={setRegisterCountry}
                      >
                        <SelectTrigger data-testid="select-register-country">
                          <Globe className="h-4 w-4 text-muted-foreground mr-2" />
                          <SelectValue placeholder="Ülke seçin" />
                        </SelectTrigger>
                        <SelectContent className="max-h-[300px]">
                          {sortedCountries.map((country) => (
                            <SelectItem key={country.code} value={country.name}>
                              {country.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="register-city">
                        Şehir <span className="text-destructive">*</span>
                      </Label>
                      <Select 
                        value={registerCity} 
                        onValueChange={setRegisterCity}
                        disabled={!registerCountry}
                      >
                        <SelectTrigger data-testid="select-register-city">
                          <MapPin className="h-4 w-4 text-muted-foreground mr-2" />
                          <SelectValue placeholder={registerCountry ? "Şehir seçin" : "Önce ülke seçin"} />
                        </SelectTrigger>
                        <SelectContent className="max-h-[300px]">
                          {availableCities.map((city) => (
                            <SelectItem key={city} value={city}>
                              {city}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={registerMutation.isPending || !isPasswordValid || !passwordsMatch || usernameStatus.available === false || usernameStatus.checking}
                    data-testid="button-register-submit"
                  >
                    {registerMutation.isPending ? "Kayıt yapılıyor..." : "Kayıt Ol"}
                  </Button>
                  {registerConfirmPassword && !passwordsMatch && (
                    <p className="text-xs text-destructive text-center">Şifreler eşleşmiyor</p>
                  )}
                </form>
                
                <div className="mt-4 text-center">
                  <Button 
                    variant="ghost" 
                    className="text-sm text-muted-foreground hover:text-primary h-auto p-0 font-normal underline-offset-4 hover:underline"
                    onClick={() => {
                      setIsRegistering(false);
                      resetRegisterForm();
                    }}
                    data-testid="button-back-to-login"
                  >
                    Zaten hesabınız var mı? Giriş Yap
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Sağ taraf - Hero */}
      <div className="hidden lg:flex flex-1 bg-primary/5 items-center justify-center p-12">
        <div className="max-w-lg space-y-6 text-center">
          <div className="flex justify-center">
            <Building2 className="h-24 w-24 text-primary" />
          </div>
          <h2 className="text-4xl font-bold">İnşaat Projeleri Yönetimi</h2>
          <div className="space-y-4 text-muted-foreground">
            <p className="text-lg">
              Eska Yapı Mühendislik İnşaat için özel olarak tasarlanmış kapsamlı proje yönetim
              sistemi.
            </p>
            <ul className="space-y-2 text-left">
              <li className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-primary" />
                Proje takibi ve maliyet analizi
              </li>
              <li className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-primary" />
                Fatura ve gelir-gider yönetimi
              </li>
              <li className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-primary" />
                Şantiye defteri ve puantaj kayıtları
              </li>
              <li className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-primary" />
                Türk vergi sistemi entegrasyonu
              </li>
              <li className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-primary" />
                Mobil ve masaüstü erişim
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
