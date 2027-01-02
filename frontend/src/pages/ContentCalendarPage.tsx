import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import { toast } from 'sonner';
import { Copy, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, uploadFile } from '../lib/api';
import { formatDate, getMonthName, MONTHS } from '../lib/utils';
import { DocumentShareActions } from '../components/DocumentShareActions';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Label,
  Modal,
  Select,
  Textarea,
} from '../components/ui';
import { ClientRecord, ContentItem, ContentType, SpecialDay, StaffMember } from '../types';

export function ContentCalendarPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const now = new Date();

  const isClient = user?.role === 'CLIENT';
  const canEdit = user?.role === 'ADMIN' || user?.role === 'STAFF';

  const [selectedClientId, setSelectedClientId] = useState(
    isClient ? user?.clientId || '' : searchParams.get('clientId') || ''
  );
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [regionFilter, setRegionFilter] = useState<'ALL' | 'KERALA' | 'KARNATAKA' | 'TAMIL_NADU' | 'INDIA' | 'CUSTOM'>('ALL');

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ContentItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContentItem | null>(null);
  const [specialModalOpen, setSpecialModalOpen] = useState(false);

  const [itemForm, setItemForm] = useState({
    title: '',
    description: '',
    contentType: 'REEL' as ContentType,
    publishingDate: `${year}-${String(month).padStart(2, '0')}-15`,
    publishingTime: '18:00',
    caption: '',
    hashtags: '',
    creativeDirection: '',
    referenceImageUrl: '',
    finalCreativeUrl: '',
    assignedStaff: '',
    notes: '',
  });

  const [specialForm, setSpecialForm] = useState({
    title: '',
    date: `${year}-${String(month).padStart(2, '0')}-10`,
    category: 'BRAND_EVENT',
    description: '',
  });

  const { data: clients = [] } = useQuery({
    queryKey: ['clients-dropdown'],
    enabled: !isClient,
    queryFn: async () => (await api.get('/clients')).data.clients as ClientRecord[],
  });

  const { data: staffList = [] } = useQuery({
    queryKey: ['staff-list'],
    enabled: canEdit,
    queryFn: async () => (await api.get('/users/staff')).data.staff as StaffMember[],
  });

  useEffect(() => {
    if (!isClient && !selectedClientId && clients.length > 0) {
      setSelectedClientId(clients[0]._id);
    }
  }, [clients, isClient, selectedClientId]);

  const activeClientId = isClient ? user?.clientId || '' : selectedClientId;

  const { data: calData } = useQuery({
    queryKey: ['calendar', activeClientId, year, month, typeFilter, statusFilter],
    enabled: Boolean(activeClientId),
    queryFn: async () => {
      const res = await api.get(`/calendars/${activeClientId}/${year}/${month}`, {
        params: {
          contentType: typeFilter || undefined,
          publishingStatus: statusFilter || undefined,
        },
      });
      return res.data as {
        items: ContentItem[];
        specialDays: SpecialDay[];
        metrics: { totalDeliverables: number; postedCount: number; pendingCount: number; completionPercentage: number };
      };
    },
  });

  const saveItemMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        ...itemForm,
        assignedStaff: itemForm.assignedStaff || undefined,
      };
      if (editingItem) {
        return api.patch(`/calendars/items/${editingItem._id}`, payload);
      }
      return api.post('/calendars/items', {
        ...payload,
        clientId: activeClientId,
        month,
        year,
      });
    },
    onSuccess: () => {
      toast.success(editingItem ? 'Content entry updated' : 'Content entry added');
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
      queryClient.invalidateQueries({ queryKey: ['tracker'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['staff-overview'] });
      queryClient.invalidateQueries({ queryKey: ['client-metrics'] });
      queryClient.invalidateQueries({ queryKey: ['client-detail-metrics'] });
      queryClient.invalidateQueries({ queryKey: ['client-calendar-summary'] });
      setItemModalOpen(false);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to save content entry');
    },
  });

  const duplicateItemMutation = useMutation({
    mutationFn: (id: string) => api.post(`/calendars/items/${id}/duplicate`),
    onSuccess: () => {
      toast.success('Content entry duplicated');
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
      queryClient.invalidateQueries({ queryKey: ['tracker'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['staff-overview'] });
      queryClient.invalidateQueries({ queryKey: ['client-metrics'] });
      setItemModalOpen(false);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to duplicate entry');
    },
  });

  const rescheduleMutation = useMutation({
    mutationFn: ({ id, publishingDate }: { id: string; publishingDate: string }) =>
      api.patch(`/calendars/items/${id}`, { publishingDate }),
    onSuccess: () => {
      toast.success('Publishing date updated');
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
      queryClient.invalidateQueries({ queryKey: ['tracker'] });
    },
    onError: () => {
      toast.error('Failed to reschedule item');
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/calendars/items/${id}`),
    onSuccess: () => {
      toast.success('Content entry deleted');
      queryClient.invalidateQueries({ queryKey: ['calendar', activeClientId, year, month] });
      queryClient.invalidateQueries({ queryKey: ['tracker'] });
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      queryClient.invalidateQueries({ queryKey: ['staff-overview'] });
      queryClient.invalidateQueries({ queryKey: ['client-metrics'] });
      queryClient.invalidateQueries({ queryKey: ['client-detail-metrics'] });
      queryClient.invalidateQueries({ queryKey: ['client-calendar-summary'] });
      setDeleteTarget(null);
      setItemModalOpen(false);
    },
  });

  const saveSpecialDayMutation = useMutation({
    mutationFn: () =>
      api.post('/calendars/special-days', {
        ...specialForm,
        clientId: activeClientId,
      }),
    onSuccess: () => {
      toast.success('Special day added to calendar');
      queryClient.invalidateQueries({ queryKey: ['calendar', activeClientId, year, month] });
      setSpecialModalOpen(false);
    },
  });

  const deleteSpecialDayMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/calendars/special-days/${id}`),
    onSuccess: () => {
      toast.success('Special day removed');
      queryClient.invalidateQueries({ queryKey: ['calendar', activeClientId, year, month] });
    },
  });

  const handleFileUpload = async (
    file: File | undefined,
    field: 'referenceImageUrl' | 'finalCreativeUrl'
  ) => {
    if (!file) return;
    try {
      const url = await uploadFile(file, 'creatives');
      setItemForm((prev) => ({ ...prev, [field]: url }));
      toast.success('File uploaded');
    } catch {
      toast.error('File upload failed');
    }
  };

  const openCreateItem = (dateStr?: string) => {
    setEditingItem(null);
    setItemForm({
      title: '',
      description: '',
      contentType: 'REEL',
      publishingDate: dateStr || `${year}-${String(month).padStart(2, '0')}-15`,
      publishingTime: '18:00',
      caption: '',
      hashtags: '',
      creativeDirection: '',
      referenceImageUrl: '',
      finalCreativeUrl: '',
      assignedStaff: '',
      notes: '',
    });
    setItemModalOpen(true);
  };

  const openEditItem = (item: ContentItem) => {
    setEditingItem(item);
    setItemForm({
      title: item.title,
      description: item.description || '',
      contentType: item.contentType,
      publishingDate: item.publishingDate.slice(0, 10),
      publishingTime: item.publishingTime || '18:00',
      caption: item.caption || '',
      hashtags: item.hashtags || '',
      creativeDirection: item.creativeDirection || '',
      referenceImageUrl: item.referenceImageUrl || '',
      finalCreativeUrl: item.finalCreativeUrl || '',
      assignedStaff: item.assignedStaff?._id || '',
      notes: item.notes || '',
    });
    setItemModalOpen(true);
  };

  const items = calData?.items || [];
  const allSpecialDays = calData?.specialDays || [];

  const specialDays = allSpecialDays.filter((sd) => {
    if (regionFilter === 'ALL') return true;
    if (regionFilter === 'CUSTOM') return !sd.isPreset;
    return sd.region === regionFilter;
  });

  const regionColor = (sd: SpecialDay) => {
    if (!sd.isPreset) return { bg: '#e11d48', border: '#be123c', label: 'Custom', pill: 'bg-rose-50 border-rose-200 text-rose-900' };
    switch (sd.region) {
      case 'KERALA':
        return { bg: '#059669', border: '#047857', label: 'Kerala', pill: 'bg-emerald-50 border-emerald-200 text-emerald-900' };
      case 'KARNATAKA':
        return { bg: '#d97706', border: '#b45309', label: 'Karnataka', pill: 'bg-amber-50 border-amber-200 text-amber-900' };
      case 'TAMIL_NADU':
        return { bg: '#7c3aed', border: '#6d28d9', label: 'Tamil Nadu', pill: 'bg-violet-50 border-violet-200 text-violet-900' };
      default:
        return { bg: '#2563eb', border: '#1d4ed8', label: 'India', pill: 'bg-blue-50 border-blue-200 text-blue-900' };
    }
  };

  const calendarEvents = [
    ...items.map((item) => ({
      id: `item-${item._id}`,
      title: `[${item.contentType}] ${item.title}`,
      start: item.publishingDate.slice(0, 10),
      backgroundColor: item.publishingStatus === 'POSTED' ? '#16a34a' : '#111111',
      borderColor: item.publishingStatus === 'POSTED' ? '#15803d' : '#111111',
      editable: canEdit,
      extendedProps: { kind: 'item', item },
    })),
    ...specialDays.map((sd) => {
      const rc = regionColor(sd);
      return {
        id: `sd-${sd._id}`,
        title: `★ ${sd.title}`,
        start: sd.date.slice(0, 10),
        backgroundColor: rc.bg,
        borderColor: rc.border,
        editable: false,
        extendedProps: { kind: 'special', specialDay: sd },
      };
    }),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Monthly Content Calendar</h1>
          <p className="text-sm text-slate-500">
            Organise content schedules, special days, captions, and creative references.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {!isClient && (
            <Select
              className="w-full sm:w-48"
              value={activeClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
            >
              {clients.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.businessName}
                </option>
              ))}
            </Select>
          )}
          <Select className="flex-1 sm:flex-none sm:w-32" value={month} onChange={(e) => setMonth(Number(e.target.value))}>
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </Select>
          <Select className="w-24" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {[2024, 2025, 2026, 2027, 2028].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
          <DocumentShareActions
            clientId={activeClientId}
            documentType="CONTENT_CALENDAR"
            month={month}
            year={year}
            downloadPath={`/calendars/${activeClientId}/${year}/${month}/pdf`}
            downloadFilename={`ROXFLOW-Calendar-${year}-${String(month).padStart(2, '0')}.pdf`}
            canShare={canEdit}
          />
          {canEdit && (
            <>
              <Button variant="outline" onClick={() => setSpecialModalOpen(true)}>
                <Sparkles className="h-4 w-4" /> Special Day
              </Button>
              <Button onClick={() => openCreateItem()}>
                <Plus className="h-4 w-4" /> Add Content
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filters & Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select className="w-36" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">All Types</option>
            <option value="REEL">Reel</option>
            <option value="CAROUSEL">Carousel</option>
            <option value="STATIC">Static Post</option>
            <option value="STORY">Story</option>
            <option value="OTHER">Other</option>
          </Select>
          <Select
            className="w-36"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="POSTED">Posted</option>
            <option value="NOT_POSTED">Not Posted</option>
          </Select>
        </div>
        {calData?.metrics && (
          <div className="text-xs font-medium text-slate-600 flex items-center gap-4">
            <span>Target: <strong>{calData.metrics.totalDeliverables}</strong></span>
            <span className="text-emerald-700">Posted: <strong>{calData.metrics.postedCount}</strong></span>
            <span className="text-amber-700">Pending: <strong>{calData.metrics.pendingCount}</strong></span>
            <span className="text-rose-600 tabular-nums">Completion: <strong>{calData.metrics.completionPercentage}%</strong></span>
          </div>
        )}
      </div>

      {/* Special Days Strip */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-700">
            Special Days & Regional Festivals in {getMonthName(month)} {year}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'ALL', label: 'All' },
                { key: 'KERALA', label: 'Kerala' },
                { key: 'KARNATAKA', label: 'Karnataka' },
                { key: 'TAMIL_NADU', label: 'Tamil Nadu' },
                { key: 'INDIA', label: 'National' },
                { key: 'CUSTOM', label: 'Custom' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setRegionFilter(tab.key)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                  regionFilter === tab.key
                    ? 'bg-zinc-900 text-white border-zinc-900'
                    : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {specialDays.length === 0 ? (
          <div className="text-xs text-slate-500">
            No special days for this filter in {getMonthName(month)} {year}.
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {specialDays.map((sd) => {
              const rc = regionColor(sd);
              return (
                <div
                  key={sd._id}
                  title={sd.description || sd.title}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs ${rc.pill}`}
                >
                  <span className="font-semibold">{formatDate(sd.date)}:</span>
                  <span>{sd.title}</span>
                  <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold bg-white/70 border border-current/15">
                    {rc.label}
                  </span>
                  {canEdit && !sd.isPreset && (
                    <button
                      onClick={() => deleteSpecialDayMutation.mutate(sd._id)}
                      className="hover:text-red-600 cursor-pointer font-bold"
                      title="Remove custom special day"
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* FullCalendar View (Month / Week / List) */}
      <Card className="p-4">
        <FullCalendar
          key={`${year}-${month}`}
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          initialDate={`${year}-${String(month).padStart(2, '0')}-01`}
          headerToolbar={{
            left: 'prev,next today',
            center: 'title',
            right: 'dayGridMonth,timeGridWeek,listMonth',
          }}
          datesSet={(arg) => {
            const viewDate = arg.view.currentStart;
            const nextMonth = viewDate.getMonth() + 1;
            const nextYear = viewDate.getFullYear();
            if (arg.view.type === 'dayGridMonth' && (nextMonth !== month || nextYear !== year)) {
              setMonth(nextMonth);
              setYear(nextYear);
            }
          }}
          events={calendarEvents}
          editable={canEdit}
          eventDrop={(info) => {
            const props = info.event.extendedProps as { kind: string; item?: ContentItem };
            if (props.kind === 'item' && props.item && info.event.startStr) {
              rescheduleMutation.mutate({
                id: props.item._id,
                publishingDate: info.event.startStr.slice(0, 10),
              });
            } else {
              info.revert();
            }
          }}
          dateClick={(info) => {
            if (canEdit) openCreateItem(info.dateStr);
          }}
          eventClick={(info) => {
            const props = info.event.extendedProps as { kind: string; item?: ContentItem; specialDay?: SpecialDay };
            if (props.kind === 'item' && props.item) {
              openEditItem(props.item);
            } else if (props.kind === 'special' && props.specialDay) {
              const sd = props.specialDay;
              const tag = sd.region ? sd.region.replace('_', ' ') : 'Custom';
              toast.info(`${sd.title} (${tag})`, {
                description: sd.description || formatDate(sd.date),
              });
            }
          }}
          height="auto"
        />
      </Card>

      {/* Content Item Modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingItem ? (canEdit ? 'Edit Content Entry' : 'Content Details') : 'Add Content Entry'}
        maxWidth="max-w-2xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (canEdit) saveItemMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label>Content Title *</Label>
              <Input
                required
                disabled={!canEdit}
                value={itemForm.title}
                onChange={(e) => setItemForm({ ...itemForm, title: e.target.value })}
              />
            </div>
            <div>
              <Label>Content Type *</Label>
              <Select
                disabled={!canEdit}
                value={itemForm.contentType}
                onChange={(e) =>
                  setItemForm({ ...itemForm, contentType: e.target.value as ContentType })
                }
              >
                <option value="REEL">Reel</option>
                <option value="CAROUSEL">Carousel</option>
                <option value="STATIC">Static Post</option>
                <option value="STORY">Story</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Publishing Date *</Label>
                <Input
                  type="date"
                  required
                  disabled={!canEdit}
                  value={itemForm.publishingDate}
                  onChange={(e) => setItemForm({ ...itemForm, publishingDate: e.target.value })}
                />
              </div>
              <div>
                <Label>Time</Label>
                <Input
                  type="time"
                  disabled={!canEdit}
                  value={itemForm.publishingTime}
                  onChange={(e) => setItemForm({ ...itemForm, publishingTime: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div>
            <Label>Content Description / Brief</Label>
            <Textarea
              rows={2}
              disabled={!canEdit}
              value={itemForm.description}
              onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
            />
          </div>

          <div>
            <Label>Caption</Label>
            <Textarea
              rows={2}
              disabled={!canEdit}
              value={itemForm.caption}
              onChange={(e) => setItemForm({ ...itemForm, caption: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Hashtags</Label>
              <Input
                disabled={!canEdit}
                value={itemForm.hashtags}
                onChange={(e) => setItemForm({ ...itemForm, hashtags: e.target.value })}
                placeholder="#skincare #organic"
              />
            </div>
            <div>
              <Label>Creative Direction</Label>
              <Input
                disabled={!canEdit}
                value={itemForm.creativeDirection}
                onChange={(e) => setItemForm({ ...itemForm, creativeDirection: e.target.value })}
              />
            </div>
            {canEdit && (
              <div className="sm:col-span-2">
                <Label>Assigned Staff</Label>
                <Select
                  value={itemForm.assignedStaff}
                  onChange={(e) => setItemForm({ ...itemForm, assignedStaff: e.target.value })}
                >
                  <option value="">Default (Current User)</option>
                  {staffList.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Reference Image / Creative</Label>
              {canEdit && (
                <input
                  type="file"
                  accept="image/*,video/*,.pdf"
                  onChange={(e) => handleFileUpload(e.target.files?.[0], 'referenceImageUrl')}
                  className="text-xs text-slate-600"
                />
              )}
              {itemForm.referenceImageUrl && (
                <div className="mt-1 text-xs text-blue-600 truncate">
                  Uploaded: {itemForm.referenceImageUrl}
                </div>
              )}
            </div>
            <div>
              <Label>Final Creative File</Label>
              {canEdit && (
                <input
                  type="file"
                  accept="image/*,video/*,.pdf"
                  onChange={(e) => handleFileUpload(e.target.files?.[0], 'finalCreativeUrl')}
                  className="text-xs text-slate-600"
                />
              )}
              {itemForm.finalCreativeUrl && (
                <div className="mt-1 text-xs text-emerald-600 truncate">
                  Uploaded: {itemForm.finalCreativeUrl}
                </div>
              )}
            </div>
          </div>

          {editingItem && (
            <div className="flex items-center gap-3 pt-2 border-t border-slate-100 text-xs">
              <span className="text-slate-500">Publishing Status:</span>
              <Badge variant={editingItem.publishingStatus === 'POSTED' ? 'success' : 'warning'}>
                {editingItem.publishingStatus}
              </Badge>
              {editingItem.publishedUrl && (
                <a
                  href={editingItem.publishedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  View Published Post ↗
                </a>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {canEdit && editingItem ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => setDeleteTarget(editingItem)}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={duplicateItemMutation.isPending}
                  onClick={() => duplicateItemMutation.mutate(editingItem._id)}
                >
                  <Copy className="h-3.5 w-3.5" /> Duplicate
                </Button>
              </div>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setItemModalOpen(false)}>
                Close
              </Button>
              {canEdit && (
                <Button type="submit" disabled={saveItemMutation.isPending}>
                  {saveItemMutation.isPending ? 'Saving...' : 'Save Entry'}
                </Button>
              )}
            </div>
          </div>
        </form>
      </Modal>

      {/* Special Day Modal */}
      <Modal
        open={specialModalOpen}
        onClose={() => setSpecialModalOpen(false)}
        title="Add Special Day"
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSpecialDayMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <Label>Event / Occasion Title *</Label>
            <Input
              required
              value={specialForm.title}
              onChange={(e) => setSpecialForm({ ...specialForm, title: e.target.value })}
              placeholder="e.g. Brand Anniversary"
            />
          </div>
          <div>
            <Label>Date *</Label>
            <Input
              type="date"
              required
              value={specialForm.date}
              onChange={(e) => setSpecialForm({ ...specialForm, date: e.target.value })}
            />
          </div>
          <div>
            <Label>Category</Label>
            <Select
              value={specialForm.category}
              onChange={(e) => setSpecialForm({ ...specialForm, category: e.target.value })}
            >
              <option value="FESTIVAL">Festival</option>
              <option value="HOLIDAY">National Holiday</option>
              <option value="ANNIVERSARY">Client Anniversary</option>
              <option value="CAMPAIGN">Campaign Date</option>
              <option value="BRAND_EVENT">Brand Event</option>
              <option value="BUSINESS_DATE">Important Business Date</option>
            </Select>
          </div>
          <div>
            <Label>Description</Label>
            <Textarea
              rows={2}
              value={specialForm.description}
              onChange={(e) => setSpecialForm({ ...specialForm, description: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSpecialModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveSpecialDayMutation.isPending}>
              Add Special Day
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteItemMutation.mutate(deleteTarget._id)}
        title="Delete Content Entry"
        description={`Delete "${deleteTarget?.title}"? This will update monthly content counts.`}
        confirmLabel="Delete"
        loading={deleteItemMutation.isPending}
      />
    </div>
  );
}
