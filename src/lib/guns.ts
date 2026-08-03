export type Gun = {
  id: string;
  name: string;
  category: string;
  short: string;
  icon: string;
};

/** 挑战枪械池：共 25 把 1/2 号位主武器 */
export const ALL_GUNS: Gun[] = [
  // 突击步枪 × 8
  { id: "akm", name: "AKM", category: "突击步枪", short: "AKM", icon: "/icons/akm.svg" },
  { id: "beryl", name: "Beryl M762", category: "突击步枪", short: "M762", icon: "/icons/beryl.svg" },
  { id: "m16a4", name: "M16A4", category: "突击步枪", short: "M16A4", icon: "/icons/m16a4.svg" },
  { id: "m416", name: "M416", category: "突击步枪", short: "M416", icon: "/icons/m416.svg" },
  { id: "mk47", name: "Mk47 Mutant", category: "突击步枪", short: "Mk47", icon: "/icons/mk47.svg" },
  { id: "scar-l", name: "SCAR-L", category: "突击步枪", short: "SCAR-L", icon: "/icons/scar-l.svg" },
  { id: "aug", name: "AUG", category: "突击步枪", short: "AUG", icon: "/icons/aug.svg" },
  { id: "k2", name: "K2", category: "突击步枪", short: "K2", icon: "/icons/k2.svg" },

  // 精确射手步枪 × 6
  { id: "mini14", name: "Mini-14", category: "精确射手步枪", short: "Mini14", icon: "/icons/mini14.svg" },
  { id: "mk12", name: "Mk12", category: "精确射手步枪", short: "Mk12", icon: "/icons/mk12.svg" },
  { id: "sks", name: "SKS", category: "精确射手步枪", short: "SKS", icon: "/icons/sks.svg" },
  { id: "slr", name: "SLR", category: "精确射手步枪", short: "SLR", icon: "/icons/slr.svg" },
  { id: "vss", name: "VSS", category: "精确射手步枪", short: "VSS", icon: "/icons/vss.svg" },
  { id: "dragunov", name: "Dragunov", category: "精确射手步枪", short: "SVD", icon: "/icons/dragunov.svg" },

  // 栓动狙击步枪 × 2
  { id: "kar98k", name: "Kar98K", category: "栓动狙击步枪", short: "Kar98K", icon: "/icons/kar98k.svg" },
  { id: "m24", name: "M24", category: "栓动狙击步枪", short: "M24", icon: "/icons/m24.svg" },

  // 冲锋枪 × 5
  { id: "mp5k", name: "MP5K", category: "冲锋枪", short: "MP5K", icon: "/icons/mp5k.svg" },
  { id: "tommy", name: "Tommy Gun", category: "冲锋枪", short: "Tommy", icon: "/icons/tommy.svg" },
  { id: "ump45", name: "UMP", category: "冲锋枪", short: "UMP", icon: "/icons/ump45.svg" },
  { id: "vector", name: "Vector", category: "冲锋枪", short: "Vector", icon: "/icons/vector.svg" },
  { id: "uzi", name: "Micro UZI", category: "冲锋枪", short: "UZI", icon: "/icons/uzi.svg" },

  // 霰弹枪 × 3
  { id: "s12k", name: "S12K", category: "霰弹枪", short: "S12K", icon: "/icons/s12k.svg" },
  { id: "s686", name: "S686", category: "霰弹枪", short: "S686", icon: "/icons/s686.svg" },
  { id: "s1897", name: "S1897", category: "霰弹枪", short: "S1897", icon: "/icons/s1897.svg" },

  // 轻机枪 × 1
  { id: "m249", name: "M249", category: "轻机枪", short: "M249", icon: "/icons/m249.svg" },
];

export const CATEGORY_COLORS: Record<string, string> = {
  突击步枪: "#FF8A4C",
  精确射手步枪: "#3DDC97",
  栓动狙击步枪: "#FF6B6B",
  冲锋枪: "#3DB8E8",
  霰弹枪: "#FFD24A",
  轻机枪: "#7BE05A",
};

export const GUNS_PER_CHALLENGE = 2;

export function gunById(id: string): Gun | undefined {
  return ALL_GUNS.find((g) => g.id === id);
}

export function allGunIds(): string[] {
  return ALL_GUNS.map((g) => g.id);
}
