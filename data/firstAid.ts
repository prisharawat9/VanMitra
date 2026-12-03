export type InjurySeverity = "Low" | "Moderate" | "Critical";

export interface FirstAidGuide {
  id: string;
  label: string;
  icon: string;
  defaultSeverity: InjurySeverity;
  stepsBySeverity: Record<InjurySeverity, string[]>;
  doNot: string[];
}

export const FIRST_AID_GUIDES: FirstAidGuide[] = [
  {
    id: "snakebite",
    label: "Snakebite",
    icon: "🐍",
    defaultSeverity: "Critical",
    stepsBySeverity: {
      Low: [
        "Move the person calmly away from the area and keep them still.",
        "Remove rings, watches, or tight clothing near the bite site.",
        "Monitor closely and transport to the nearest hospital immediately.",
      ],
      Moderate: [
        "Immobilize the bitten limb below heart level using a loose splint.",
        "Keep the person calm and lying still to slow venom spread.",
        "Mark the swelling edge with a pen and time; seek antivenom urgently.",
      ],
      Critical: [
        "Call emergency services (108 / 112) immediately and head to the nearest hospital.",
        "Keep the victim completely still; immobilize the affected limb.",
        "Monitor breathing and consciousness; be ready to start CPR if breathing stops.",
      ],
    },
    doNot: [
      "Do NOT cut the wound or try to suck out venom.",
      "Do NOT apply a tight tourniquet or ice.",
      "Do NOT give alcohol, caffeine, or painkillers before medical review.",
    ],
  },
  {
    id: "animal_attack",
    label: "Animal Attack / Trauma",
    icon: "🐗",
    defaultSeverity: "Critical",
    stepsBySeverity: {
      Low: [
        "Clean minor scratches thoroughly with clean water and mild soap.",
        "Apply antiseptic and cover with a sterile dressing.",
        "Schedule a tetanus and rabies evaluation at a clinic.",
      ],
      Moderate: [
        "Apply firm, direct pressure with a clean cloth to stop bleeding.",
        "Elevate the injured limb if no fracture is suspected.",
        "Visit the nearest hospital for wound suturing and rabies prophylaxis.",
      ],
      Critical: [
        "Call 108 / 112 immediately for emergency ambulance support.",
        "Apply continuous direct pressure over severe bleeding with sterile gauze or clean cloth.",
        "Keep the person warm, flat, and monitor airway and breathing until help arrives.",
      ],
    },
    doNot: [
      "Do NOT remove embedded objects from deep wounds.",
      "Do NOT apply mud, herbal pastes, or unsterile powders to open wounds.",
    ],
  },
  {
    id: "bleeding",
    label: "Deep Cut / Bleeding",
    icon: "🩹",
    defaultSeverity: "Moderate",
    stepsBySeverity: {
      Low: [
        "Rinse the cut under clean running water for 2–3 minutes.",
        "Pat dry and cover with a clean adhesive bandage.",
      ],
      Moderate: [
        "Press firmly on the wound with clean cloth for at least 10 minutes.",
        "If blood soaks through, add another pad on top without lifting the first.",
        "Seek medical care if edges gape or bleeding does not stop.",
      ],
      Critical: [
        "Apply strong, continuous direct pressure immediately and call 108 / 112.",
        "Lay the victim flat and raise legs slightly if signs of shock appear.",
        "Transport immediately to the nearest emergency hospital.",
      ],
    },
    doNot: [
      "Do NOT pull off blood-soaked cloth (layer fresh cloth over it).",
    ],
  },
  {
    id: "fracture",
    label: "Fracture / Fall",
    icon: "🦴",
    defaultSeverity: "Moderate",
    stepsBySeverity: {
      Low: [
        "Rest the injured joint and apply a wrapped cold pack for 15 minutes.",
        "Support with an elastic wrap without cutting off circulation.",
      ],
      Moderate: [
        "Immobilize the limb in the position found using a padded splint.",
        "Apply a cold pack wrapped in cloth to reduce swelling.",
        "Proceed to the nearest hospital for an X-ray.",
      ],
      Critical: [
        "Do NOT move the person if spine, neck, or hip injury is suspected—call 108 / 112.",
        "Cover any open fracture gently with a sterile dressing without pushing bone back.",
        "Keep the victim warm and still until paramedics arrive.",
      ],
    },
    doNot: [
      "Do NOT attempt to straighten or realign a deformed bone.",
      "Do NOT move someone with suspected neck or back trauma.",
    ],
  },
  {
    id: "heat_stroke",
    label: "Heat Stroke / Exhaustion",
    icon: "☀️",
    defaultSeverity: "Moderate",
    stepsBySeverity: {
      Low: [
        "Move to shade and sip cool water or oral rehydration solution (ORS).",
        "Loosen tight clothing and rest.",
      ],
      Moderate: [
        "Move to a cool shaded spot and elevate feet slightly.",
        "Sponge skin with cool water and fan continuously; hydrate with ORS.",
      ],
      Critical: [
        "Call 108 / 112 immediately if confused, fainting, or not sweating.",
        "Cool rapidly with wet towels on neck, armpits, and groin while awaiting ambulance.",
        "Do NOT force fluids if the person is unconscious or vomiting.",
      ],
    },
    doNot: [
      "Do NOT give fluids to an unconscious person.",
    ],
  },
];
