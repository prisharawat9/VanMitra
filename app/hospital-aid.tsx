import { NearbyPlacesView } from "@/components/NearbyPlacesView";

const HOSPITAL_AMENITIES: ("hospital" | "bank" | "atm")[] = ["hospital"];

export default function HospitalAidScreen() {
  return (
    <NearbyPlacesView
      title="Hospital Aid"
      subtitle="Live nearby hospital discovery powered by OpenStreetMap & GPS"
      amenities={HOSPITAL_AMENITIES}
      emptyLabel="No hospitals found within this radius. Try switching to 'No Filter'."
      showEmergencyBanner
    />
  );
}
