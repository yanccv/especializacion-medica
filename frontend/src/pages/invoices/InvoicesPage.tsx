import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { invoicesService } from '@/services/invoices.service';
import { Invoice } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Plus } from 'lucide-react';
import { useToast } from '@/components/ui/toast';
import { InvoiceFormDialog } from './InvoiceFormDialog';
import { DisplayAmounts } from './DisplayAmounts';

export function InvoicesPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadInvoices();
  }, [search]);

  async function loadInvoices() {
    try {
      setLoading(true);
      const response = await invoicesService.list({ search, limit: 20 });
      setInvoices(response.invoices);
    } catch (error: any) {
      toast('Error', error.response?.data?.error || 'Error cargando facturas', 'destructive');
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-medical-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold text-gray-900">Facturación</h1>
          <p className="text-sm text-muted-foreground">Gestión de facturas electrónicas</p>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)}>
          <Plus size={18} className="mr-2" />
          Nueva factura
        </Button>
      </div>

      <div className="relative flex-1 md:w-96">
        <Search size={18} className="absolute left-3 top-3 text-muted-foreground" />
        <Input
          placeholder="Buscar por paciente o número de factura..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Número</TableHead>
              <TableHead>Paciente</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead>Moneda</TableHead>
              <TableHead>Monto</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                  No se encontraron facturas
                </TableCell>
              </TableRow>
            ) : (
              invoices.map((invoice) => (
                <TableRow key={invoice.id}>
                  <TableCell className="font-medium">{invoice.invoice_number}</TableCell>
                  <TableCell>{invoice.customer_name}</TableCell>
                  <TableCell>{formatDateTime(invoice.issue_date)}</TableCell>
                  <TableCell>
                    <Badge variant="secondary" size="sm">{invoice.currency}</Badge>
                  </TableCell>
                  <TableCell>
                    {formatCurrency(invoice.total, invoice.currency)}
                    <DisplayAmounts
                      amounts={invoice.display_amounts}
                      excludeCurrency={invoice.currency}
                      invoiceCurrency={invoice.currency}
                      compact
                    />
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        invoice.status === 'authorized' ? 'success' :
                        invoice.status === 'paid' ? 'secondary' :
                        invoice.status === 'partial' ? 'warning' :
                        invoice.status === 'annulled' ? 'destructive' :
                        'default'
                      }
                      size="sm"
                    >
                      {invoice.status.replace('_', ' ')}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Link to={`/dashboard/invoices/${invoice.id}`}>
                      <Button size="sm" variant="outline">
                        Ver detalle
                      </Button>
                    </Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <InvoiceFormDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onCreated={() => {
          setCreateDialogOpen(false);
          void loadInvoices();
        }}
      />
    </div>
  );
}