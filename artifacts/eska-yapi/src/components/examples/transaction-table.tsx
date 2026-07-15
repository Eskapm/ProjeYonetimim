import { TransactionTable } from '../transaction-table';
import type { TransactionWithProject } from '@shared/schema';

const mockTransactions = [
  {
    id: "1",
    date: "2024-01-15",
    projectId: "proj-1",
    projectName: "Ataşehir Konut Projesi",
    type: "Gider",
    amount: "125000",
    isGrubu: "Kaba İmalat",
    rayicGrubu: "Malzeme",
    description: "Beton ve demir malzeme alımı",
    invoiceNumber: null,
    subcontractorId: null,
    progressPaymentId: null,
    incomeKind: null,
    expenseKind: null,
    paymentMethod: null,
    checkDueDate: null,
    receiptNumber: null,
    customerId: null,
    linkedProgressPaymentId: null,
    createdAt: new Date(),
  },
] as unknown as TransactionWithProject[];

export default function TransactionTableExample() {
  return (
    <div className="p-6">
      <TransactionTable
        transactions={mockTransactions}
        onEdit={(transaction) => console.log('Edit transaction', transaction.id)}
        onDelete={(id) => console.log('Delete transaction', id)}
      />
    </div>
  );
}
