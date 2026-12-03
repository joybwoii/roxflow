import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Save, Trash2, UserCheck } from 'lucide-react';
import { api } from '../lib/api';
import { Badge, Button, Card, Input, Label, Select } from '../components/ui';
import { ClientRecord, StaffMember } from '../types';

interface AssignmentRow {
  staffId: string;
  roleTitle: string;
  isPrimary: boolean;
}

export function ClientAssignmentsPage() {
  const queryClient = useQueryClient();
  const [selectedClientId, setSelectedClientId] = useState('');
  const [rows, setRows] = useState<AssignmentRow[]>([]);

  const { data: clients = [] } = useQuery({
    queryKey: ['clients-dropdown'],
    queryFn: async () => (await api.get('/clients')).data.clients as ClientRecord[],
  });

  const { data: staffList = [] } = useQuery({
    queryKey: ['staff-list'],
    queryFn: async () => (await api.get('/users/staff')).data.staff as StaffMember[],
  });

  useEffect(() => {
    if (!selectedClientId && clients.length > 0) {
      setSelectedClientId(clients[0]._id);
    }
  }, [clients, selectedClientId]);

  const { data: assignmentsData, isLoading } = useQuery({
    queryKey: ['client-assignments', selectedClientId],
    enabled: Boolean(selectedClientId),
    queryFn: async () =>
      (await api.get(`/clients/${selectedClientId}/assignments`)).data.assignments,
  });

  useEffect(() => {
    if (assignmentsData) {
      setRows(
        assignmentsData.map((a: any) => ({
          staffId: a.staffId?._id || a.staffId,
          roleTitle: a.roleTitle || 'Account Manager',
          isPrimary: Boolean(a.isPrimary),
        }))
      );
    }
  }, [assignmentsData]);

  const saveMutation = useMutation({
    mutationFn: () =>
      api.put(`/clients/${selectedClientId}/assignments`, { assignments: rows }),
    onSuccess: () => {
      toast.success('Client assignments updated and synced');
      queryClient.invalidateQueries({ queryKey: ['client-assignments', selectedClientId] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to save assignments');
    },
  });

  const addRow = () => {
    if (staffList.length === 0) return;
    const unused = staffList.find((s) => !rows.some((r) => r.staffId === s._id));
    const target = unused || staffList[0];
    setRows((prev) => [
      ...prev,
      {
        staffId: target._id,
        roleTitle: prev.length === 0 ? 'Primary Account Manager' : 'Content Designer',
        isPrimary: prev.length === 0,
      },
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Client Assignments</h1>
          <p className="text-sm text-zinc-500">
            Assign Primary Account Managers, Content Designers, and Video Editors to each client.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <Select
            className="w-full sm:w-56"
            value={selectedClientId}
            onChange={(e) => setSelectedClientId(e.target.value)}
          >
            {clients.map((c) => (
              <option key={c._id} value={c._id}>
                {c.businessName}
              </option>
            ))}
          </Select>
          <Button variant="outline" onClick={addRow} disabled={!selectedClientId}>
            <Plus className="h-4 w-4" /> Assign Staff
          </Button>
          <Button
            variant="secondary"
            onClick={() => saveMutation.mutate()}
            disabled={!selectedClientId || saveMutation.isPending}
          >
            <Save className="h-4 w-4" /> Save Assignments
          </Button>
        </div>
      </div>

      <Card className="p-6 space-y-4">
        {isLoading ? (
          <div className="text-sm text-zinc-500">Loading assignments...</div>
        ) : rows.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <UserCheck className="h-7 w-7 text-zinc-400 mx-auto" />
            <div className="text-sm font-semibold text-zinc-800">No staff assigned yet</div>
            <p className="text-xs text-zinc-500">
              Click "Assign Staff" to grant staff access to this client workspace.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {rows.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end rounded-2xl border border-zinc-200/80 p-4 bg-zinc-50/40"
              >
                <div className="sm:col-span-4">
                  <Label>Staff Member</Label>
                  <Select
                    value={row.staffId}
                    onChange={(e) => {
                      const next = [...rows];
                      next[idx].staffId = e.target.value;
                      setRows(next);
                    }}
                  >
                    {staffList.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name} ({s.email})
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="sm:col-span-4">
                  <Label>Role on Account</Label>
                  <Input
                    value={row.roleTitle}
                    onChange={(e) => {
                      const next = [...rows];
                      next[idx].roleTitle = e.target.value;
                      setRows(next);
                    }}
                    placeholder="Primary Account Manager / Content Designer"
                  />
                </div>

                <div className="sm:col-span-3 flex items-center gap-2 pb-2">
                  <input
                    type="checkbox"
                    checked={row.isPrimary}
                    onChange={(e) => {
                      const next = rows.map((r, i) => ({
                        ...r,
                        isPrimary: i === idx ? e.target.checked : e.target.checked ? false : r.isPrimary,
                      }));
                      setRows(next);
                    }}
                  />
                  <span className="text-xs font-medium text-zinc-700">Primary Manager</span>
                  {row.isPrimary && <Badge variant="info">Primary</Badge>}
                </div>

                <div className="sm:col-span-1 text-right pb-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
