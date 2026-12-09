import { adminGetCarriers } from "@/actions/admin";
import { CarriersAdmin } from "@/components/admin/CarriersAdmin";

export default async function AdminTransporteursPage() {
  const carriers = await adminGetCarriers();
  return <CarriersAdmin initialData={carriers} />;
}
