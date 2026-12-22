import { CreateAmbassadorForm } from "@/components/admin/create-ambassador-form";
import { PageHead } from "@/components/admin/page-head";
import { listActivePilotAreasForSelect, listAmbassadors } from "@/lib/data/queries/admin";

const TRAINING: Record<string, string> = { trained: "Trained", in_progress: "In training", not_started: "Not started" };

export default async function AmbassadorsPage() {
  const [people, wards] = await Promise.all([listAmbassadors(), listActivePilotAreasForSelect()]);
  const trained = people.filter((a) => a.trainingStatus === "trained").length;
  return (
    <>
      <PageHead title="Youth ambassadors">{trained} of {people.length} trained. They check reports on the ground and log water levels.</PageHead>
      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <ul className="self-start border-t border-foreground/25">
          {people.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-6 border-b border-border py-4">
              <div><p className="text-lg font-semibold">{a.fullName}</p><p className="text-foreground/75">{a.pilotAreaName}</p></div>
              <span className={a.trainingStatus === "trained" ? "font-semibold text-safe" : "text-foreground/80"}>{TRAINING[a.trainingStatus] ?? a.trainingStatus}</span>
            </li>
          ))}
          {people.length === 0 && <li className="py-6 text-foreground/75">Nobody yet. Add the first ambassador.</li>}
        </ul>
        <section>
          <h2 className="mb-3 text-xl font-semibold">Add an ambassador</h2>
          <CreateAmbassadorForm pilotAreas={wards} />
        </section>
      </div>
    </>
  );
}
