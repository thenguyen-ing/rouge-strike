// Single hook point: turn a list of relics/perks into queryable modifiers.
export function buildMods(items = []) {
  const mul = {}, add = {}, flags = {};
  for (const it of items) {
    for (const [k, v] of Object.entries(it?.mods || {})) {
      if (v.mul !== undefined) mul[k] = (mul[k] ?? 1) * v.mul;
      if (v.add !== undefined) add[k] = (add[k] ?? 0) + v.add;
      if (v.flag) flags[k] = true;
    }
  }
  return {
    mul: (k) => mul[k] ?? 1,
    add: (k) => add[k] ?? 0,
    flag: (k) => !!flags[k],
  };
}
