import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import { apiGetFile } from '@/api/client';

interface Props extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  path: string;
  alt: string;
}

/** Image from /files, which needs the auth header a plain <img> does not send. */
export default function AuthImage({ path, alt, className, ...props }: Props) {
  const [loaded, setLoaded] = useState<{ path: string; url: string | null } | null>(null);

  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    apiGetFile(path)
      .then(res => {
        if (cancelled) return;
        url = URL.createObjectURL(res.data);
        setLoaded({ path, url });
      })
      .catch(() => { if (!cancelled) setLoaded({ path, url: null }); });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [path]);

  if (loaded?.path !== path) return <div className={`${className ?? ''} animate-pulse bg-surface-secondary`} />;
  if (!loaded.url) return <div className={`${className ?? ''} p-3 text-xs text-slate-400`}>Could not load {alt}</div>;
  return <img src={loaded.url} alt={alt} className={className} {...props} />;
}
