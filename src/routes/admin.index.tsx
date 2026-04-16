import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/app-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Download, Loader2, FileDown } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/")({
  component: AdminDashboard,
});

interface UserRow {
  user_id: string;
  full_name: string | null;
  email: string | null;
  project_name: string | null;
  drive_link: string | null;
  layout_style: string | null;
  communication_style: string | null;
}

interface InteractionRow {
  id: string;
  user_id: string;
  audience: string;
  status: string;
  created_at: string;
  user_email?: string | null;
  files: { id: string; filename: string; storage_path: string }[];
}

function AdminDashboard() {
  const { user, loading, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [interactions, setInteractions] = useState<InteractionRow[]>([]);
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) navigate({ to: "/admin/login" });
  }, [user, isAdmin, loading, navigate]);

  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      const { data: prefs } = await supabase
        .from("preferences")
        .select("user_id, project_name, drive_link, layout_style, communication_style");
      const { data: profs } = await supabase
        .from("profiles")
        .select("user_id, full_name, email");

      const profileById = new Map((profs ?? []).map((p) => [p.user_id, p]));
      const merged: UserRow[] = (prefs ?? []).map((p) => ({
        user_id: p.user_id,
        full_name: profileById.get(p.user_id)?.full_name ?? null,
        email: profileById.get(p.user_id)?.email ?? null,
        project_name: p.project_name,
        drive_link: p.drive_link,
        layout_style: p.layout_style,
        communication_style: p.communication_style,
      }));
      // include profiles without prefs
      (profs ?? []).forEach((p) => {
        if (!merged.some((m) => m.user_id === p.user_id)) {
          merged.push({
            user_id: p.user_id,
            full_name: p.full_name,
            email: p.email,
            project_name: null,
            drive_link: null,
            layout_style: null,
            communication_style: null,
          });
        }
      });
      setUsers(merged);

      const { data: ints } = await supabase
        .from("interactions")
        .select("id, user_id, audience, status, created_at")
        .order("created_at", { ascending: true });
      const { data: files } = await supabase
        .from("interaction_files")
        .select("id, interaction_id, filename, storage_path");

      const filesByInt = new Map<string, { id: string; filename: string; storage_path: string }[]>();
      (files ?? []).forEach((f) => {
        const arr = filesByInt.get(f.interaction_id) ?? [];
        arr.push({ id: f.id, filename: f.filename, storage_path: f.storage_path });
        filesByInt.set(f.interaction_id, arr);
      });

      const enriched: InteractionRow[] = (ints ?? []).map((it) => ({
        id: it.id,
        user_id: it.user_id,
        audience: it.audience,
        status: it.status,
        created_at: it.created_at,
        user_email: profileById.get(it.user_id)?.email ?? null,
        files: filesByInt.get(it.id) ?? [],
      }));
      setInteractions(enriched);
    })();
  }, [isAdmin]);

  const exportCsv = () => {
    const header = [
      "Nome",
      "E-mail",
      "Projeto",
      "Link Drive",
      "Estilo Layout",
      "Estilo Comunicação",
    ];
    const lines = users.map((u) =>
      [
        u.full_name ?? "",
        u.email ?? "",
        u.project_name ?? "",
        u.drive_link ?? "",
        u.layout_style ?? "",
        u.communication_style ?? "",
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gpa-tool-usuarios-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadFile = async (path: string, name: string) => {
    setDownloading(path);
    try {
      const { data, error } = await supabase.storage
        .from("generated-content")
        .createSignedUrl(path, 60);
      if (error) throw error;
      window.open(data.signedUrl, "_blank");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao baixar");
    } finally {
      setDownloading(null);
    }
    void name;
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="mb-6">
          <h1 className="text-3xl font-semibold tracking-tight">Painel administrativo</h1>
          <p className="mt-1 text-muted-foreground">
            Visão geral dos usuários e das gerações realizadas no GPA-Tool.
          </p>
        </div>

        <Tabs defaultValue="users">
          <TabsList>
            <TabsTrigger value="users">Usuários ({users.length})</TabsTrigger>
            <TabsTrigger value="interactions">Interações ({interactions.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="users">
            <Card className="p-4">
              <div className="mb-3 flex justify-end">
                <Button onClick={exportCsv} variant="outline" size="sm">
                  <FileDown className="h-4 w-4" />
                  Exportar CSV / Excel
                </Button>
              </div>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>E-mail</TableHead>
                      <TableHead>Projeto</TableHead>
                      <TableHead>Drive</TableHead>
                      <TableHead>Layout</TableHead>
                      <TableHead>Comunicação</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.user_id}>
                        <TableCell>{u.full_name ?? "—"}</TableCell>
                        <TableCell>{u.email ?? "—"}</TableCell>
                        <TableCell>{u.project_name ?? "—"}</TableCell>
                        <TableCell className="max-w-xs truncate">
                          {u.drive_link ? (
                            <a
                              href={u.drive_link}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary hover:underline"
                            >
                              {u.drive_link}
                            </a>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell>{u.layout_style ?? "—"}</TableCell>
                        <TableCell>{u.communication_style ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="interactions">
            <Card className="p-4">
              <div className="space-y-3">
                {interactions.map((it) => (
                  <div key={it.id} className="rounded-lg border border-border bg-card p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-medium">{it.user_email ?? it.user_id}</div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(it.created_at).toLocaleString("pt-BR")} · público:{" "}
                          {it.audience} · status: {it.status}
                        </div>
                      </div>
                    </div>
                    {it.files.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {it.files.map((f) => (
                          <Button
                            key={f.id}
                            size="sm"
                            variant="outline"
                            disabled={downloading === f.storage_path}
                            onClick={() => downloadFile(f.storage_path, f.filename)}
                          >
                            {downloading === f.storage_path ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Download className="h-3 w-3" />
                            )}
                            {f.filename}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {interactions.length === 0 && (
                  <p className="text-sm text-muted-foreground">Nenhuma interação ainda.</p>
                )}
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
