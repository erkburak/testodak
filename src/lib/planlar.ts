import "server-only";
import type { Plan } from "@/components/planlar";
import { sql } from "./db";
export const getPlans = async () => [...(await sql`select code, name, description, price_monthly::float8 as price, monthly_credits as "aiSoru", features, limits from plans where active order by position`)] as unknown as Plan[];
