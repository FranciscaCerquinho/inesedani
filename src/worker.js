// API do site: guarda as respostas dos formulários (D1) e alimenta o /backoffice.
// Segredo necessário (Cloudflare → Worker → Settings → Variables and Secrets):
//   BACKOFFICE_PASSWORD  palavra-passe do /backoffice

const FORMULARIOS = {
  confirmacoes: {
    nome: "confirmacoes",
    volta: "rsvp",
    campos: ["nome", "presenca", "num_pessoas", "alergias", "observacoes"],
    obrigatorios: ["nome", "presenca"],
  },
  mensagens: {
    nome: "mensagens para os noivos",
    volta: "mensagem",
    campos: ["nome", "mensagem"],
    obrigatorios: ["nome", "mensagem"],
  },
};

const json = (status, body) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

const tabela = (db) =>
  db
    .prepare(
      "CREATE TABLE IF NOT EXISTS respostas (id INTEGER PRIMARY KEY, formulario TEXT NOT NULL, criado TEXT NOT NULL, campos TEXT NOT NULL)"
    )
    .run();

async function guardar(request, env, url, form) {
  let dados;
  try {
    dados = await request.formData();
  } catch (e) {
    return new Response("Pedido inválido.", { status: 400 });
  }

  const obrigado = Response.redirect(new URL("/obrigado?f=" + form.volta, url), 303);
  if (dados.get("bot-field")) return obrigado; // honeypot: ignora os robôs

  const campos = {};
  for (const k of form.campos) {
    const v = String(dados.get(k) || "").trim().slice(0, 3000);
    if (v) campos[k] = v;
  }
  if (form.obrigatorios.some((k) => !campos[k])) {
    return new Response("Faltam campos obrigatórios.", { status: 400 });
  }
  if (campos.presenca !== "Sim") delete campos.num_pessoas;

  await tabela(env.DB);
  await env.DB.prepare("INSERT INTO respostas (formulario, criado, campos) VALUES (?, ?, ?)")
    .bind(form.nome, new Date().toISOString(), JSON.stringify(campos))
    .run();
  return obrigado;
}

async function igual(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([a, b].map((s) => crypto.subtle.digest("SHA-256", enc.encode(s))));
  return crypto.subtle.timingSafeEqual(x, y);
}

async function listar(request, env) {
  if (!env.BACKOFFICE_PASSWORD) {
    return json(500, { erro: "Falta configurar BACKOFFICE_PASSWORD na Cloudflare." });
  }
  let enviada = "";
  try {
    enviada = String((await request.json()).password || "");
  } catch (e) {}
  if (!(await igual(enviada, env.BACKOFFICE_PASSWORD))) {
    return json(401, { erro: "Palavra-passe errada." });
  }

  await tabela(env.DB);
  const { results } = await env.DB.prepare(
    "SELECT formulario, criado, campos FROM respostas ORDER BY criado"
  ).all();

  const formularios = {};
  for (const f of Object.values(FORMULARIOS)) formularios[f.nome] = [];
  for (const r of results) {
    // respostas antigas ficaram guardadas com a gralha "novos"
    const nome = r.formulario === "mensagens para os novos" ? FORMULARIOS.mensagens.nome : r.formulario;
    formularios[nome]?.push({ criado: r.criado, campos: JSON.parse(r.campos) });
  }
  return json(200, { formularios });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (request.method !== "POST") return json(405, { erro: "Método não permitido." });

    const rota = url.pathname.slice("/api/".length);
    if (rota === "respostas") return listar(request, env);
    if (Object.hasOwn(FORMULARIOS, rota)) return guardar(request, env, url, FORMULARIOS[rota]);
    return json(404, { erro: "Não encontrado." });
  },
};
