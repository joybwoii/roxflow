import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { toast } from 'sonner';
import { Eye, GripVertical, Plus, Save, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, uploadFile } from '../lib/api';
import { getMonthName, MONTHS } from '../lib/utils';
import { Badge, Button, Card, Input, Label, Modal, Select, Textarea } from '../components/ui';
import { ClientRecord, ContentType, FeedPlanItem } from '../types';

function SortableFeedTile({
  item,
  canEdit,
  onRemove,
  onPreview,
}: {
  item: FeedPlanItem;
  canEdit: boolean;
  onRemove: (id: string) => void;
  onPreview: (item: FeedPlanItem) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: item.itemId,
    disabled: !canEdit,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="group relative aspect-square overflow-hidden rounded-lg border border-slate-200 bg-slate-100"
    >
      <img
        src={item.thumbnailUrl}
        alt={item.title}
        className="h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/80 via-transparent to-transparent opacity-90 flex flex-col justify-between p-2.5">
        <div className="flex items-center justify-between">
          <Badge variant="info" className="text-[10px] px-2 py-0">
            {item.contentType}
          </Badge>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onPreview(item)}
              className="rounded bg-white/90 p-1 text-zinc-700 hover:bg-white cursor-pointer"
              title="Preview post"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
            {canEdit && (
              <>
                <button
                  type="button"
                  {...attributes}
                  {...listeners}
                  className="rounded bg-white/90 p-1 text-zinc-700 hover:bg-white cursor-grab"
                  title="Drag to reorder"
                >
                  <GripVertical className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(item.itemId)}
                  className="rounded bg-white/90 p-1 text-red-600 hover:bg-white cursor-pointer"
                  title="Remove from grid"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
        <div className="text-xs font-semibold text-white truncate">{item.title}</div>
      </div>
    </div>
  );
}

export function FeedPlannerPage() {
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
  const [items, setItems] = useState<FeedPlanItem[]>([]);
  const [dirty, setDirty] = useState(false);
  const [previewItem, setPreviewItem] = useState<FeedPlanItem | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const [newPost, setNewPost] = useState({
    title: '',
    contentType: 'STATIC' as ContentType,
    thumbnailUrl: '',
    caption: '',
  });

  const sensors = useSensors(useSensor(PointerSensor));

  const { data: clients = [] } = useQuery({
    queryKey: ['clients-dropdown'],
    enabled: !isClient,
    queryFn: async () => (await api.get('/clients')).data.clients as ClientRecord[],
  });

  useEffect(() => {
    if (!isClient && !selectedClientId && clients.length > 0) {
      setSelectedClientId(clients[0]._id);
    }
  }, [clients, isClient, selectedClientId]);

  const activeClientId = isClient ? user?.clientId || '' : selectedClientId;

  const { data: feedData } = useQuery({
    queryKey: ['feed-plan', activeClientId, year, month],
    enabled: Boolean(activeClientId),
    queryFn: async () => (await api.get(`/feed-plans/${activeClientId}/${year}/${month}`)).data.feedPlan,
  });

  useEffect(() => {
    setItems(feedData?.items || []);
    setDirty(false);
  }, [feedData]);

  const saveMutation = useMutation({
    mutationFn: (updatedItems: FeedPlanItem[]) =>
      api.put('/feed-plans', {
        clientId: activeClientId,
        month,
        year,
        items: updatedItems.map((it, idx) => ({ ...it, order: idx })),
      }),
    onSuccess: () => {
      toast.success('Feed layout saved');
      setDirty(false);
      queryClient.invalidateQueries({ queryKey: ['feed-plan', activeClientId, year, month] });
    },
    onError: () => toast.error('Failed to save feed layout'),
  });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setItems((prev) => {
      const oldIdx = prev.findIndex((i) => i.itemId === active.id);
      const newIdx = prev.findIndex((i) => i.itemId === over.id);
      return arrayMove(prev, oldIdx, newIdx);
    });
    setDirty(true);
  };

  const handleUploadThumb = async (file?: File) => {
    if (!file) return;
    try {
      const url = await uploadFile(file, 'feed-thumbnails');
      setNewPost((prev) => ({ ...prev, thumbnailUrl: url }));
      toast.success('Thumbnail uploaded');
    } catch {
      toast.error('Upload failed');
    }
  };

  const handleAddTile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPost.thumbnailUrl) {
      toast.error('Please upload a thumbnail or enter an image URL');
      return;
    }
    const created: FeedPlanItem = {
      itemId: `fp-${Date.now()}`,
      title: newPost.title,
      contentType: newPost.contentType,
      thumbnailUrl: newPost.thumbnailUrl,
      caption: newPost.caption,
      order: items.length,
    };
    setItems((prev) => [created, ...prev]);
    setDirty(true);
    setAddOpen(false);
    setNewPost({ title: '', contentType: 'STATIC', thumbnailUrl: '', caption: '' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isClient ? 'Instagram Feed Preview' : 'Visual Feed Planner'}
          </h1>
          <p className="text-sm text-slate-500">
            3-column Instagram grid preview for {getMonthName(month)} {year}. Planned posts remain
            separate from published status.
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
            {[2024, 2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
          {canEdit && (
            <>
              <Button variant="outline" onClick={() => setAddOpen(true)}>
                <Plus className="h-4 w-4" /> Add Post
              </Button>
              <Button
                variant={dirty ? 'secondary' : 'primary'}
                onClick={() => saveMutation.mutate(items)}
                disabled={saveMutation.isPending}
              >
                <Save className="h-4 w-4" /> {dirty ? 'Save Changes*' : 'Save Layout'}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* 3-Column Instagram Grid */}
      <Card className="p-6 max-w-3xl mx-auto">
        {items.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">
            No feed posts planned for {getMonthName(month)} {year}.
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={items.map((i) => i.itemId)} strategy={rectSortingStrategy}>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {items.map((item) => (
                  <SortableFeedTile
                    key={item.itemId}
                    item={item}
                    canEdit={canEdit}
                    onPreview={(it) => setPreviewItem(it)}
                    onRemove={(id) => {
                      setItems((prev) => prev.filter((x) => x.itemId !== id));
                      setDirty(true);
                    }}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </Card>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Planned Feed Post">
        <form onSubmit={handleAddTile} className="space-y-4">
          <div>
            <Label>Post Title *</Label>
            <Input
              required
              value={newPost.title}
              onChange={(e) => setNewPost({ ...newPost, title: e.target.value })}
            />
          </div>
          <div>
            <Label>Content Type</Label>
            <Select
              value={newPost.contentType}
              onChange={(e) =>
                setNewPost({ ...newPost, contentType: e.target.value as ContentType })
              }
            >
              <option value="STATIC">Static Post</option>
              <option value="CAROUSEL">Carousel</option>
              <option value="REEL">Reel</option>
              <option value="OTHER">Other</option>
            </Select>
          </div>
          <div>
            <Label>Upload Thumbnail Image *</Label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleUploadThumb(e.target.files?.[0])}
              className="text-xs text-slate-600 mb-2"
            />
            <Input
              value={newPost.thumbnailUrl}
              onChange={(e) => setNewPost({ ...newPost, thumbnailUrl: e.target.value })}
              placeholder="Or paste image URL"
            />
          </div>
          <div>
            <Label>Caption Notes</Label>
            <Textarea
              rows={2}
              value={newPost.caption}
              onChange={(e) => setNewPost({ ...newPost, caption: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add to Grid</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.title || 'Feed Preview'}
        maxWidth="max-w-md"
      >
        {previewItem && (
          <div className="space-y-3">
            <div className="aspect-square overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
              <img
                src={previewItem.thumbnailUrl}
                alt={previewItem.title}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex items-center justify-between">
              <Badge variant="info">{previewItem.contentType}</Badge>
              <span className="text-xs text-zinc-400">Planned Grid Preview</span>
            </div>
            {previewItem.caption && (
              <p className="text-sm text-zinc-700 whitespace-pre-wrap">{previewItem.caption}</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
