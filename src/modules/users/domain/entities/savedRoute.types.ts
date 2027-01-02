export type SavedRouteKind = 'destination' | 'gastronomy';

export interface SavedRouteItemRecord {
  id: string;
  slug: string;
  kind: SavedRouteKind;
  title: string;
  subtitle: string;
  meta: string;
  image: string;
  prompt: string;
  addedAt: number;
}
