import { AlertCircle, Crown } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";

interface DemoLimitAlertProps {
  message: string;
  currentCount?: number;
  limit?: number;
  className?: string;
}

export function DemoLimitAlert({ message, currentCount, limit, className }: DemoLimitAlertProps) {
  const [, setLocation] = useLocation();

  return (
    <Alert variant="destructive" className={className}>
      <AlertCircle className="h-4 w-4" />
      <AlertTitle>Demo Sürümü Limiti</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <span>{message}</span>
        {currentCount !== undefined && limit !== undefined && (
          <span className="text-sm opacity-80">
            Kullanım: {currentCount} / {limit}
          </span>
        )}
        <Button 
          variant="default" 
          size="sm" 
          className="w-fit"
          onClick={() => setLocation("/pricing")}
          data-testid="button-upgrade-plan"
        >
          <Crown className="h-4 w-4 mr-2" />
          Planları İncele
        </Button>
      </AlertDescription>
    </Alert>
  );
}

export function handleDemoLimitError(error: any, toast: any) {
  if (error?.upgradeRequired) {
    toast({
      title: "Demo Limiti",
      description: error.message || "Demo sürümü limitine ulaştınız. Üyelik satın alarak tüm özelliklere erişebilirsiniz.",
      variant: "destructive",
    });
    return true;
  }
  return false;
}
