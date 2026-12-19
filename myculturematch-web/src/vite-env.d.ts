declare module '*.jpeg' {
  const content: string;
  export default content;
}

declare module '*.jpg' {
  const content: string;
  export default content;
}

declare module '*.png' {
  const content: string;
  export default content;
}

declare module '*.svg' {
  const content: string;
  export default content;
}

declare module '*?url' {
  const url: string;
  export default url;
}

interface ImportMetaEnv {
  readonly DEV: boolean;
  readonly BASE_URL: string;
  readonly VITE_API_URL?: string;
  readonly VITE_MEDIA_URL?: string;
  /** URL de la documentation publique Docusaurus (défaut : /docs/). */
  readonly VITE_DOCS_URL?: string;
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  /** Style MapLibre (https://…/style.json) ou modèle de tuiles raster (https://…/{z}/{x}/{y}.png). */
  readonly VITE_MAP_TILES_URL?: string;
  readonly VITE_MAP_ATTRIBUTION?: string;
  /** Clé Gemini (lue depuis .env sans préfixe — voir envPrefix dans vite.config). */
  readonly GEMINI_API_KEY?: string;
  readonly VITE_GEMINI_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
