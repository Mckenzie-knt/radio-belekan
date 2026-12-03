import { supabase } from "@/integrations/supabase/client";

/**
 * Lit plusieurs cles de la table radio_config (lecture publique)
 * et retourne une map cle -> valeur.
 */
export async function getRadioConfig(keys: string[]): Promise<Record<string, string>> {
  const map: Record<string, string> = {};
  if (!keys.length) return map;
  const { data } = await supabase.from("radio_config").select("key, value").in("key", keys);
  if (data) {
    for (const row of data) map[row.key] = row.value;
  }
  return map;
}
