export type Selection =
  | { kind: 'alignment'; index: number }
  | { kind: 'parcel'; index: number }
  | { kind: 'planFeature'; index: number }
  | { kind: 'point'; index: number }
  | { kind: 'surface'; index: number };
