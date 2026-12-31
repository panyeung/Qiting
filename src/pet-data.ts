import type { Species } from "./pets";

// Only identity crosses a save boundary. Locations, commands and animation
// clocks belong to a particular layout and are rebuilt on entry.
export interface PetProfile {
  version: 1;
  id: string;
  species: Species;
  name: string;
}

export function defaultPets(): PetProfile[] {
  return [
    { version: 1, id: "mikan", species: "kitten", name: "蜜柑" },
    { version: 1, id: "kuri", species: "shiba", name: "栗子" },
  ];
}

export function validPets(list: unknown): list is PetProfile[] {
  if (!Array.isArray(list) || list.length > 4) return false;
  const ids = new Set<string>();
  for (const p of list) {
    if (
      !p ||
      p.version !== 1 ||
      Object.keys(p).length !== 4 ||
      typeof p.id !== "string" ||
      !/^[a-zA-Z0-9_-]{1,40}$/.test(p.id) ||
      ids.has(p.id) ||
      !["kitten", "shiba"].includes(p.species) ||
      typeof p.name !== "string" ||
      !p.name.trim() ||
      p.name.length > 32 ||
      /[\x00-\x1f\x7f]/.test(p.name)
    )
      return false;
    ids.add(p.id);
  }
  return true;
}
