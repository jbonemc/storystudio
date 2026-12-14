import { Download } from "lucide-react";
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
          <Download className="w-4 h-4" /> Download
        </span>
      </span>
    </a>
  );
}
