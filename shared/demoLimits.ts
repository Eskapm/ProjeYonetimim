// Demo kullanıcıları için modül limitleri
export const DEMO_LIMITS = {
  projects: 1,
  customers: 1,
  subcontractors: 1,
  contracts: 1,
  hakedis: 1,
  tasks: 1,
  transactions: 10,
  invoices: 10,
  budgetItems: 5, // Proje başına
  siteDiaryEntries: 5, // Proje başına
  timesheets: 5, // Proje başına
  documents: 5,
  paymentPlans: 3,
} as const;

export type DemoLimitKey = keyof typeof DEMO_LIMITS;

export function getDemoLimit(key: DemoLimitKey): number {
  return DEMO_LIMITS[key];
}

export function isWithinDemoLimit(key: DemoLimitKey, currentCount: number): boolean {
  return currentCount < DEMO_LIMITS[key];
}

export function getDemoLimitMessage(key: DemoLimitKey): string {
  const limit = DEMO_LIMITS[key];
  const moduleNames: Record<DemoLimitKey, string> = {
    projects: "Proje",
    customers: "Müşteri",
    subcontractors: "Taşeron/Tedarikçi",
    contracts: "Sözleşme",
    hakedis: "Hakediş",
    tasks: "Görev",
    transactions: "Gelir/Gider",
    invoices: "Fatura",
    budgetItems: "Bütçe Kalemi",
    siteDiaryEntries: "Şantiye Günlüğü",
    timesheets: "Puantaj",
    documents: "Döküman",
    paymentPlans: "Ödeme Planı",
  };

  return `Demo sürümünde en fazla ${limit} adet ${moduleNames[key]} kaydı oluşturabilirsiniz. Daha fazlası için üyelik satın alın.`;
}
