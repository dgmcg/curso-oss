/* Ligação do site com o serviço do Apps Script: entrada, progresso, navegação e gravação */
(function () {
  "use strict";
  var API = window.GGPCG_API;
  var K_SESSAO = "ggpcg_sessao_oss", K_APARELHO = "ggpcg_aparelho_oss";
  var ORDEM = ["bloco1", "bloco2", "bloco3", "bloco4", "bloco5", "bloco6", "jogo"];

  function ler(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function apagar(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

  /* Chamada ao serviço: POST simples (sem cabeçalhos extras) e sem cookies do Google */
  function api(acao, dados) {
    var corpo = { acao: acao };
    Object.keys(dados || {}).forEach(function (k) { corpo[k] = dados[k]; });
    return fetch(API, { method: "POST", body: JSON.stringify(corpo), credentials: "omit", redirect: "follow" })
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var j;
        try { j = JSON.parse(t); } catch (e) { throw new Error("O serviço do curso não respondeu como esperado. Tente de novo em instantes."); }
        if (j.erro) { var err = new Error(j.erro); err.codigo = j.codigo; throw err; }
        return j.v;
      }, function () { throw new Error("Sem conexão com o serviço do curso. Confira a internet e tente de novo."); });
  }

  window.GGPCG = {
    api: api, ler: ler, gravar: gravar, apagar: apagar, esc: esc,
    /* Setores presentes no ranking, em ordem alfabética ("Sem setor" por último) */
    setores: function (rk) {
      var vistos = {}, lista = [];
      rk.forEach(function (r) { if (r.setor && !vistos[r.setor]) { vistos[r.setor] = 1; lista.push(r.setor); } });
      return lista.sort(function (a, b) {
        if (a === "Sem setor") return 1; if (b === "Sem setor") return -1;
        return a.localeCompare(b, "pt-BR");
      });
    },
    /* Ranking só de um setor, com a posição dentro do setor (mesma regra de empate do geral) */
    noSetor: function (rk, setor) {
      if (!setor) return rk;
      var f = rk.filter(function (r) { return r.setor === setor; }).map(function (r) {
        var c = {}; for (var k in r) c[k] = r[k]; c.posGeral = r.pos; c.pos = r.posSetor; return c;
      });
      f.forEach(function (r) { r.empatado = f.some(function (o) { return o !== r && o.pos === r.pos; }); });
      return f;
    },
    /* Botões de filtro por setor; só aparecem quando há mais de um setor */
    chipsSetor: function (setores, atual) {
      if (setores.length < 2) return "";
      var b = function (valor, rotulo) {
        return '<button type="button" class="chip-setor" data-setor="' + esc(valor) + '" aria-pressed="' + (valor === atual) + '">' + esc(rotulo) + "</button>";
      };
      return '<div class="filtro-setor" role="group" aria-label="Filtrar o ranking por setor">' + b("", "Todos os setores") +
        setores.map(function (s) { return b(s, s); }).join("") + "</div>";
    },
    /* Nota no padrão brasileiro, com até 2 casas: 99,6 */
    num: function (n) { return n === null || n === undefined || n === "" ? "–" : Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 2 }); },
    K_SESSAO: K_SESSAO, K_APARELHO: K_APARELHO,
    aparelho: function () { return (navigator.userAgent || "").slice(0, 150); },
    faltam: function (ms) {
      var d = ms - Date.now();
      if (d <= 0) return "prazo encerrado";
      var dias = Math.floor(d / 86400000), horas = Math.floor(d % 86400000 / 3600000), min = Math.floor(d % 3600000 / 60000);
      if (dias >= 1) return "faltam " + dias + (dias === 1 ? " dia" : " dias") + (horas ? " e " + horas + " h" : "");
      if (horas >= 1) return "faltam " + horas + " h e " + min + " min";
      return "faltam " + min + " min";
    }
  };

  var pagina = document.body && document.body.getAttribute("data-pagina");
  if (!pagina || pagina === "entrada" || pagina === "painel") return;

  /* ---------- Páginas do curso ---------- */
  var D = null, fila = [];
  function url(p) { return p + ".html"; }
  function proximo(item) { var i = ORDEM.indexOf(item); return i >= 0 && i < ORDEM.length - 1 ? ORDEM[i + 1] : null; }
  function linkProximo(item) {
    var p = proximo(item);
    return '<div class="acoes">' + (p ? '<a class="btn" href="' + esc(url(p)) + '">Ir para ' + esc(D.nomes[p]) + "</a>" : "") +
      '<a class="btn sec" href="inicio.html">Voltar ao início</a></div>';
  }

  function telaAviso(titulo, texto, botao) {
    var main = document.querySelector("main") || document.body;
    main.innerHTML = '<section class="secao"><h1>' + esc(titulo) + "</h1><p>" + esc(texto) + "</p>" +
      (botao ? '<div class="acoes"><a class="btn" href="index.html">' + esc(botao) + "</a></div>" : "") + "</section>";
  }

  function irParaEntrada() { location.replace("index.html"); }

  /* Sessão vencida? Entra de novo pelo aparelho lembrado, sem a pessoa perceber */
  function reentrar() {
    var token = ler(K_APARELHO);
    if (!token) return Promise.reject(new Error("sem-aparelho"));
    return api("entrarComDispositivo", { token: token }).then(function (r) {
      if (!r || !r.ok) { apagar(K_APARELHO); throw new Error("sem-aparelho"); }
      gravar(K_SESSAO, r.sessao);
      return r.sessao;
    });
  }

  function carregar(tentouReentrar) {
    var sessao = ler(K_SESSAO);
    var passo = sessao ? Promise.resolve(sessao) : reentrar();
    passo.then(function (s) { return api("dados", { sessao: s, pagina: pagina }); })
      .then(function (d) {
        D = d;
        window.PLAT.dados = d;
        /* fora da promessa: um erro numa página não vira "não foi possível carregar" */
        setTimeout(function () {
          montarMoldura();
          var f = fila; fila = [];
          f.forEach(function (fn) { fn(D); });
        }, 0);
      })
      .catch(function (e) {
        if (e.message === "sem-aparelho") { irParaEntrada(); return; }
        if (e.codigo === "sessao" && !tentouReentrar) {
          apagar(K_SESSAO);
          reentrar().then(function () { carregar(true); }, irParaEntrada);
          return;
        }
        if (e.codigo === "sessao") { irParaEntrada(); return; }
        if (e.codigo === "fechado") { telaAviso("Curso fechado", e.message + " Se precisar de mais tempo, fale com o Ivson."); return; }
        telaAviso("Não foi possível carregar", e.message, "Tentar de novo");
      });
  }

  function montarMoldura() {
    var main = document.querySelector("main.pagina");
    if (main && pagina !== "inicio") {
      var nav = document.createElement("nav");
      nav.className = "plat-nav";
      nav.setAttribute("aria-label", "Navegação do curso");
      nav.innerHTML = '<a href="inicio.html">← Início do curso</a><span>' + esc(D.nome) +
        (D.janela && D.janela.fechamento ? " · aberto até " + esc(D.janela.fechamento) : "") + "</span>";
      main.insertBefore(nav, main.firstChild);
    }
    var rod = document.querySelector(".rodape");
    if (rod && D.item) {
      Array.prototype.slice.call(rod.children).forEach(function (sp) {
        if (sp.tagName !== "SPAN") return;
        var t = sp.textContent.trim();
        if (/^Versão de demonstração/.test(t)) sp.textContent = "Seu resultado é gravado quando você vê a nota. Vale a sua melhor tentativa.";
        else if (/^Norma vigente em/.test(t) && D.normaVigente) sp.innerHTML = "<b>Norma vigente em:</b> " + esc(D.normaVigente) + ".";
        else if (/^(Próximo|Fim da trilha)/.test(t)) sp.remove();
      });
      var div = document.createElement("div");
      div.className = "plat-proximo";
      div.innerHTML = linkProximo(D.item);
      rod.appendChild(div);
    }
  }

  window.PLAT = {
    dados: null,
    url: url,
    pronto: function (fn) { if (D) fn(D); else fila.push(fn); },
    /* Se a pessoa já tem nota máxima neste item, mostra o aviso no lugar do questionário ou do jogo */
    jaMax: function (el) {
      var p = D && D.item && D.progresso[D.item];
      if (!p || p.melhor === null || p.melhor < p.total) return false;
      var placar = D.item === "jogo" ? GGPCG.num(p.melhor) + " de 100" : p.melhor + " de " + p.total;
      el.innerHTML = '<div class="plat-concluido"><span class="rotulo">Concluído</span><b>Você já fez a nota máxima aqui: ' + placar + ".</b>" +
        "<span>Não precisa refazer. O conteúdo da página continua disponível para consulta.</span>" + linkProximo(D.item) + "</div>";
      return true;
    },
    /* Grava a tentativa. el = onde mostrar o status; cb recebe a resposta */
    registrar: function (acertos, total, el, detalhe, cb) {
      var s;
      if (el.classList && el.classList.contains("status-envio")) s = el;
      else { s = document.createElement("p"); el.appendChild(s); }
      s.classList.add("plat-status");
      function enviar(jaReentrou) {
        s.classList.remove("ok", "erro");
        s.textContent = "Gravando sua tentativa...";
        api("registrarTentativa", { sessao: ler(K_SESSAO), item: D.item, acertos: acertos, total: total, detalhe: detalhe || "" })
          .then(function (r) {
            if (r && r.ok) {
              s.classList.add("ok");
              var placar = D.item === "jogo" ? GGPCG.num(r.melhor) + " de 100" : r.melhor + " de " + r.total;
              s.textContent = "Tentativa nº " + r.tentativa + " gravada. Sua melhor nota aqui: " + placar + (r.max ? ". Nota máxima!" : ".");
            } else {
              s.classList.add("erro");
              s.textContent = (r && r.motivo) || "A tentativa não foi gravada.";
            }
            if (cb) cb(r);
          })
          .catch(function (e) {
            if (e.codigo === "sessao" && !jaReentrou) { reentrar().then(function () { enviar(true); }, falhou); return; }
            falhou(e);
          });
        function falhou(e) {
          s.classList.add("erro");
          s.innerHTML = "Não foi possível gravar: " + esc(e && e.message ? e.message : e) +
            ' <button class="btn sec" type="button">Tentar gravar de novo</button>';
          s.querySelector("button").addEventListener("click", function () { enviar(false); });
        }
      }
      enviar(false);
    },
    /* "Não é você?": esquece o aparelho e volta à entrada */
    sair: function () {
      var t = ler(K_APARELHO);
      apagar(K_APARELHO); apagar(K_SESSAO);
      var fim = function () { location.replace("index.html"); };
      if (t) api("esquecerAparelho", { token: t }).then(fim, fim); else fim();
    }
  };

  carregar(false);
})();
