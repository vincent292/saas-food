"use client";

import { WorkspaceDialog } from "@/components/ui/WorkspaceDialog";
import { Download, Edit3, Plus, Save, Trash2, X } from "lucide-react";
import QRCode from "qrcode";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createTableAction, deleteTableAction, rotateTableQrAction, updateTableAction } from "@/app/admin/actions";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils/cn";
import { publicRestaurantPath } from "@/lib/utils/public-routes";
import type { RestaurantTable } from "@/types/order.types";
import type { Restaurant } from "@/types/restaurant.types";

type TableStatusMessage = {
  created?: string;
  updated?: string;
  deleted?: string;
  error?: string;
};

function tableUrl(origin: string, restaurantSlug: string, tableCode: string, key?: string) {
  if (!key) return "";
  const baseUrl = origin || "";
  return `${baseUrl}${publicRestaurantPath(restaurantSlug, `mesa/${encodeURIComponent(tableCode)}`)}?acceso=${encodeURIComponent(key)}`;
}

function subscribeToOrigin() {
  return () => undefined;
}

function getBrowserOrigin() {
  return window.location.origin;
}

function getServerOrigin() {
  return "";
}

export function TableManagementClient({
  restaurant,
  tables,
  tableQrKeys,
  status,
}: {
  restaurant: Restaurant;
  tables: RestaurantTable[];
  tableQrKeys: Record<string, string>;
  status: TableStatusMessage;
}) {
  const origin = useSyncExternalStore(subscribeToOrigin, getBrowserOrigin, getServerOrigin);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingTable, setEditingTable] = useState<RestaurantTable | null>(null);

  const activeTables = useMemo(() => tables.filter((table) => table.isActive), [tables]);

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Mesas</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-[-0.025em] text-[var(--text)]">QR por mesa</h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">Cada mesa tiene una URL pública única para que los clientes hagan pedidos desde su celular.</p>
        </div>
        <Button className="w-full sm:w-auto" onClick={() => setCreateOpen(true)} type="button">
          <Plus className="h-4 w-4" />
          Nueva mesa
        </Button>
      </section>

      <StatusBanners status={status} />

      {activeTables.length ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {activeTables.map((table) => {
            const url = tableUrl(origin, restaurant.slug, table.code, tableQrKeys[table.id]);
            return (
              <article className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-card)] transition hover:border-[var(--color-border-strong)]" key={table.id}>
                <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
                  <div className="overflow-hidden rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--color-surface)] p-2">
                    {url ? <QrPreview label={`QR para ${table.name}`} url={url} /> : null}
                  </div>
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-success-soft)] px-2 py-0.5 text-xs font-medium text-[var(--color-success-strong)]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-success)]" />
                      Activa
                    </span>
                    <h2 className="mt-2 truncate text-base font-semibold text-[var(--text)]">{table.name}</h2>
                    <p className="font-mono text-xs text-[var(--muted)]">{table.code}</p>
                    {url ? (
                      <a className="mt-2 inline-block text-xs font-medium text-[var(--primary)] underline underline-offset-4 hover:text-[var(--primary-dark)]" href={url} rel="noreferrer" target="_blank">
                        Abrir menú de mesa
                      </a>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button className={buttonClasses("primary", "w-full", "sm")} disabled={!url} onClick={() => downloadQr(url, table.code)} type="button">
                    <Download className="h-3.5 w-3.5" />
                    Descargar QR
                  </button>
                  <Button className="w-full" onClick={() => setEditingTable(table)} size="sm" type="button" variant="secondary">
                    <Edit3 className="h-3.5 w-3.5" />
                    Editar
                  </Button>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-2">
                  {url ? (
                    <form action={rotateTableQrAction} onSubmit={event => {
                      if (!window.confirm("El QR anterior dejará de funcionar para los clientes. ¿Generar uno nuevo?")) event.preventDefault();
                    }}>
                      <input name="restaurantId" type="hidden" value={restaurant.id} />
                      <input name="tableId" type="hidden" value={table.id} />
                      <Button className="w-full" size="sm" type="submit" variant="ghost">Renovar QR</Button>
                    </form>
                  ) : <span />}

                  <form action={deleteTableAction}>
                    <input name="restaurantId" type="hidden" value={restaurant.id} />
                    <input name="tableId" type="hidden" value={table.id} />
                    <Button className="w-full text-[var(--color-danger-strong)] hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger-strong)]" size="sm" type="submit" variant="ghost">
                      <Trash2 className="h-3.5 w-3.5" />
                      Eliminar
                    </Button>
                  </form>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <EmptyState title="Todavía no hay mesas" description="Crea la primera mesa y se generará su QR automáticamente." />
      )}

      {createOpen ? (
        <TableModal eyebrow="Crear" title="Nueva mesa" onClose={() => setCreateOpen(false)}>
          <TableForm action={createTableAction} restaurantId={restaurant.id} onCancel={() => setCreateOpen(false)} />
        </TableModal>
      ) : null}

      {editingTable ? (
        <TableModal eyebrow="Editar" title={editingTable.name} onClose={() => setEditingTable(null)}>
          <TableForm action={updateTableAction} restaurantId={restaurant.id} table={editingTable} onCancel={() => setEditingTable(null)} />
        </TableModal>
      ) : null}
    </div>
  );
}

function StatusBanners({ status }: { status: TableStatusMessage }) {
  return (
    <div className="space-y-2">
      {status.created ? <div role="status" className="workspace-inline-feedback rounded-2xl bg-[var(--color-success-soft)] p-3 text-sm font-semibold text-[var(--color-success-strong)]">Mesa creada.</div> : null}
      {status.updated ? <div role="status" className="workspace-inline-feedback rounded-2xl bg-[var(--color-success-soft)] p-3 text-sm font-semibold text-[var(--color-success-strong)]">Mesa actualizada.</div> : null}
      {status.deleted ? <div role="status" className="workspace-inline-feedback rounded-2xl bg-[var(--color-success-soft)] p-3 text-sm font-semibold text-[var(--color-success-strong)]">Mesa eliminada del listado activo.</div> : null}
      {status.error ? <div role="alert" className="workspace-inline-feedback rounded-2xl bg-[var(--color-danger-soft)] p-3 text-sm font-semibold text-[var(--color-danger-strong)]">No se pudo guardar la mesa.</div> : null}
    </div>
  );
}

function TableModal({ eyebrow, title, children, onClose }: { eyebrow: string; title: string; children: ReactNode; onClose: () => void }) {
  return <WorkspaceDialog title={title} description={eyebrow} onClose={onClose}>{children}</WorkspaceDialog>;
}

function TableForm({
  restaurantId,
  table,
  action,
  onCancel,
}: {
  restaurantId: string;
  table?: RestaurantTable;
  action: (formData: FormData) => void | Promise<void>;
  onCancel: () => void;
}) {
  return (
    <form action={action} className="space-y-4">
      <input name="restaurantId" type="hidden" value={restaurantId} />
      {table ? <input name="tableId" type="hidden" value={table.id} /> : null}
      <label className="block text-sm font-black text-[var(--text)]">
        Nombre
        <Input className="mt-2" defaultValue={table?.name} name="name" placeholder="Mesa 01" required />
      </label>
      <label className="block text-sm font-black text-[var(--text)]">
        Código
        <Input className="mt-2 uppercase" defaultValue={table?.code} name="code" placeholder="MESA-01" required />
      </label>
      <label className="block text-sm font-black text-[var(--text)]">
        Capacidad
        <Input className="mt-2" defaultValue={table?.capacity ?? 4} min={1} name="capacity" type="number" />
      </label>
      <label className={cn("flex items-center justify-between rounded-2xl border border-[var(--border)] p-4 text-sm font-black text-[var(--text)]", !table && "hidden")}>
        Activa
        <input defaultChecked={table?.isActive ?? true} name="isActive" type="checkbox" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <button className={buttonClasses("secondary", "min-h-12")} type="button" onClick={onCancel}>
          <X className="h-4 w-4" />
          Cancelar
        </button>
        <Button className="min-h-12" type="submit">
          <Save className="h-4 w-4" />
          Aceptar
        </Button>
      </div>
    </form>
  );
}

async function downloadQr(url: string, tableCode: string) {
  try {
    const dataUrl = await QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 2, width: 720 });
    const anchor = document.createElement("a");
    anchor.href = dataUrl;
    anchor.download = `qr-${tableCode.toLowerCase()}.png`;
    anchor.click();
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

function QrPreview({ label, url }: { label: string; url: string }) {
  const [dataUrl, setDataUrl] = useState("");

  useEffect(() => {
    let isMounted = true;
    QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 2, width: 280 })
      .then((nextDataUrl) => {
        if (isMounted) {
          setDataUrl(nextDataUrl);
        }
      })
      .catch(() => {
        if (isMounted) {
          setDataUrl("");
        }
      });

    return () => {
      isMounted = false;
    };
  }, [url]);

  if (!dataUrl) {
    return <div className="grid aspect-square w-full place-items-center rounded-xl bg-[var(--surface)] text-xs font-black text-[var(--muted)]">QR</div>;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={label} className="aspect-square w-full rounded-xl bg-[var(--surface)] object-contain" src={dataUrl} />
  );
}
