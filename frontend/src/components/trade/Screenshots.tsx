import { useEffect, useState, type ChangeEvent } from 'react';
import { apiDeleteAttachment, apiListAttachments, apiUploadAttachments } from '@/api/client';
import AuthImage from '@/components/ui/AuthImage';
import { useConfirm } from '@/contexts/ConfirmContext';
import { useToast } from '@/contexts/ToastContext';
import { useEscapeKey } from '@/hooks/useEscapeKey';
import type { Attachment, UUID } from '@/types';

export default function Screenshots({ tradeId }: { tradeId: UUID }) {
  const [items, setItems] = useState<Attachment[]>([]);
  const [enlarged, setEnlarged] = useState<Attachment | null>(null);
  const [uploading, setUploading] = useState(false);
  const { showToast } = useToast();
  const { confirm } = useConfirm();

  useEscapeKey(enlarged ? () => setEnlarged(null) : null);

  useEffect(() => {
    apiListAttachments(tradeId)
      .then(res => setItems(res.data))
      .catch(() => showToast('Failed to load screenshots', 'error'));
  }, [tradeId, showToast]);

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    setUploading(true);
    try {
      const res = await apiUploadAttachments(tradeId, files);
      setItems(current => [...current, ...res.data]);
    } catch { showToast('Upload failed. Use JPG, PNG, WebP or GIF up to 5 MB.', 'error'); }
    finally { setUploading(false); }
  };

  const remove = async (item: Attachment) => {
    if (!await confirm({ title: 'Delete screenshot?', message: item.filename, confirmText: 'Delete', confirmVariant: 'danger' })) return;
    try {
      await apiDeleteAttachment(tradeId, item.id);
      setItems(current => current.filter(x => x.id !== item.id));
    } catch { showToast('Failed to delete screenshot', 'error'); }
  };

  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-100">Screenshots</h2>
        <label className="cursor-pointer rounded-md border border-border-primary px-2.5 py-1 text-[13px] text-slate-300 hover:bg-surface-secondary focus-within:border-slate-400">
          {uploading ? 'Uploading...' : 'Add'}
          <input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp,image/gif" multiple disabled={uploading} onChange={upload} />
        </label>
      </div>
      {items.length === 0 ? (
        <p className="text-[13px] text-slate-500">None yet.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {items.map(item => (
            <li key={item.id}>
              <button className="block w-full" aria-label={`Enlarge ${item.filename}`} onClick={() => setEnlarged(item)}>
                <AuthImage path={item.url} alt={item.filename} className="aspect-video w-full rounded-md border border-border-primary object-cover" />
              </button>
              <div className="mt-1 flex justify-between gap-2 text-xs text-slate-400">
                <span className="truncate">{item.filename}</span>
                <button className="hover:text-slate-100" onClick={() => remove(item)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {enlarged && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/90" role="dialog" aria-modal="true" aria-label={enlarged.filename} onClick={() => setEnlarged(null)}>
          <AuthImage path={enlarged.url} alt={enlarged.filename} className="max-h-[92vh] max-w-[94vw] object-contain" />
        </div>
      )}
    </section>
  );
}
