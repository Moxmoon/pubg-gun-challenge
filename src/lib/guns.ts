export type Gun = {
  id: string;
  name: string;
  category: string;
  short: string;
  icon: string;
  /** 抽取权重，默认 1；突击步枪略低 */
  weight: number;
};

/** 挑战枪械池：共 25 把 1/2 号位主武器（顺序已打乱） */
export const ALL_GUNS: Gun[] = [
  { id: "vector", name: "Vector", category: "冲锋枪", short: "Vector", icon: "/icons/vector.svg", weight: 1 },
  { id: "akm", name: "AKM", category: "突击步枪", short: "AKM", icon: "/icons/akm.svg", weight: 0.55 },
  { id: "mini14", name: "Mini-14", category: "精确射手步枪", short: "Mini14", icon: "/icons/mini14.svg", weight: 1 },
  { id: "s686", name: "S686", category: "霰弹枪", short: "S686", icon: "/icons/s686.svg", weight: 1 },
  { id: "m416", name: "M416", category: "突击步枪", short: "M416", icon: "/icons/m416.svg", weight: 0.55 },
  { id: "kar98k", name: "Kar98K", category: "栓动狙击步枪", short: "Kar98K", icon: "/icons/kar98k.svg", weight: 1 },
  { id: "ump45", name: "UMP", category: "冲锋枪", short: "UMP", icon: "/icons/ump45.svg", weight: 1 },
  { id: "sks", name: "SKS", category: "精确射手步枪", short: "SKS", icon: "/icons/sks.svg", weight: 1 },
  { id: "beryl", name: "Beryl M762", category: "突击步枪", short: "M762", icon: "/icons/beryl.svg", weight: 0.55 },
  { id: "m249", name: "M249", category: "轻机枪", short: "M249", icon: "/icons/m249.svg", weight: 1 },
  { id: "vss", name: "VSS", category: "精确射手步枪", short: "VSS", icon: "/icons/vss.svg", weight: 1 },
  { id: "scar-l", name: "SCAR-L", category: "突击步枪", short: "SCAR-L", icon: "/icons/scar-l.svg", weight: 0.55 },
  { id: "tommy", name: "Tommy Gun", category: "冲锋枪", short: "Tommy", icon: "/icons/tommy.svg", weight: 1 },
  { id: "m24", name: "M24", category: "栓动狙击步枪", short: "M24", icon: "/icons/m24.svg", weight: 1 },
  { id: "mk12", name: "Mk12", category: "精确射手步枪", short: "Mk12", icon: "/icons/mk12.svg", weight: 1 },
  { id: "m16a4", name: "M16A4", category: "突击步枪", short: "M16A4", icon: "/icons/m16a4.svg", weight: 0.55 },
  { id: "s12k", name: "S12K", category: "霰弹枪", short: "S12K", icon: "/icons/s12k.svg", weight: 1 },
  { id: "uzi", name: "Micro UZI", category: "冲锋枪", short: "UZI", icon: "/icons/uzi.svg", weight: 1 },
  { id: "aug", name: "AUG", category: "突击步枪", short: "AUG", icon: "/icons/aug.svg", weight: 0.55 },
  { id: "slr", name: "SLR", category: "精确射手步枪", short: "SLR", icon: "/icons/slr.svg", weight: 1 },
  { id: "mp5k", name: "MP5K", category: "冲锋枪", short: "MP5K", icon: "/icons/mp5k.svg", weight: 1 },
  { id: "mk47", name: "Mk47 Mutant", category: "突击步枪", short: "Mk47", icon: "/icons/mk47.svg", weight: 0.55 },
  { id: "s1897", name: "S1897", category: "霰弹枪", short: "S1897", icon: "/icons/s1897.svg", weight: 1 },
  { id: "dragunov", name: "Dragunov", category: "精确射手步枪", short: "SVD", icon: "/icons/dragunov.svg", weight: 1 },
  { id: "k2", name: "K2", category: "突击步枪", short: "K2", icon: "/icons/k2.svg", weight: 0.55 },
];

export const CATEGORY_COLORS: Record<string, string> = {
  突击步枪: "#FF7A59",
  精确射手步枪: "#5B8FD9",
  栓动狙击步枪: "#FF6B6B",
  冲锋枪: "#F0C45A",
  霰弹枪: "#5EC4A0",
  轻机枪: "#7AB8E8",
};

export const GUNS_PER_CHALLENGE = 2;

export function gunById(id: string): Gun | undefined {
  return ALL_GUNS.find((g) => g.id === id);
}

export function allGunIds(): string[] {
  return ALL_GUNS.map((g) => g.id);
}

/** 按单枪权重从池中抽一把，返回下标 */
export function pickWeightedIndex(pool: Gun[]): number {
  if (pool.length === 0) return -1;
  if (pool.length === 1) return 0;

  const total = pool.reduce((sum, g) => sum + g.weight, 0);
  let r = Math.random() * total;

  for (let i = 0; i < pool.length; i++) {
    r -= pool[i].weight;
    if (r <= 0) return i;
  }
  return pool.length - 1;
}
