import { LiveMap } from "@/components/admin/live-map";
import { PageHead } from "@/components/admin/page-head";
import { getHistoricalFloodEvents, getPilotAreaMapPoints } from "@/lib/data/queries/admin";

export default async function AdminMapPage() {
  const [points, events] = await Promise.all([getPilotAreaMapPoints(true), getHistoricalFloodEvents()]);
  return (
    <>
      <PageHead title="Map">Pilot wards coloured by their latest verdict. Grey areas are for reference and are not part of the pilot.</PageHead>
      <div className="isolate -mx-4 h-[calc(100svh-15rem)] min-h-[28rem] overflow-hidden border-y border-border sm:mx-0 sm:border-x"><LiveMap points={points} historicalEvents={events} /></div>
    </>
  );
}
