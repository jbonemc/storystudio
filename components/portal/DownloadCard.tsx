import { Download } from "lucide-react";
import type { EpisodeDownload } from "@/lib/episodes/data";

interface Props {
  download: EpisodeDownload;
}

export function DownloadCard({ download }: Props) {
  return (
    <a
      href={download.href}
      download={download.filename}
      className="flex items-start gap-4 rounded-lg border border-navy/15 bg-white p-5 transition-colors hover:border-navy"
    >
      <span className="ss-skew inline-flex items-center justify-center w-10 h-10 shrink-0 bg-navy">
        <span className="inline-flex [transform:skewX(11deg)]">
          <Download className="w-5 h-5 text-white" />
        </span>
      </span>
      <span>
        <span className="block font-head font-extrabold tracking-wide text-lg text-navy">{download.title}</span>
        <span className="block text-base text-navy mt-1 leading-relaxed">{download.description}</span>
      </span>
    </a>
  );
}
