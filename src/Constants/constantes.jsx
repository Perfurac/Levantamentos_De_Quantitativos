
import { HardHat, X } from "lucide-react";

/* ───────────── Constantes ───────────── */

export const LOGO = "https://perfurac.com.br/wp-content/uploads/2023/08/Logo-Perfurac-70-2.png";

export const RED = "#af1e24";

export const SERVICOS = [
  "Hélice Contínua", "Perfil Metálico", "Escavada", "Tirante", "Reforço",
  "Parede Diafragma", "Solo Grampeado", "Longarinas", "Raiz", "Pré Moldado", "Aluguel de Bombas"
];

export const PRECIFICADORES = ["Angela", "Alberto"];

export const SERVICO_COR = {
  "Hélice Contínua": "#2563eb", "Perfil Metálico": "#475569", "Escavada": "#92400e", "Tirante": "#7c3aed",
  "Reforço": "#0d9488", "Parede Diafragma": "#db2777", "Solo Grampeado": "#4d7c0f", "Longarinas": "#ea580c",
  "Raiz": "#0891b2", "Pré Moldado": "#c026d3", "Aluguel de Bombas": "#ca8a04",
};

export const corServico = (sv) => SERVICO_COR[sv] || "#475569";

export const UNIDADES = ["m", "un", "m²", "m³", "kg", "t", "diária", "mês"];

export const SERVICO_UN = {
  "Hélice Contínua": "m", "Perfil Metálico": "m", "Escavada": "m", "Tirante": "un", "Reforço": "un",
  "Parede Diafragma": "m²", "Solo Grampeado": "un", "Longarinas": "m", "Raiz": "m", "Pré Moldado": "m", "Aluguel de Bombas": "diária",
};

export const SERVICO_TIPO = {
  "Hélice Contínua": "diametro", "Raiz": "diametro", "Escavada": "diametro",
  "Pré Moldado": "diametro", "Perfil Metálico": "tala"
};

export const fmtN = (n) => Number(n).toLocaleString("pt-BR");

export const normQ = (q) => {
  if (!q) return null;

  if (Array.isArray(q.itens)) {
    const t = Math.round(q.itens.reduce((a, i) => a + (Number(i.m) || 0), 0) * 100) / 100;
    return t > 0 ? { qtd: t, un: "m" } : null;
  }

  return q.qtd !== "" && q.qtd != null && !isNaN(Number(q.qtd)) ? q : null;
};

export const qtdValida = (q) => !!normQ(q);

export const qtdTxt = (q) => {
  const n = normQ(q);
  return n ? `${fmtN(n.qtd)} ${n.un}` : "";
};

export const somaQtd = (itens, sv) => {
  const t = {};

  itens.forEach((l) => {
    const n = normQ(l.quantidades?.[sv]);
    if (n) t[n.un] = (t[n.un] || 0) + Number(n.qtd);
  });

  return Object.entries(t).map(([u, v]) =>
    `${fmtN(Math.round(v * 100) / 100)} ${u}`
  ).join(" + ");
};

export const estaAguardando = (l) =>
  !!(l.aguardandoCliente && !(l.precificacao && l.precificadores?.length));

export const estaAnalise = (l) =>
  !!(l.analiseInterna && !(l.precificacao && l.precificadores?.length));

export const temQuant = (l) =>
  Object.values(l.quantidades || {}).some((q) => normQ(q));

export const novoQ = (sv) =>
  SERVICO_TIPO[sv]
    ? { itens: [{ d: "", m: "" }] }
    : { qtd: "", un: SERVICO_UN[sv] || "un" };

export const qDe = (quant, sv) => {
  const q = quant?.[sv];

  if (SERVICO_TIPO[sv]) {
    if (q?.itens) return q;
    if (qtdValida(q)) return { itens: [{ d: "", m: String(q.qtd) }] };
    return novoQ(sv);
  }

  return q || novoQ(sv);
};

export const EXTRAS = {
  analiseInterna: false,
  aguardandoCliente: false,
  quantidades: {},
  precificadores: [],
  solicitante: "",
  email: "",
  telefone: "",
  temProjeto: false,
  temSondagem: false,
  revisao: false,
  dataAprovacao: ""
};

export const STATUS = ["Cotada", "Aprovado", "Reprovado"];

export const STATUS_SEL = {
  Cotada: "border-amber-500 bg-amber-400 text-[#111111]",
  Aprovado: "border-green-700 bg-green-600 text-white",
  Reprovado: "border-[#af1e24] bg-[#af1e24] text-white",
};

export const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

export const hoje = () => new Date().toISOString().slice(0, 10);

export const mesAtual = () => hoje().slice(0, 7);

export const fmtData = (d) => (d ? d.split("-").reverse().join("/") : "—");

export const fmtTs = (ts) =>
  ts?.toDate ? ts.toDate().toLocaleString("pt-BR") : "—";

export const mesDe = (l) =>
  (l.dataLevantamento || l.dataPedido || "").slice(0, 7);

export const inputCls = "w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-[#111111] shadow-inner outline-none transition focus:border-[#af1e24] focus:bg-white focus:ring-4 focus:ring-[#af1e24]/15";

export const btnPrimary = "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#c8262d] to-[#af1e24] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_18px_-6px_rgba(175,30,36,.65),inset_0_1px_0_rgba(255,255,255,.25)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_24px_-8px_rgba(175,30,36,.7),inset_0_1px_0_rgba(255,255,255,.25)] active:translate-y-0 active:scale-[.98] disabled:opacity-50 disabled:hover:translate-y-0";

export const btnGhost = "inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#111111] shadow-sm transition hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-md active:scale-[.98]";

/* ───────────── Componentes ───────────── */

export const Marca = ({ light }) => (
  <div className="flex items-center gap-2">
    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#d62d34] to-[#8f181d] text-white shadow-lg shadow-[#af1e24]/40 ring-1 ring-white/20">
      <HardHat size={20} />
    </span>
    <span className={`text-xl font-extrabold tracking-tight ${light ? "text-white" : "text-[#111111]"}`}>
      Perfurac
    </span>
  </div>
);

export const LogoPill = ({ size = "h-14 w-14" }) => (
  <span className={`inline-flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1.5 shadow-lg ring-2 ring-[#af1e24]`}>
    <img src={LOGO} alt="Perfurac" className="h-full w-full object-contain" />
  </span>
);

export const Modal = ({ title, onClose, children, wide, logo }) => (
  <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
    <div className={`pop my-6 w-full overflow-hidden ${wide ? "max-w-4xl" : "max-w-md"} rounded-2xl bg-white shadow-[0_40px_80px_-20px_rgba(0,0,0,.6)]`}>
      <div className="flex items-center justify-between border-b-2 border-[#af1e24] bg-gradient-to-r from-[#111111] to-[#2a2a2a] px-5 py-3.5 text-white">
        <div className="flex items-center gap-3">
          {logo && <LogoPill size="h-11 w-11" />}
          <h3 className="font-semibold">{title}</h3>
        </div>
        <button onClick={onClose} aria-label="Fechar">
          <X size={20} />
        </button>
      </div>
      <div className="p-5">{children}</div>
    </div>
  </div>
);

export const Campo = ({ label, children }) => (
  <label className="block text-sm font-medium text-[#1f1f1f]">
    <span className="mb-1 block">{label}</span>
    {children}
  </label>
);
