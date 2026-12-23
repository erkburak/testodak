import { z } from "zod";
import { randomInt } from "node:crypto";
import { AppError, api, body, uuid } from "@/lib/api";
import { makeBooklet } from "@/lib/booklet";
import { withUser } from "@/lib/db";
import { loadExam, toBooklet } from "@/lib/sinav-veri";
export const POST = api(async (req, { user, params }) => {
  const id = uuid(params.id), { adet } = await body(req, z.object({ adet: z.number().int().min(2).max(4) })); if (!user.limits.kitapcik) throw new AppError("A/B/C/D kitapçıkları Öğretmen Pro planında kullanılabilir.", 402);
  return withUser(user.id, async (tx) => {
    const e = await loadExam(tx, id); if (e.items.length < 2) throw new AppError("Kitapçık için en az iki soru gerekir.");
    const s = e.settings, items = e.items.map(toBooklet); if (!s.karisikSoru && !s.karisikSik) throw new AppError("Soru ya da şık karıştırmadan en az birini açın.");
    await tx`delete from examination_booklets where exam_id = ${id}`; const seen = new Set<string>();
    for (let k = 0; k < adet; k++) {
      let seed = 0, rows = makeBooklet(items, 0, { questions: false, options: false });
      if (k) for (let t = 0; t < 30; t++) { seed = randomInt(1, 2 ** 31 - 1); rows = makeBooklet(items, seed, { questions: s.karisikSoru, options: s.karisikSik }); if (!seen.has(JSON.stringify(rows))) break; }
      if (seen.has(JSON.stringify(rows))) throw new AppError("Bu ayarlarla birbirinden farklı kitapçık üretilemiyor. Sabit soruları azaltın ya da şık karıştırmayı açın."); seen.add(JSON.stringify(rows));
      const [b] = await tx`insert into examination_booklets (exam_id, owner_id, code, seed) values (${id}, ${user.id}, ${"ABCD"[k]}, ${seed}) returning id`; await tx`insert into booklet_questions ${tx(rows.map((r, n) => ({ ...r, booklet_id: b.id, owner_id: user.id, position: n })))}`;
    }
    return loadExam(tx, id);
  });
});
