import { MEDIA_LABEL, parseMediaRef } from "@/lib/core/whatsapp-inbound";

/** Residents' own media. Plain elements on purpose: next/image would cache a private photo publicly. */
export function ReportAttachment({ mediaRef, src }: { mediaRef: string; src: string }) {
  const media = parseMediaRef(mediaRef);
  if (!media) return null;
  const label = MEDIA_LABEL[media.type];

  return (
    <figure className="mt-4 rounded-xl border border-border bg-surface-muted/40 p-3">
      {media.type === "image" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="Photo sent with this report" className="max-h-96 rounded-lg" />
      )}
      {media.type === "audio" && <audio controls preload="none" src={src} className="w-full" />}
      {media.type === "video" && <video controls preload="none" src={src} className="max-h-96 rounded-lg" />}
      <figcaption className="mt-2 text-xs text-foreground/60">
        {label} from WhatsApp.{" "}
        <a href={src} target="_blank" rel="noreferrer" className="font-semibold text-brand-600 hover:underline">
          Open in a new tab
        </a>
        . WhatsApp deletes attachments after a limited time, so review it promptly.
      </figcaption>
    </figure>
  );
}
