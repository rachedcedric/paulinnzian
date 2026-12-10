import { adminGetMarketing } from "@/actions/marketing";
import { MarketingAdmin } from "@/components/admin/MarketingAdmin";

export default async function AdminMarketingPage() {
  const data = await adminGetMarketing();
  return <MarketingAdmin data={data} />;
}
