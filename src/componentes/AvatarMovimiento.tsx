import { Flame, Footprints, Moon, RefreshCw, Sparkles, Wind } from "lucide-react";

type CategoriaMovimiento =
  | "animal"
  | "piernas"
  | "torsion"
  | "estiramiento"
  | "movilidad"
  | "meditacion";

interface ConfiguracionCategoria {
  etiqueta: string;
  claseColor: string;
  trazo: string;
}

const CONFIG_CATEGORIA: Record<CategoriaMovimiento, ConfiguracionCategoria> = {
  animal: {
    etiqueta: "Animal Flow",
    claseColor: "avatar-animal",
    trazo: "#facc15",
  },
  piernas: {
    etiqueta: "Fuerza y Base",
    claseColor: "avatar-piernas",
    trazo: "#34d399",
  },
  torsion: {
    etiqueta: "Torsión y Flujo",
    claseColor: "avatar-torsion",
    trazo: "#38bdf8",
  },
  estiramiento: {
    etiqueta: "Flexibilidad",
    claseColor: "avatar-estiramiento",
    trazo: "#a78bfa",
  },
  movilidad: {
    etiqueta: "Movilidad",
    claseColor: "avatar-movilidad",
    trazo: "#2dd4bf",
  },
  meditacion: {
    etiqueta: "Meditación",
    claseColor: "avatar-meditacion",
    trazo: "#c084fc",
  },
};

export function detectarCategoriaMovimiento(nombre: string, instruccion: string): CategoriaMovimiento {
  const texto = `${nombre} ${instruccion}`.toLowerCase();

  if (/(savasana|meditaci|relajaci.*final)/.test(texto)) {
    return "meditacion";
  }
  if (/(bestia|beast|crab|animal|plancha|cuadru|lagarto|flexion.*pecho|lagartija|salto|mesa)/.test(texto)) {
    return "animal";
  }
  if (/(sentadilla|zancada|estocada|split|cossack|cuadriceps|gluteo)/.test(texto)) {
    return "piernas";
  }
  if (/(torsion|rotacion|giro|lateral|cadera)/.test(texto)) {
    return "torsion";
  }
  if (/(estiramiento|perro|camello|arco|mariposa|bote|arado|flexion|apertura|puente|pliegue)/.test(texto)) {
    return "estiramiento";
  }
  return "movilidad";
}

function SiluetaPose({ categoria, trazo }: { categoria: CategoriaMovimiento; trazo: string }) {
  if (categoria === "animal") {
    return (
      <svg viewBox="0 0 120 72" width="96" height="58" fill="none" aria-hidden="true">
        <circle cx="88" cy="22" r="7" stroke={trazo} strokeWidth="3" />
        <path
          d="M82 28 L56 34 L34 38 L24 56 M56 34 L46 56 M82 28 L86 56"
          stroke={trazo}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="16" y1="60" x2="104" y2="60" stroke="rgba(255,255,255,0.16)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (categoria === "piernas") {
    return (
      <svg viewBox="0 0 120 72" width="96" height="58" fill="none" aria-hidden="true">
        <circle cx="60" cy="14" r="7" stroke={trazo} strokeWidth="3" />
        <path
          d="M60 22 L60 38 M44 30 L76 30 M60 38 L42 46 L40 58 M60 38 L78 46 L82 58"
          stroke={trazo}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="22" y1="60" x2="98" y2="60" stroke="rgba(255,255,255,0.16)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (categoria === "torsion") {
    return (
      <svg viewBox="0 0 120 72" width="96" height="58" fill="none" aria-hidden="true">
        <circle cx="60" cy="14" r="7" stroke={trazo} strokeWidth="3" />
        <path
          d="M60 22 L60 44 M38 26 Q60 34 84 22 M60 44 L44 56 L78 56"
          stroke={trazo}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M36 42 A26 12 0 0 1 84 42" stroke={trazo} strokeOpacity="0.45" strokeWidth="2" strokeDasharray="4 4" />
      </svg>
    );
  }

  if (categoria === "estiramiento") {
    return (
      <svg viewBox="0 0 120 72" width="96" height="58" fill="none" aria-hidden="true">
        <circle cx="42" cy="36" r="6.5" stroke={trazo} strokeWidth="3" />
        <path
          d="M26 56 L48 32 L64 20 L86 56"
          stroke={trazo}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <line x1="18" y1="60" x2="102" y2="60" stroke="rgba(255,255,255,0.16)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (categoria === "meditacion") {
    return (
      <svg viewBox="0 0 120 72" width="96" height="58" fill="none" aria-hidden="true">
        <circle cx="60" cy="36" r="28" stroke={trazo} strokeOpacity="0.22" strokeWidth="1.5" strokeDasharray="3 4" />
        <circle cx="60" cy="36" r="20" stroke={trazo} strokeOpacity="0.34" strokeWidth="1.5" />
        <circle cx="60" cy="21" r="6" stroke={trazo} strokeWidth="2.8" />
        <path
          d="M60 28 L60 44 M44 42 Q60 32 76 42 M40 53 Q60 47 80 53 M40 53 Q50 58 60 54 Q70 58 80 53"
          stroke={trazo}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 120 72" width="96" height="58" fill="none" aria-hidden="true">
      <circle cx="60" cy="16" r="7" stroke={trazo} strokeWidth="3" />
      <path
        d="M60 24 L60 44 M40 34 Q60 24 80 34 M60 44 L48 58 M60 44 L72 58"
        stroke={trazo}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line x1="26" y1="60" x2="94" y2="60" stroke="rgba(255,255,255,0.16)" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function IconoCategoria({ categoria }: { categoria: CategoriaMovimiento }) {
  if (categoria === "animal") return <Flame size={13} />;
  if (categoria === "piernas") return <Footprints size={13} />;
  if (categoria === "torsion") return <RefreshCw size={13} />;
  if (categoria === "estiramiento") return <Sparkles size={13} />;
  if (categoria === "meditacion") return <Moon size={13} />;
  return <Wind size={13} />;
}

interface PropiedadesAvatar {
  nombre: string;
  instruccion: string;
}

export function AvatarMovimiento({ nombre, instruccion }: PropiedadesAvatar) {
  const categoria = detectarCategoriaMovimiento(nombre, instruccion);
  const config = CONFIG_CATEGORIA[categoria];

  return (
    <div className={`avatar-panel ${config.claseColor}`}>
      <SiluetaPose categoria={categoria} trazo={config.trazo} />
      <span className="avatar-etiqueta">
        <IconoCategoria categoria={categoria} />
        {config.etiqueta}
      </span>
    </div>
  );
}
