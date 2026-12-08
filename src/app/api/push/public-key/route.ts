import { getVapidKeys } from "@/lib/push";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  const { publicKey } = await getVapidKeys();
  return Response.json({ publicKey });
}
