(function () {
  "use strict";

  /* ---------- Menu hambúrguer (telemóvel) ---------- */
  var toggle = document.querySelector(".nav__toggle");
  var links = document.getElementById("menu");
  if (toggle && links) {
    var close = function () {
      links.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    };
    toggle.addEventListener("click", function () {
      var open = links.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    links.addEventListener("click", function (e) {
      if (e.target.tagName === "A") close();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { close(); toggle.focus(); }
    });
  }

  /* ---------- RSVP: campos condicionais ---------- */
  /* Existem sempre no HTML; aqui só os escondemos. */
  var extra = document.getElementById("campos-sim");
  var radios = document.querySelectorAll('input[name="presenca"]');
  if (extra && radios.length) {
    var nomes = document.getElementById("nomes-extra");
    var mais = document.getElementById("add-pessoa");
    var alergias = document.getElementById("campo-alergias");
    var MAX_EXTRA = 9; /* 10 pessoas com quem preenche */

    var renumerar = function () {
      Array.prototype.forEach.call(nomes.children, function (campo, i) {
        var label = campo.querySelector("label");
        var input = campo.querySelector("input");
        input.id = label.htmlFor = "rsvp-nome-" + (i + 2);
        label.firstChild.textContent = "Nome completo da " + (i + 2) + "ª pessoa ";
        campo.querySelector("button").setAttribute("aria-label", "Remover a " + (i + 2) + "ª pessoa");
      });
      mais.hidden = nomes.children.length >= MAX_EXTRA;
    };

    mais.addEventListener("click", function () {
      var campo = document.createElement("div");
      campo.className = "field";
      campo.innerHTML = '<label> <span class="req" aria-hidden="true">*</span></label>' +
        '<div class="pessoa"><input type="text" name="acompanhante" required>' +
        '<button type="button" class="pessoa__remover">×</button></div>';
      campo.querySelector("button").addEventListener("click", function () {
        campo.remove(); renumerar(); mais.focus();
      });
      nomes.appendChild(campo);
      renumerar();
      campo.querySelector("input").focus();
    });

    var update = function () {
      var escolha = document.querySelector('input[name="presenca"]:checked');
      var sim = !!escolha && escolha.value === "Sim";
      extra.hidden = alergias.hidden = !sim;
      /* desativados não são enviados nem obrigam a preencher */
      extra.querySelectorAll("input").forEach(function (i) { i.disabled = !sim; });
      alergias.querySelector("textarea").disabled = !sim;
    };
    radios.forEach(function (r) { r.addEventListener("change", update); });
    update();
  }

  /* ---------- Copiar IBAN ---------- */
  var msg = document.getElementById("copiado");
  document.querySelectorAll("[data-copiar]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var numero = document.getElementById(btn.dataset.copiar).textContent.replace(/\s+/g, "");
      var done = function () {
        msg.textContent = "Copiado!";
        setTimeout(function () { msg.textContent = ""; }, 2500);
      };
      var fallback = function () {
        var ta = document.createElement("textarea");
        ta.value = numero; ta.setAttribute("readonly", "");
        ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); done(); }
        catch (e) { msg.textContent = "Não foi possível copiar. Seleciona o IBAN manualmente."; }
        document.body.removeChild(ta);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(numero).then(done, fallback);
      } else {
        fallback();
      }
    });
  });

  /* ---------- obrigado.html: mensagem por formulário ---------- */
  var thanks = document.getElementById("obrigado-texto");
  if (thanks) {
    var f = new URLSearchParams(window.location.search).get("f");
    var textos = {
      rsvp: "Recebemos a tua resposta. Obrigado por nos avisares, é uma alegria enorme poder contar contigo!",
      mensagem: "Recebemos a tua mensagem e vamos guardá-la com muito carinho. Obrigado!"
    };
    if (textos[f]) thanks.textContent = textos[f];
  }
})();
