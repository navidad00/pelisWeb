/* =========================================================
   AJUSTES DE BUTACA
   ========================================================= */
window.CONFIG = {
  /* Nombre de la web (sale en la cabecera y en el pie) */
  NOMBRE: "Butaca",

  /* CUENTAS Y VOTOS COMPARTIDOS (Supabase, gratis para empezar)
     Pega aquí la "Project URL" y la clave "anon public" de tu proyecto
     (Supabase > Project Settings > API). Mira LEEME.txt.
     Si los dejas vacíos, la web funciona en MODO PRUEBA:
     las cuentas y los votos se guardan solo en tu navegador. */
  SUPABASE_URL: "",
  SUPABASE_KEY: "",

  /* Clave gratuita de TMDB (themoviedb.org > Ajustes > API).
     Si la pones, los carteles se cargan solos desde TMDB.
     Si la dejas vacía, se usan las imágenes de img/carteles/
     y, si no hay, un cartel provisional. */
  TMDB_API_KEY: "",

  /* Fecha desde la que se cuentan los días del juego y del duelo.
     Si la cambias, cambia la película que toca cada día. */
  FECHA_INICIO: "2026-01-01"
};
