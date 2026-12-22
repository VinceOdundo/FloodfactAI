import { PageHead } from "@/components/admin/page-head";
import { getDataSourceHealth } from "@/lib/data/queries/admin";
import { DataSourcesView } from "@/components/admin/data-sources-view";

export default async function DataSourcesPage() {
  const sources = await getDataSourceHealth();

  return (
    <div className="max-w-5xl">
      <PageHead title="Data sources">Sources marked sandbox have no real account connected yet. Their readings count for less in every verdict.</PageHead>
      <DataSourcesView initialSources={sources} />
    </div>
  );
}
