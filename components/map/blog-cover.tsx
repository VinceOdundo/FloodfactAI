import { MukuruMap } from "./mukuru-map";

const VIEWS = ["560 330 640 400", "820 420 480 300", "380 420 560 350", "1000 300 520 325", "700 560 440 275", "60 330 600 375"];

/** Each note opens on its own part of the Mukuru map. */
export function BlogCover({ index, className }: { index: number; className?: string }) {
  return <div className={className}><MukuruMap view={VIEWS[index % VIEWS.length]} tone={index % 2 ? "light" : "dark"} /></div>;
}
