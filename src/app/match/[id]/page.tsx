import { MatchDetail } from "@/components/MatchDetail";

export const dynamic = "force-dynamic";

export default async function MatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MatchDetail matchId={decodeURIComponent(id)} />;
}
