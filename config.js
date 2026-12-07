// Conexión con Supabase para las cuentas y los favoritos.
// Pega aquí los datos de tu proyecto (Supabase > Project Settings > API):
//   url:     "Project URL", algo como https://abcdefgh.supabase.co
//   anonKey: la clave "anon public" o la "publishable" (sb_publishable_…). Es pública: los datos
//            los protegen las reglas de supabase/setup.sql. NUNCA pongas aquí la "service_role" ni la "secret".
// Si los dejas vacíos, la web funciona igual y guarda los favoritos solo en el navegador.
window.DQ_SUPABASE = {
  url: 'https://vtpvbmdfketqdkotnmes.supabase.co',
  anonKey: 'sb_publishable_5jasmuczhMHnAKNaq1lOPg_tHErrx2G',
};
