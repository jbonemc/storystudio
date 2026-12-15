import { Icon } from "@/components/portal/Icon";
import type { EpisodeDownload } from "@/lib/episodes/data";

interface Props {
  download: EpisodeDownload;
}

export function DownloadCard({ download }: Props) {
  return (
    <a href={download.href} download={download.filename} className="ss-card group flex flex-col px-6 pb-6 pt-8 sm:px-7 sm:pb-7 sm:pt-9">
      <span className="ss-title text-navy">{download.title}</span>
      <span className="text-base text-navy mt-2 leading-normal flex-1">{download.description}</span>
      <span className="pt-6">
        <span className="ss-link inline-flex items-center gap-1.5 text-base">
          <Icon name="download" className="w-6 h-6" /> Download
        </span>
      </span>
    </a>
  );
}
