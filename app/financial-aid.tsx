import { NearbyPlacesView } from "@/components/NearbyPlacesView";

const FINANCIAL_AMENITIES: ("hospital" | "bank" | "atm")[] = ["bank", "atm"];

export default function FinancialAidScreen() {
  return (
    <NearbyPlacesView
      title="Financial Aid"
      subtitle="Nearby banks and ATMs sorted by Haversine distance"
      amenities={FINANCIAL_AMENITIES}
      emptyLabel="No banks or ATMs found within this radius. Try switching to 'No Filter'."
    />
  );
}
