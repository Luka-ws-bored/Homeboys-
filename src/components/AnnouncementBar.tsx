import { useBag } from '../context/BagContext';

export function AnnouncementBar() {
  const { siteSettings } = useBag();

  return (
    <div className="bg-ink text-surface">
      <div className="mx-auto flex min-h-9 max-w-7xl items-center justify-center px-4 py-1.5">
        <p className="text-center text-[11px] uppercase tracking-[0.18em] leading-tight">
          {siteSettings.announcementText}
        </p>
      </div>
    </div>
  );
}
