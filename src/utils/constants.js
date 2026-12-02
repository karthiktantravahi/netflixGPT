export const LOGO =
  "https://help.nflxext.com/helpcenter/OneTrust/oneTrust_production_2025-08-26/consent/87b6a5c0-0104-4e96-a291-092c11350111/0198e689-25fa-7d64-bb49-0f7e75f898d2/logos/dd6b162f-1a32-456a-9cfe-897231c7763c/4345ea78-053c-46d2-b11e-09adaef973dc/Netflix_Logo_PMS.png";

export const USER_AVATAR =
  "https://occ-0-5261-3662.1.nflxso.net/dnm/api/v6/vN7bi_My87NPKvsBoib006Llxzg/AAAABaXrhPTh4xELXiVabmiK317vSW3InWIgFk1nNwLitPJkZ1ScQZ50MdWGj0z6xOFs0pJex1CKTOBISrbayRnVcGwYgchrFjo.png?r=c53";

export const LOGIN_BACKGROUND =
  "https://assets.nflxext.com/ffe/siteui/vlv3/9c363af5-4750-4f14-87d1-8125f5276db0/web/IN-en-20251027-TRIFECTA-perspective_b68b1528-3a10-4997-9f99-48ccbdb86626_large.jpg";

export const TMDB_BASE_URL = "https://api.themoviedb.org/3";

export const API_OPTIONS = {
  method: "GET",
  headers: {
    accept: "application/json",
    Authorization: "Bearer " + (import.meta.env.VITE_TMDB_KEY || ""),
  },
};

export const IMG_CDN = "https://image.tmdb.org/t/p/w780";
export const IMG_CARD_CDN = "https://image.tmdb.org/t/p/w342";

export const MOOD_PILLS = [
  { id: "mind-bending", label: "Mind-Bending", emoji: "🧠" },
  { id: "dark-gritty", label: "Dark & Gritty", emoji: "🌑" },
  { id: "thriller", label: "Heart-Pounding", emoji: "⚡" },
  { id: "cozy", label: "Cozy & Nostalgic", emoji: "☕" },
  { id: "tear-jerker", label: "Tear-Jerker", emoji: "💧" },
  { id: "scifi-epic", label: "Sci-Fi Epic", emoji: "🚀" },
  { id: "plot-twist", label: "Shocking Twist", emoji: "🌀" },
  { id: "comedy", label: "Laugh-Out-Loud", emoji: "😂" },
  { id: "surreal", label: "Surreal & Dreamy", emoji: "🌌" },
  { id: "action", label: "Adrenaline Rush", emoji: "🔥" },
];

export const PROMPT_PRESETS = [
  "Mind-bending movies that will make me question reality",
  "Movies similar to Interstellar but with darker storytelling",
  "Underrated psychological thrillers with high suspense",
  "Movies with shocking endings you won't see coming",
  "Comfort movies for a rainy evening at home",
];

export const SUPPORTED_LANGUAGES = [
  { identifier: "en", name: "English" },
  { identifier: "hindi", name: "Hindi" },
  { identifier: "telugu", name: "Telugu" },
  { identifier: "japanese", name: "Japanese" },
];

export const TMDB_GENRES = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Sci-Fi",
  10770: "TV Movie",
  53: "Thriller",
  10752: "War",
  37: "Western",
};

export const DISCOVERY_GENRE_OPTIONS = [
  "Sci-Fi",
  "Thriller",
  "Mystery",
  "Drama",
  "Action",
  "Comedy",
  "Horror",
  "Romance",
  "Animation",
  "Documentary",
  "Crime",
  "Fantasy",
];

export const DEFAULT_USER_PREFERENCES = {
  lang: "en",
  adultContent: false,
  favoriteGenres: [],
  preferredMoods: [],
  preferredDecade: "all",
  preferredRuntime: "all",
  excludeGenres: [],
  usePersonalization: true,
};
