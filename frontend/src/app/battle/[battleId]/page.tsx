import DashboardLayout from "@/components/dashboard/DashboardLayout";
import BattleDetails from "@/components/battle/BattleDetails";

interface BattleRoomPageProps {
  params: Promise<{ battleId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function BattleRoomPage({ params, searchParams }: BattleRoomPageProps) {
  const [routeParams, query] = await Promise.all([params, searchParams]);
  const { battleId } = routeParams;
  const requestedLanguage = query.lang;
  const initialLanguage = Array.isArray(requestedLanguage) ? requestedLanguage[0] : requestedLanguage;

  return (
    <DashboardLayout>
      <BattleDetails key={battleId} battleId={battleId} initialLanguage={initialLanguage} />
    </DashboardLayout>
  );
}
