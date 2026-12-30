// API do site: guarda as respostas dos formulários (D1) e alimenta o /backoffice.
// Segredo necessário (Cloudflare → Worker → Settings → Variables and Secrets):
//   BACKOFFICE_PASSWORD  palavra-passe do /backoffice

const FORMULARIOS = {
  confirmacoes: {
    nome: "confirmacoes",
    volta: "rsvp",
    campos: ["nome", "presenca", "num_pessoas", "acompanhantes", "alergias", "observacoes"],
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
    // "acompanhantes" junta os vários campos "acompanhante" (um por pessoa)
    const bruto =
      k === "acompanhantes"
        ? dados.getAll("acompanhante").map((n) => String(n).trim()).filter(Boolean).join(", ")
        : String(dados.get(k) || "");
    const v = bruto.trim().slice(0, 3000);
    if (v) campos[k] = v;
  }
  if (form.obrigatorios.some((k) => !campos[k])) {
    return new Response("Faltam campos obrigatórios.", { status: 400 });
  }
  if (form.volta === "rsvp") {
    if (campos.presenca === "Sim") {
      // o total conta com quem preenche
      campos.num_pessoas = String(1 + dados.getAll("acompanhante").filter((n) => String(n).trim()).length);
    } else {
      delete campos.num_pessoas;
      delete campos.acompanhantes;
      delete campos.alergias;
    }
  }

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

// Confirma a palavra-passe do backoffice: devolve o erro, ou o corpo do pedido se estiver certa.
async function autenticar(request, env) {
  if (!env.BACKOFFICE_PASSWORD) {
    return { erro: json(500, { erro: "Falta configurar BACKOFFICE_PASSWORD na Cloudflare." }) };
  }
  let corpo = {};
  try {
    corpo = (await request.json()) || {};
  } catch (e) {}
  if (!(await igual(String(corpo.password || ""), env.BACKOFFICE_PASSWORD))) {
    return { erro: json(401, { erro: "Palavra-passe errada." }) };
  }
  return { corpo };
}

async function apagar(request, env) {
  const { erro, corpo } = await autenticar(request, env);
  if (erro) return erro;
  if (!Number.isInteger(corpo.id)) return json(400, { erro: "Falta indicar a resposta a apagar." });

  await tabela(env.DB);
  const { meta } = await env.DB.prepare("DELETE FROM respostas WHERE id = ?").bind(corpo.id).run();
  if (!meta.changes) return json(404, { erro: "Essa resposta já não existe." });
  return json(200, { ok: true });
}

async function listar(request, env) {
  const { erro } = await autenticar(request, env);
  if (erro) return erro;

  await tabela(env.DB);
  const { results } = await env.DB.prepare(
    "SELECT id, formulario, criado, campos FROM respostas ORDER BY criado"
  ).all();

  const formularios = {};
  for (const f of Object.values(FORMULARIOS)) formularios[f.nome] = [];
  for (const r of results) {
    // respostas antigas ficaram guardadas com a gralha "novos"
    const nome = r.formulario === "mensagens para os novos" ? FORMULARIOS.mensagens.nome : r.formulario;
    formularios[nome]?.push({ id: r.id, criado: r.criado, campos: JSON.parse(r.campos) });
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
    if (rota === "apagar") return apagar(request, env);
    if (Object.hasOwn(FORMULARIOS, rota)) return guardar(request, env, url, FORMULARIOS[rota]);
    return json(404, { erro: "Não encontrado." });
  },
};
