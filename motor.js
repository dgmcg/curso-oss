/* Motor comum dos blocos: lê window.BLOCO e monta os componentes marcados com data-comp */
(function () {
  "use strict";
  var M = {};

  M.embaralhar = function (lista) {
    var a = lista.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };
  M.esc = function (s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  };
  /* Etiquetas de artigo: M.L("art. 3º") -> Lei; M.D("art. 4º") -> Decreto */
  M.L = function () {
    return Array.prototype.map.call(arguments, function (t) { return '<span class="art">Lei, ' + t + "</span>"; }).join(" ");
  };
  M.D = function () {
    return Array.prototype.map.call(arguments, function (t) { return '<span class="art dec">Decreto, ' + t + "</span>"; }).join(" ");
  };
  M.$ = function (id) { return document.getElementById(id); };

  var comp = {};

  /* ---------- Texto legal com termos tocáveis ---------- */
  comp.termos = function (el, d, id) {
    var nota = document.createElement("div");
    nota.className = "nota"; nota.id = "nota-" + id; nota.setAttribute("aria-live", "polite");
    nota.innerHTML = "<b>Comece pelo primeiro trecho.</b><span class=\"dica\">Cada explicação mostra também onde a regra está na norma.</span>";
    el.appendChild(nota);
    var botoes = el.querySelectorAll(".termo");
    botoes.forEach(function (b) {
      b.setAttribute("aria-pressed", "false");
      b.setAttribute("aria-controls", nota.id);
      b.addEventListener("click", function () {
        botoes.forEach(function (o) { o.setAttribute("aria-pressed", "false"); });
        b.setAttribute("aria-pressed", "true");
        var t = d[b.dataset.termo];
        nota.innerHTML = "<b>" + t.t + "</b><span>" + t.x + "</span><span>" + t.a + "</span>";
      });
    });
  };

  /* ---------- Checklist com pegadinhas ---------- */
  comp.checklist = function (el, d, id) {
    el.innerHTML =
      '<ul class="clausulas"></ul>' +
      '<div class="acoes"><button class="btn" type="button">' + (d.botao || "Conferir") + "</button>" +
      '<button class="btn sec" type="button" hidden>Tentar de novo</button>' +
      '<span class="resultado" aria-live="polite"></span></div>';
    var ul = el.querySelector("ul"), bts = el.querySelectorAll(".acoes .btn"), res = el.querySelector(".resultado");
    function montar() {
      ul.innerHTML = "";
      M.embaralhar(d.itens).forEach(function (it, i) {
        var li = document.createElement("li");
        li.className = "clausula"; li.dataset.ok = it.ok ? "1" : "0";
        li.innerHTML = '<label><input type="checkbox" id="' + id + "-" + i + '"><span>' + it.c +
          '</span><span class="porque" hidden>' + it.p + "</span></label>";
        ul.appendChild(li);
      });
      res.textContent = ""; bts[0].hidden = false; bts[1].hidden = true;
    }
    bts[0].addEventListener("click", function () {
      var ac = 0;
      ul.querySelectorAll(".clausula").forEach(function (li) {
        var inp = li.querySelector("input");
        var certo = inp.checked === (li.dataset.ok === "1");
        if (certo) ac++;
        li.classList.add(certo ? "certo" : "errado");
        inp.disabled = true;
        li.querySelector(".porque").hidden = false;
      });
      var n = d.itens.length;
      res.textContent = ac === n ? (d.perfeito || "Tudo certo: " + n + " de " + n + ".")
        : ac + " de " + n + " certos. Veja os marcados em vermelho.";
      bts[0].hidden = true; bts[1].hidden = false;
    });
    bts[1].addEventListener("click", montar);
    montar();
  };

  /* ---------- Abas ---------- */
  comp.abas = function (el, d, id) {
    var bar = document.createElement("div");
    bar.className = "abas-bar" + (d.degraus ? " degraus" : "");
    bar.setAttribute("role", "tablist");
    bar.setAttribute("aria-label", d.rotulo);
    var painel = document.createElement("div");
    painel.className = "painel"; painel.id = "painel-" + id; painel.setAttribute("role", "tabpanel");
    var botoes = d.itens.map(function (it, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "aba"; b.setAttribute("role", "tab"); b.id = id + "-aba-" + i;
      b.setAttribute("aria-controls", painel.id);
      if (d.degraus) {
        var k = i / Math.max(1, d.itens.length - 1);
        b.style.setProperty("--nivel", Math.round(k * 100) + "%");
        b.style.setProperty("--alto", (4 + k * 4).toFixed(2) + "rem");
      }
      b.innerHTML = "<b>" + it.r + "</b>" + (it.s ? "<small>" + it.s + "</small>" : "");
      b.addEventListener("click", function () { mostrar(i); });
      b.addEventListener("keydown", function (e) {
        var alvo = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") alvo = (i + 1) % d.itens.length;
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") alvo = (i - 1 + d.itens.length) % d.itens.length;
        if (alvo !== null) { e.preventDefault(); mostrar(alvo); botoes[alvo].focus(); }
      });
      bar.appendChild(b);
      return b;
    });
    function mostrar(i) {
      botoes.forEach(function (b, j) {
        b.setAttribute("aria-selected", i === j ? "true" : "false");
        b.tabIndex = i === j ? 0 : -1;
      });
      painel.setAttribute("aria-labelledby", botoes[i].id);
      painel.innerHTML = d.itens[i].h;
    }
    el.appendChild(bar); el.appendChild(painel);
    mostrar(0);
  };

  /* ---------- Mito ou verdade ---------- */
  comp.cartas = function (el, d, id) {
    el.className = "cartas";
    d.forEach(function (c, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "carta"; b.id = id + "-carta-" + i;
      b.setAttribute("aria-pressed", "false");
      b.innerHTML =
        '<span class="carta-in">' +
          '<span class="face"><span class="rotulo">Carta ' + (i + 1) + "</span><span>" + c.f + '</span><span class="pede">Toque para virar</span></span>' +
          '<span class="face verso" aria-hidden="true"><span class="veredito ' + (c.v ? "verdade" : "mito") + '">' + (c.v ? "Verdade" : "Mito") + "</span><span>" + c.e + "</span><span>" + c.a + "</span></span>" +
        "</span>";
      b.addEventListener("click", function () {
        var virada = b.getAttribute("aria-pressed") === "true";
        b.setAttribute("aria-pressed", virada ? "false" : "true");
        b.querySelector(".face").setAttribute("aria-hidden", virada ? "false" : "true");
        b.querySelector(".verso").setAttribute("aria-hidden", virada ? "true" : "false");
      });
      el.appendChild(b);
    });
  };

  /* ---------- Ordenar etapas ---------- */
  comp.ordenar = function (el, d, id) {
    el.innerHTML =
      '<div class="ordenar">' +
        '<div class="zona banco"><span class="rotulo">Etapas embaralhadas</span><div class="itens"></div></div>' +
        '<div class="zona seq"><span class="rotulo">Sua ordem</span><div class="itens"></div></div>' +
      "</div>" +
      '<div class="acoes"><button class="btn" type="button" disabled>Conferir ordem</button>' +
      '<button class="btn sec" type="button" hidden>Tentar de novo</button>' +
      '<span class="resultado" aria-live="polite"></span></div>' +
      '<div class="gab" hidden><span class="rotulo">A ordem da norma</span><ol class="gabarito"></ol></div>';
    var banco = el.querySelector(".banco .itens"), seq = el.querySelector(".seq .itens");
    var bts = el.querySelectorAll(".acoes .btn"), res = el.querySelector(".resultado");
    var gab = el.querySelector(".gab");
    el.querySelector(".gabarito").innerHTML = d.passos.map(function (p) {
      return "<li><span>" + p.t + " " + p.a + "</span></li>";
    }).join("");

    function botao(p, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "passo"; b.dataset.i = i;
      b.innerHTML = '<span class="num" aria-hidden="true"></span><span>' + p.t + "</span>";
      b.addEventListener("click", function () {
        if (b.parentNode === banco) seq.appendChild(b); else banco.appendChild(b);
        atualizar();
      });
      return b;
    }
    function atualizar() {
      seq.querySelectorAll(".passo").forEach(function (b, k) {
        b.querySelector(".num").textContent = k + 1;
        b.setAttribute("aria-label", "Posição " + (k + 1) + ": " + b.textContent.replace(/^\d+/, "") + ". Toque para devolver.");
      });
      banco.querySelectorAll(".passo").forEach(function (b) {
        b.querySelector(".num").textContent = "";
        b.removeAttribute("aria-label");
      });
      vazio(banco, "Todas as etapas estão na sua ordem.");
      vazio(seq, "Toque nas etapas na ordem em que acontecem.");
      bts[0].disabled = banco.querySelectorAll(".passo").length > 0;
    }
    function vazio(zona, txt) {
      var v = zona.querySelector(".zona-vazia");
      var tem = zona.querySelectorAll(".passo").length > 0;
      if (!tem && !v) { v = document.createElement("p"); v.className = "zona-vazia"; v.textContent = txt; zona.appendChild(v); }
      if (tem && v) v.remove();
    }
    function montar() {
      banco.innerHTML = ""; seq.innerHTML = "";
      var ordem = d.passos.map(function (p, i) { return i; });
      do { ordem = M.embaralhar(ordem); } while (ordem.every(function (v, k) { return v === k; }));
      ordem.forEach(function (i) { banco.appendChild(botao(d.passos[i], i)); });
      res.textContent = ""; gab.hidden = true; bts[0].hidden = false; bts[1].hidden = true;
      atualizar();
    }
    bts[0].addEventListener("click", function () {
      var ac = 0;
      seq.querySelectorAll(".passo").forEach(function (b, k) {
        var i = parseInt(b.dataset.i, 10);
        var certo = i === k;
        if (certo) ac++;
        b.disabled = true;
        b.classList.add(certo ? "certo" : "errado");
        if (!certo) {
          var s = document.createElement("span");
          s.className = "porque"; s.textContent = "Na norma, esta é a etapa " + (i + 1) + ".";
          b.appendChild(s);
        }
      });
      var n = d.passos.length;
      res.textContent = ac === n ? (d.perfeito || "Ordem perfeita.") : ac + " de " + n + " na posição certa.";
      gab.hidden = false; bts[0].hidden = true; bts[1].hidden = false;
    });
    bts[1].addEventListener("click", montar);
    montar();
  };

  /* ---------- Classificar casos ---------- */
  comp.classificar = function (el, d, id) {
    el.innerHTML = '<ol class="casos"></ol><div class="acoes"><span class="resultado" aria-live="polite"></span>' +
      '<button class="btn sec" type="button" hidden>Refazer</button></div>';
    var ol = el.querySelector(".casos"), res = el.querySelector(".resultado"), refazer = el.querySelector(".btn");
    var feitos, acertos;
    function montar() {
      feitos = 0; acertos = 0; ol.innerHTML = ""; res.textContent = ""; refazer.hidden = true;
      M.embaralhar(d.itens).forEach(function (it, k) {
        var li = document.createElement("li");
        li.className = "caso";
        var gid = id + "-caso-" + k;
        li.innerHTML = '<span id="' + gid + '">' + it.t + '</span><div class="escolhas" role="group" aria-labelledby="' + gid + '">' +
          d.opcoes.map(function (o, j) { return '<button class="escolha" type="button" data-j="' + j + '">' + o + "</button>"; }).join("") +
          '</div><span class="porque" hidden></span>';
        li.querySelectorAll(".escolha").forEach(function (b) {
          b.addEventListener("click", function () {
            var j = parseInt(b.dataset.j, 10), certo = j === it.c;
            li.querySelectorAll(".escolha").forEach(function (o) {
              o.disabled = true;
              var oj = parseInt(o.dataset.j, 10);
              if (oj === it.c) o.classList.add("correta");
              else if (oj === j) o.classList.add("marcada-errada");
            });
            var p = li.querySelector(".porque");
            p.innerHTML = "<b>" + (certo ? "Certo. " : "Era " + d.opcoes[it.c] + ". ") + "</b>" + it.e;
            p.hidden = false;
            feitos++; if (certo) acertos++;
            if (feitos === d.itens.length) {
              res.textContent = acertos + " de " + d.itens.length + " certos.";
              refazer.hidden = acertos === d.itens.length;
            }
          });
        });
        ol.appendChild(li);
      });
    }
    refazer.addEventListener("click", montar);
    montar();
  };

  /* ---------- Questionário ---------- */
  comp.quiz = function (el, d) {
    el.className = "quiz"; el.setAttribute("aria-live", "polite");
    var ordem, idx, acertos, letras = ["A", "B", "C", "D"];
    var fOk = ["Isso mesmo.", "Na mosca.", "Exato.", "Certíssimo.", "Muito bem.", "Correto."];
    var fErro = ["Quase.", "Não foi dessa vez.", "Vale rever esta.", "Ainda não."];
    if (window.PLAT) {
      el.innerHTML = '<p class="aviso">Carregando o seu progresso…</p>';
      window.PLAT.pronto(function () { if (!window.PLAT.jaMax(el)) iniciar(); });
      return;
    }
    function iniciar() {
      ordem = M.embaralhar(d.perguntas).map(function (p) {
        var opts = p.o.map(function (txt, i) { return { txt: txt, certa: i === p.c }; });
        return { q: p.q, opts: M.embaralhar(opts), e: p.e, a: p.a };
      });
      idx = 0; acertos = 0; pergunta();
    }
    function pergunta() {
      var p = ordem[idx];
      el.innerHTML =
        '<div class="quiz-topo"><span class="rotulo">Pergunta ' + (idx + 1) + " de " + ordem.length + '</span><span class="rotulo">Acertos: ' + acertos + "</span></div>" +
        '<div class="barra"><span style="width:' + (idx / ordem.length * 100) + '%"></span></div>' +
        "<h3>" + p.q + "</h3>" +
        '<div class="opcoes">' + p.opts.map(function (o, i) {
          return '<button class="opcao" type="button" data-i="' + i + '"><span class="letra">' + letras[i] + "</span><span>" + o.txt + "</span></button>";
        }).join("") + '</div><div class="fb"></div>';
      el.querySelectorAll(".opcao").forEach(function (b) {
        b.addEventListener("click", function () { responder(parseInt(b.dataset.i, 10)); });
      });
    }
    function responder(i) {
      var p = ordem[idx], certo = p.opts[i].certa;
      p.ok = certo;
      if (certo) acertos++;
      el.querySelectorAll(".opcao").forEach(function (b, j) {
        b.disabled = true;
        if (p.opts[j].certa) b.classList.add("correta");
        else if (j === i) b.classList.add("marcada-errada");
      });
      var ultima = idx === ordem.length - 1;
      el.querySelector(".fb").innerHTML =
        '<div class="explica ' + (certo ? "ok" : "erro") + '"><b class="v">' + (certo ? fOk[idx % fOk.length] : fErro[idx % fErro.length]) +
        "</b><span>" + p.e + "</span><span>" + p.a + "</span></div>" +
        '<div class="acoes" style="margin-top:0.8rem"><button class="btn" type="button">' + (ultima ? "Ver resultado" : "Próxima pergunta") + "</button></div>";
      el.querySelector(".quiz-topo span:last-child").textContent = "Acertos: " + acertos;
      var seguir = el.querySelector(".fb .btn");
      seguir.focus();
      seguir.addEventListener("click", function () { if (ultima) resultado(); else { idx++; pergunta(); } });
    }
    function resultado() {
      var pct = Math.round(acertos / ordem.length * 100);
      var max = acertos === ordem.length;
      el.innerHTML =
        '<span class="rotulo">Resultado do Bloco ' + d.n + "</span>" +
        '<div class="barra"><span style="width:100%"></span></div>' +
        '<div class="placar">' + acertos + "/" + ordem.length + "</div>" +
        "<p><b>" + pct + "% de acertos.</b> " + (max ? d.max : "Você decide se quer tentar de novo. As perguntas voltam em outra ordem.") + "</p>" +
        '<div class="acoes">' + (max ? "" : '<button class="btn" type="button">Refazer questionário</button>') + "</div>";
      var r = el.querySelector(".acoes .btn");
      if (r) r.addEventListener("click", iniciar);
      if (window.PLAT) {
        var erradas = ordem.filter(function (p) { return !p.ok; }).map(function (p) { return p.q.slice(0, 80); }).join(" | ");
        window.PLAT.registrar(acertos, ordem.length, el, erradas ? "Erradas: " + erradas : "", function (res) { if (res && res.max && r) r.hidden = true; });
      }
    }
    iniciar();
  };

  M.iniciar = function (B) {
    document.querySelectorAll("[data-comp]").forEach(function (el) {
      var tipo = el.dataset.comp, id = el.dataset.id || tipo;
      var dados = tipo === "quiz" ? B.quiz : (B[tipo] || {})[id];
      if (!comp[tipo] || !dados) { console.warn("Componente sem dados:", tipo, id); return; }
      comp[tipo](el, dados, id);
    });
    if (typeof B.extra === "function") B.extra(M);
  };

  window.M = M;
})();
