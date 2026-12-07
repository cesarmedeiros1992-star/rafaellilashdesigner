// Teste de concorrência REAL: várias conexões simultâneas disputando
// (1) o mesmo horário e (2) o mesmo crédito de sessão.
// Pré-requisito: banco preparado por scripts/test-db.sh (seed aplicado).
import pg from "pg";

const cfg = { host: process.env.PGHOST, port: Number(process.env.PGPORT ?? 5432), user: process.env.PGUSER ?? "postgres",
              database: process.env.TEST_DB ?? "lash_test" };
const CWB = "10000000-0000-0000-0000-000000000002";
const FRG = "10000000-0000-0000-0000-000000000001";
const FIO = "40000000-0000-0000-0000-000000000001";
const MAN = "40000000-0000-0000-0000-000000000007";
const avulsas = ["60000000-0000-0000-0000-000000000006", "60000000-0000-0000-0000-000000000008", "60000000-0000-0000-0000-000000000009",
                 "60000000-0000-0000-0000-000000000010", "60000000-0000-0000-0000-000000000011", "60000000-0000-0000-0000-000000000012"];
const BRUNA = "60000000-0000-0000-0000-000000000002"; // Essencial: 1 sessão

async function asClient(clientId, sql, params) {
  const c = new pg.Client(cfg);
  await c.connect();
  try {
    await c.query("begin");
    await c.query("select set_config('request.jwt.claims', $1, true), set_config('role', 'authenticated', true)",
                  [JSON.stringify({ sub: clientId, role: "authenticated" })]);
    const r = await c.query(sql, params);
    await c.query("commit");
    return { ok: true, row: r.rows[0] };
  } catch (e) {
    await c.query("rollback").catch(() => {});
    return { ok: false, error: e.message };
  } finally {
    await c.end();
  }
}

let failed = false;
const check = (cond, msg) => { console.log(`  ${cond ? "✓" : "✗"} ${msg}`); if (!cond) failed = true; };

const admin = new pg.Client(cfg);
await admin.connect();

// (1) 6 clientes no mesmo horário ao mesmo tempo
const { rows: [slot] } = await admin.query(
  `select s.starts_at from generate_series(public._today(), public._today() + 15, interval '1 day') d,
          lateral public._available_slots(null, $1, $2, d::date, null, true) s order by 1 limit 1`, [CWB, FIO]);
console.log("== 6 clientes disputando o mesmo horário", slot.starts_at.toISOString());
const results = await Promise.all(avulsas.map((id) =>
  asClient(id, "select public.book_appointment($1, $2, $3) as r", [CWB, FIO, slot.starts_at])));
const wins = results.filter((r) => r.ok);
check(wins.length === 1, `exatamente 1 conseguiu (${wins.length})`);
check(results.filter((r) => !r.ok).every((r) => /SLOT_TAKEN|SLOT_UNAVAILABLE/.test(r.error)),
      "as demais receberam 'horário ocupado'");

// (2) assinante com 1 crédito tenta 4 horários diferentes ao mesmo tempo
const { rows: slots } = await admin.query(
  `select s.starts_at from generate_series(public._today() + 2, public._today() + 15, interval '1 day') d,
          lateral public._available_slots($3, $1, $2, d::date, null, true) s
   where s.starts_at < (select min(expires_at) from session_credits c join subscriptions su on su.id = c.subscription_id
                        where su.client_id = $3 and c.status = 'available')
   order by 1`, [FRG, MAN, BRUNA]);
// horários bem separados para o intervalo mínimo não interferir: desliga a regra só neste teste
await admin.query("update plans set min_days_between_sessions = 0");
const picks = [0, 8, 16, 24].map((i) => slots[i]?.starts_at).filter(Boolean);
console.log(`== assinante com 1 sessão disputando ${picks.length} horários ao mesmo tempo`);
const r2 = await Promise.all(picks.map((t) => asClient(BRUNA, "select public.book_appointment($1, $2, $3) as r", [FRG, MAN, t])));
check(r2.filter((r) => r.ok).length === 1, `exatamente 1 agendamento usou o crédito (${r2.filter((r) => r.ok).length})`);
check(r2.filter((r) => !r.ok).every((r) => /NO_CREDITS/.test(r.error)), "os demais receberam 'sem sessões'");
const { rows: [cnt] } = await admin.query(
  `select count(*) filter (where c.status = 'reserved')::int reserved, count(*) filter (where c.status = 'available')::int available
   from session_credits c join subscriptions su on su.id = c.subscription_id where su.client_id = $1`, [BRUNA]);
check(cnt.reserved === 1 && cnt.available === 0, "saldo final: 1 reservado, 0 disponível");

await admin.end();
if (failed) { console.log("❌ concorrência falhou"); process.exit(1); }
console.log("✅ concorrência ok");
