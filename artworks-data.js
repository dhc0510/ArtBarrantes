const ARTBARRANTES_ARTIST = {
  name: "Lorena Barrantes Elizondo",
  nationality: "Costa Rica",
  role: "Artista visual",
  bio: "Obra original en pintura, grabado y escultura desde una mirada expresiva, emocional y profundamente personal.",
  portrait: "imgs/Batman.jpg"
};

const ARTBARRANTES_CATEGORIES = [
  {
    id: 1,
    name: "Pinturas",
    slug: "pinturas",
    description: "Piezas originales de caracter expresivo, creadas para espacios que buscan presencia visual."
  }
];

const ARTBARRANTES_PRODUCTS = [
  {
    id: 1,
    category_id: 1,
    title: "Anastasia",
    slug: "anastasia",
    dimensions: "20x30",
    description: "Obra original de la coleccion Art.Barrantes. Una pieza intima y elegante, con una presencia serena que sostiene la mirada.",
    price_amount: 100,
    price_currency: "USD",
    main_image_url: "imgs/Anastasia.jpg",
    year: "2025",
    technique: "Pintura original",
    style: "Figurativo contemporaneo",
    collection: "Coleccion Art.Barrantes",
    availability: "Disponible",
    orientation: "Vertical",
    featured: true
  },
  {
    id: 2,
    category_id: 1,
    title: "Jugando sola",
    slug: "jugando-sola",
    dimensions: "18x30",
    description: "Obra original de la coleccion Art.Barrantes. Una escena de gesto sensible y narrativo, construida desde la pausa y la memoria.",
    price_amount: 80,
    price_currency: "USD",
    main_image_url: "imgs/Jugandosola.jpg",
    year: "2025",
    technique: "Pintura original",
    style: "Narrativo expresivo",
    collection: "Coleccion Art.Barrantes",
    availability: "Disponible",
    orientation: "Vertical",
    featured: false
  },
  {
    id: 3,
    category_id: 1,
    title: "Dualidad",
    slug: "dualidad",
    dimensions: "30x50",
    description: "Obra original de la coleccion Art.Barrantes. Contraste, tension y equilibrio conviven en una composicion de alta fuerza visual.",
    price_amount: 100,
    price_currency: "USD",
    main_image_url: "imgs/Dualidad.jpg",
    year: "2025",
    technique: "Pintura original",
    style: "Expresionismo simbolico",
    collection: "Coleccion Art.Barrantes",
    availability: "Disponible",
    orientation: "Horizontal",
    featured: true
  },
  {
    id: 4,
    category_id: 1,
    title: "Rescate",
    slug: "rescate",
    dimensions: "20x36",
    description: "Obra original de la coleccion Art.Barrantes. Una pieza de energia contenida, pensada como punto de tension dentro de la exposicion.",
    price_amount: 100,
    price_currency: "USD",
    main_image_url: "imgs/Rescate.jpg",
    year: "2025",
    technique: "Pintura original",
    style: "Gestual contemporaneo",
    collection: "Coleccion Art.Barrantes",
    availability: "Disponible",
    orientation: "Vertical",
    featured: false
  },
  {
    id: 5,
    category_id: 1,
    title: "El descanso",
    slug: "el-descanso",
    dimensions: "30x40",
    description: "Obra original de la coleccion Art.Barrantes. Una composicion contemplativa, con peso atmosferico y lectura pausada.",
    price_amount: 150,
    price_currency: "USD",
    main_image_url: "imgs/Eldescanso.jpg",
    year: "2025",
    technique: "Pintura original",
    style: "Contemplativo",
    collection: "Coleccion Art.Barrantes",
    availability: "Disponible",
    orientation: "Horizontal",
    featured: true
  }
].map((product) => {
  const category = ARTBARRANTES_CATEGORIES.find((item) => item.id === product.category_id);

  return {
    ...product,
    artist: ARTBARRANTES_ARTIST.name,
    category_name: category?.name || "Coleccion",
    category_slug: category?.slug || ""
  };
});

const ARTBARRANTES_EXHIBITION = {
  title: "Una coleccion para mirar despacio",
  subtitle: "Seleccion curatorial de obra original",
  description: "Cinco piezas reunidas como una exposicion breve: gesto, figura, memoria y pausa. Una galeria digital construida para que cada obra respire.",
  image: "imgs/mainBackgroundImg2.jpg"
};

const ARTBARRANTES_SCOPE = typeof window !== "undefined" ? window : globalThis;

ARTBARRANTES_SCOPE.ARTBARRANTES_ARTIST = ARTBARRANTES_ARTIST;
ARTBARRANTES_SCOPE.ARTBARRANTES_CATEGORIES = ARTBARRANTES_CATEGORIES;
ARTBARRANTES_SCOPE.ARTBARRANTES_PRODUCTS = ARTBARRANTES_PRODUCTS;
ARTBARRANTES_SCOPE.ARTBARRANTES_EXHIBITION = ARTBARRANTES_EXHIBITION;
