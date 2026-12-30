/* ============================================
   Store — Defaults
   ============================================ */

// Valor inicial de cada clave del store (lo que devuelve get() si no hay nada guardado).
//
// No hay cuentas: todo vive en el teléfono. Escanear un QR (o abrir
// su link) suma el terrario a la colección y listo.
//
//   links            terrarios escaneados: [{ id, terrario_id, linked_at, scanned_at }]
//                    (linked_at: el primer escaneo · scanned_at: el último)
//   my_terrario      id del terrario propio (el primero que se escanea)
//   care_log         cuidados hechos: [{ id, terrario_id, type: "riego" | "ventilacion", date }]
//   bitacora         notas de cada terrario: [{ id, terrario_id, date, created_at, note, photo_id }]
//                    (las fotos van aparte, en IndexedDB: store/photos.js)
//   favorites        terrarios marcados como favoritos: [{ terrario_id, created_at }] (store/favorites.js)
//   prefs            ajustes: notificaciones, apariencia ("system" | "light" | "dark"; claro por defecto)
//                    cómo se ve Colección (collection_view: "gallery" | "list")
//                    y la luz de la Instalación (sala: "dia" | "noche"; sin elegir, noche)
//   journey          pasos del recorrido que no se deducen de otros datos:
//                    { ubicado, escuchado, cuidado } (ver store/journey.js)
//   manifiesto_seen  true cuando ya vio (o salteó) el Manifiesto del primer escaneo
//   onboarding_seen  true cuando ya salió de la Bienvenida (store/onboarding.js)
//   profile          la cuenta de Google de este teléfono: { name, email, photo } (store/auth.js)
//   manifiesto_quote índice de la última cita que mostró el Manifiesto (content/citas.js)
//   sequencer        cómo quedó el Secuenciador: { tempo, master, layers, ambient, mix, pads } (store/secuenciador.js;
//                    las grabaciones van aparte, en IndexedDB)
//   catalog          la última copia del catálogo bajada de Supabase: { rows, fetched_at }
//                    (store/catalog.js; así la app abre sin red)
//   auth_return      la pantalla a la que se vuelve después de Google (store/auth.js);
//                    null si no hay un ingreso a medias
//   admin_session    solo en el panel (/admin/): la sesión del admin que entró
//                    { access_token, refresh_token, expires_at, email } (store/admin.js)

export const DEFAULTS = {
  links: [],
  my_terrario: null,
  care_log: [],
  bitacora: [],
  favorites: [],
  prefs: { notifications: true, theme: "light", collection_view: "gallery" },
  journey: {},
  manifiesto_seen: false,
  onboarding_seen: false,
  profile: null,
  manifiesto_quote: null,
  sequencer: { tempo: 150, master: 4 },
  catalog: null,
  auth_return: null,
  admin_session: null,
};
