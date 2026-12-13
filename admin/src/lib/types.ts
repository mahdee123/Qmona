export interface ProjectStats {
  slug: string;
  name: string;
  views: number;
  unique_visitors: number;
  returning_visitors: number;
  avg_seconds: number;
  top_source: string;
  last_viewed: string | null;
  conversions: number;
  conversion_rate: number;
}
