import { getAuth } from "@/lib/auth/server";

const handler = async (request: Request) => (await getAuth()).handler(request);

export const GET = handler;
export const POST = handler;
