import { PortalNav } from "@/components/portal/PortalNav";

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-white">
      <PortalNav />
      {children}
      <footer className="border-t border-navy/10 mt-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 text-sm text-muted-ink">Story Studio by Whipsmart Media, storystudio.ie</div>
      </footer>
    </div>
  );
}
