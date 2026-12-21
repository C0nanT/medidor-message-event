// Medidor de acessos a MessageEvent.data
// Roda no "MAIN world" da página (necessário para alterar o protótipo que a página usa).
// Só conta acessos. Não lê, registra, guarda nem envia o valor de .data.
(() => {
  "use strict";

  const proto = MessageEvent.prototype;
  const descritorOriginal = Object.getOwnPropertyDescriptor(proto, "data");

  let contador = 0;
  let ativo = false;
  let getterEnvoltorio = null;

  function ligar() {
    if (ativo) return true;
    if (
      !descritorOriginal ||
      typeof descritorOriginal.get !== "function" ||
      !descritorOriginal.configurable
    ) {
      return false; // não dá para instrumentar com segurança
    }
    const getOriginal = descritorOriginal.get;
    getterEnvoltorio = function () {
      contador++;
      // Devolve exatamente o que o getter original devolve, sem tocar no valor.
      return getOriginal.call(this);
    };
    Object.defineProperty(proto, "data", {
      get: getterEnvoltorio,
      set: descritorOriginal.set,
      enumerable: descritorOriginal.enumerable,
      configurable: true,
    });
    ativo = true;
    return true;
  }

  function desligar() {
    if (!ativo) return true;
    const atual = Object.getOwnPropertyDescriptor(proto, "data");
    // Só restaura se o nosso envoltório ainda estiver instalado,
    // para não sobrescrever algo que a página tenha definido depois.
    if (!atual || atual.get !== getterEnvoltorio) {
      ativo = false;
      getterEnvoltorio = null;
      return false;
    }
    Object.defineProperty(proto, "data", descritorOriginal);
    ativo = false;
    getterEnvoltorio = null;
    return true;
  }

  const instalado = ligar();

  // ---------- Indicador visível ----------
  function montarIndicador() {
    const host = document.createElement("div");
    host.setAttribute("data-medidor-messageevent", "");
    host.style.cssText =
      "all:initial;position:fixed;z-index:2147483647;";
    const raiz = host.attachShadow({ mode: "open" });
    raiz.innerHTML = `
      <style>
        .caixa{position:fixed;right:12px;bottom:12px;font:12px/1.4 system-ui,sans-serif;
          background:#111;color:#fff;border:2px solid #f5a623;border-radius:8px;
          padding:8px 10px;box-shadow:0 2px 8px rgba(0,0,0,.4);min-width:210px}
        .titulo{font-weight:600;color:#f5a623;margin-bottom:4px}
        .num{font-size:18px;font-weight:700;font-variant-numeric:tabular-nums}
        button{margin-top:6px;font:inherit;cursor:pointer;border:0;border-radius:4px;
          padding:4px 8px;background:#f5a623;color:#111}
        .estado{opacity:.8}
      </style>
      <div class="caixa">
        <div class="titulo">● Medidor MessageEvent.data</div>
        <div>Acessos nesta sessão: <span class="num">0</span></div>
        <div class="estado"></div>
        <button type="button"></button>
      </div>`;

    const num = raiz.querySelector(".num");
    const estado = raiz.querySelector(".estado");
    const botao = raiz.querySelector("button");

    let aviso = instalado ? "" : "Não foi possível instrumentar (descritor não configurável)";

    function render() {
      num.textContent = String(contador);
      botao.textContent = ativo ? "Desligar e restaurar" : "Religar medição";
      estado.textContent = aviso || (ativo
        ? "Medição ativa"
        : "Medição desligada (descritor original restaurado)");
    }

    botao.addEventListener("click", () => {
      if (ativo) {
        aviso = desligar() ? "" : "Outro código alterou o descritor; não restaurado";
      } else {
        aviso = ligar() ? "" : "Não foi possível instrumentar (descritor não configurável)";
      }
      render();
    });

    // Atualiza a tela periodicamente, não a cada acesso (evita custo extra).
    setInterval(render, 500);
    render();
    (document.body || document.documentElement).appendChild(host);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", montarIndicador, { once: true });
  } else {
    montarIndicador();
  }
})();
