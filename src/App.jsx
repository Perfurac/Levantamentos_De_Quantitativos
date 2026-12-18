import React, { useState, useEffect, useMemo, useRef } from "react";
import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import {
  getFirestore, collection, doc, getDoc, setDoc, addDoc, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, serverTimestamp, increment, deleteField, limit,
} from "firebase/firestore";
import {
  getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut, verifyPasswordResetCode, confirmPasswordReset,
} from "firebase/auth";
import {
  Plus, Search, Pencil, Trash2, LogOut, Users, History, X, Check, CheckCircle2,
  XCircle, Clock, FileText, BarChart3, Eye, EyeOff, FileDown, Mail, Phone, RefreshCw, Ruler, ArrowLeft, KeyRound, MapPin, Calendar, User, Lock, HardHat, AlertTriangle, Send, Trophy,
} from "lucide-react";

/* ───────────── Firebase ───────────── */
const firebaseConfig = {
  apiKey: "AIzaSyDlUj2-VwHC5K9WO21PPMkKWTXTeO6-Ai0",
  authDomain: "levantamento-proposta.firebaseapp.com",
  projectId: "levantamento-proposta",
  storageBucket: "levantamento-proposta.firebasestorage.app",
  messagingSenderId: "363227839978",
  appId: "1:363227839978:web:c7d8a31ab26de0a029c693",
  measurementId: "G-M0BCMS6LP9",
};
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
auth.languageCode = "pt-BR";
// App secundário: cria contas e envia e-mails sem derrubar a sessão de quem está logado
const authSec = getAuth(initializeApp(firebaseConfig, "secundario"));
authSec.languageCode = "pt-BR";
isSupported().then((ok) => ok && getAnalytics(app)).catch(() => {});

/* ───────────── Constantes ───────────── */
const LOGO = "https://perfurac.com.br/wp-content/uploads/2023/08/Logo-Perfurac-70-2.png";
const RED = "#af1e24";
const SERVICOS = ["Hélice Contínua", "Perfil Metálico", "Escavada", "Tirante", "Reforço",
  "Parede Diafragma", "Solo Grampeado", "Longarinas", "Raiz", "Pré Moldado", "Aluguel de Bombas"];
const PRECIFICADORES = ["Angela", "Alberto"];
const SERVICO_COR = {
  "Hélice Contínua": "#2563eb", "Perfil Metálico": "#475569", "Escavada": "#92400e", "Tirante": "#7c3aed",
  "Reforço": "#0d9488", "Parede Diafragma": "#db2777", "Solo Grampeado": "#4d7c0f", "Longarinas": "#ea580c",
  "Raiz": "#0891b2", "Pré Moldado": "#c026d3", "Aluguel de Bombas": "#ca8a04",
};
const corServico = (sv) => SERVICO_COR[sv] || "#475569";
const UNIDADES = ["m", "un", "m²", "m³", "kg", "t", "diária", "mês"];
const SERVICO_UN = {
  "Hélice Contínua": "m", "Perfil Metálico": "m", "Escavada": "m", "Tirante": "un", "Reforço": "un",
  "Parede Diafragma": "m²", "Solo Grampeado": "un", "Longarinas": "m", "Raiz": "m", "Pré Moldado": "m", "Aluguel de Bombas": "diária",
};
const SERVICO_TIPO = { "Hélice Contínua": "diametro", "Raiz": "diametro", "Escavada": "diametro", "Pré Moldado": "diametro", "Perfil Metálico": "tala" };
const fmtN = (n) => Number(n).toLocaleString("pt-BR");
const normQ = (q) => {
  if (!q) return null;
  if (Array.isArray(q.itens)) {
    const t = Math.round(q.itens.reduce((a, i) => a + (Number(i.m) || 0), 0) * 100) / 100;
    return t > 0 ? { qtd: t, un: "m" } : null;
  }
  return q.qtd !== "" && q.qtd != null && !isNaN(Number(q.qtd)) ? q : null;
};
const qtdValida = (q) => !!normQ(q);
const qtdTxt = (q) => { const n = normQ(q); return n ? `${fmtN(n.qtd)} ${n.un}` : ""; };
const somaQtd = (itens, sv) => {
  const t = {};
  itens.forEach((l) => { const n = normQ(l.quantidades?.[sv]); if (n) t[n.un] = (t[n.un] || 0) + Number(n.qtd); });
  return Object.entries(t).map(([u, v]) => `${fmtN(Math.round(v * 100) / 100)} ${u}`).join(" + ");
};
const parcialInfo = (l) =>
  l.status === "Aprovado" && l.tipoAprovacao === "parcial" ? { lista: l.aprovados || [], ring: "ring-green-500" }
    : l.status === "Proposta enviada" && l.tipoProposta === "parcial" ? { lista: l.propostaServicos || [], ring: "ring-teal-700" } : null;
const estaAguardando = (l) => !!(l.aguardandoCliente && !(l.precificacao && l.precificadores?.length));
const statusEfetivo = (l) => (l.status === "Cotada" && estaAguardando(l) ? "Em andamento" : l.status);
const estaAnalise = (l) => !!(l.analiseInterna && !(l.precificacao && l.precificadores?.length));
const temQuant = (l) => Object.values(l.quantidades || {}).some((q) => normQ(q));
const novoQ = (sv) => (SERVICO_TIPO[sv] ? { itens: [{ d: "", m: "" }] } : { qtd: "", un: SERVICO_UN[sv] || "un" });
const qDe = (quant, sv) => {
  const q = quant?.[sv];
  if (SERVICO_TIPO[sv]) { if (q?.itens) return q; if (qtdValida(q)) return { itens: [{ d: "", m: String(q.qtd) }] }; return novoQ(sv); }
  return q || novoQ(sv);
};
const EXTRAS = { dataProposta: "", tipoProposta: "total", propostaServicos: [], analiseInterna: false, aguardandoCliente: false, quantidades: {}, precificadores: [], solicitante: "", email: "", telefone: "", temProjeto: false, temSondagem: false, revisao: false, dataAprovacao: "" };
const STATUS = ["Cotada", "Proposta enviada", "Aprovado", "Reprovado"];
const STATUS_SEL = {
  Cotada: "border-amber-500 bg-amber-400 text-[#111111]",
  "Em andamento": "border-orange-700 bg-orange-600 text-white",
  "Proposta enviada": "border-teal-800 bg-teal-700 text-white",
  Aprovado: "border-green-700 bg-green-600 text-white",
  Reprovado: "border-[#af1e24] bg-[#af1e24] text-white",
};
const MESES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const hoje = () => new Date().toISOString().slice(0, 10);
const mesAtual = () => hoje().slice(0, 7);
const fmtData = (d) => (d ? d.split("-").reverse().join("/") : "—");
const fmtTs = (ts) => (ts?.toDate ? ts.toDate().toLocaleString("pt-BR") : "—");
const mesDe = (l) => (l.dataLevantamento || l.dataPedido || "").slice(0, 7);

const inputCls = "w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-[#111111] shadow-inner outline-none transition focus:border-[#af1e24] focus:bg-white focus:ring-4 focus:ring-[#af1e24]/15";
const btnPrimary = "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#c8262d] to-[#af1e24] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_18px_-6px_rgba(175,30,36,.65),inset_0_1px_0_rgba(255,255,255,.25)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_24px_-8px_rgba(175,30,36,.7),inset_0_1px_0_rgba(255,255,255,.25)] active:translate-y-0 active:scale-[.98] disabled:opacity-50 disabled:hover:translate-y-0";
const btnGhost = "inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#111111] shadow-sm transition hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-md active:scale-[.98]";

const Marca = ({ light }) => (
  <div className="flex items-center gap-2">
    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#d62d34] to-[#8f181d] text-white shadow-lg shadow-[#af1e24]/40 ring-1 ring-white/20"><HardHat size={20} /></span>
    <span className={`text-xl font-extrabold tracking-tight ${light ? "text-white" : "text-[#111111]"}`}>Perfurac</span>
  </div>
);

const LogoPill = ({ size = "h-14 w-14" }) => (
  <span className={`inline-flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1.5 shadow-lg ring-2 ring-[#af1e24]`}>
    <img src={LOGO} alt="Perfurac" className="h-full w-full object-contain" />
  </span>
);

const Modal = ({ title, onClose, children, wide, logo }) => (
  <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
    <div className={`pop my-6 w-full overflow-hidden ${wide ? "max-w-4xl" : "max-w-md"} rounded-2xl bg-white shadow-[0_40px_80px_-20px_rgba(0,0,0,.6)]`}>
      <div className="flex items-center justify-between border-b-2 border-[#af1e24] bg-gradient-to-r from-[#111111] to-[#2a2a2a] px-5 py-3.5 text-white">
        <div className="flex items-center gap-3">{logo && <LogoPill size="h-11 w-11" />}<h3 className="font-semibold">{title}</h3></div>
        <button onClick={onClose} aria-label="Fechar"><X size={20} /></button>
      </div>
      <div className="p-5">{children}</div>
    </div>
  </div>
);

const Campo = ({ label, children }) => (
  <label className="block text-sm font-medium text-[#1f1f1f]">
    <span className="mb-1 block">{label}</span>{children}
  </label>
);

/* ───────────── Log de auditoria ───────────── */
const registrarLog = (usuario, acao, detalhes, extra = {}) =>
  addDoc(collection(db, "logs"), { data: serverTimestamp(), usuario: usuario.nome + " (" + usuario.login + ")", acao, detalhes, ...extra });

/* ───────────── Autenticação (Firebase Auth + Firestore) ───────────── */
const erroAuth = (e) => {
  if (e?.message === "timeout") return "O banco de dados não respondeu a tempo. Verifique a internet e tente novamente.";
  switch (e?.code) {
    case "auth/network-request-failed": return "Sem conexão com a internet. Tente novamente.";
    case "auth/too-many-requests": return 'Muitas tentativas. Aguarde alguns minutos ou use "Esqueci minha senha".';
    case "auth/email-already-in-use": return "Este e-mail já está em uso.";
    case "auth/weak-password": return "A senha precisa ter pelo menos 6 caracteres.";
    case "auth/invalid-email": return "E-mail inválido.";
    case "auth/operation-not-allowed": return "O login por e-mail/senha não está ativado no Firebase Authentication.";
    default: return "Não foi possível conectar ao banco. Verifique as regras do Firestore e a conexão.";
  }
};
const mascarar = (email) => { const [u, d] = String(email).split("@"); return `${u.slice(0, 2)}***@${d}`; };
const ERROS_FATAIS = ["auth/network-request-failed", "auth/too-many-requests", "auth/operation-not-allowed"];

// Valida login/senha. Usuários antigos (senha no Firestore) são migrados para o Auth quando têm e-mail.
async function autenticar(login, senha) {
  const id = login.trim().toLowerCase();
  const ref = doc(db, "usuarios", id);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const u = snap.data();
  const pub = { id, nome: u.nome, login: u.login || id, perfil: u.perfil, email: u.email || "" };
  if (u.email) {
    try {
      await signInWithEmailAndPassword(auth, u.email, senha);
      if (u.senha !== undefined) updateDoc(ref, { senha: deleteField() }).catch(() => {});
      return pub;
    } catch (e) { if (ERROS_FATAIS.includes(e.code)) throw e; }
  }
  if (u.senha !== undefined && u.senha === senha) {
    if (u.email) {
      try {
        await createUserWithEmailAndPassword(auth, u.email, senha);
        updateDoc(ref, { senha: deleteField() }).catch(() => {});
      } catch (e) { if (ERROS_FATAIS.includes(e.code)) throw e; }
    }
    return pub;
  }
  return null;
}

// Garante que existe conta no Auth para o e-mail e dispara o e-mail de redefinição.
async function enviarRedefinicao(email) {
  try {
    const temp = Array.from(crypto.getRandomValues(new Uint8Array(18)), (n) => n.toString(36)).join("") + "Aa1";
    await createUserWithEmailAndPassword(authSec, email, temp);
    await signOut(authSec);
  } catch (e) { if (e.code !== "auth/email-already-in-use") throw e; }
  await sendPasswordResetEmail(authSec, email);
}

async function pedirRecuperacao(login) {
  const snap = await getDoc(doc(db, "usuarios", login.trim().toLowerCase()));
  if (!snap.exists()) return { status: "nao-existe" };
  const email = snap.data().email;
  if (!email) return { status: "sem-email" };
  await enviarRedefinicao(email);
  return { status: "enviado", email };
}

/* ───────────── Layout das telas de autenticação ───────────── */
function AuthShell({ icone, titulo, sub, children }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0d0d0d] p-4">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-[#af1e24]/40 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[30rem] w-[30rem] rounded-full bg-[#af1e24]/25 blur-[120px]" />
      <div className="pop relative w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-white shadow-[0_40px_90px_-20px_rgba(0,0,0,.85)]">
        <div className="relative overflow-hidden bg-gradient-to-br from-[#111111] to-[#2a2a2a] px-8 pb-12 pt-8">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#af1e24]/50 blur-3xl" />
          <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#d62d34] to-[#af1e24]" />
          <div className="relative mx-auto flex h-32 w-32 items-center justify-center overflow-hidden rounded-full bg-white p-3 shadow-[0_18px_40px_-12px_rgba(175,30,36,.65)] ring-4 ring-[#af1e24]">
            <img src={LOGO} alt="Perfurac Engenharia de Fundações" className="h-full w-full object-contain" />
          </div>
        </div>
        <div className="px-8 pb-8">
          <div className="relative -mt-7 mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#d62d34] to-[#8f181d] text-white shadow-lg shadow-[#af1e24]/40 ring-4 ring-white">{icone}</div>
          <h2 className="mt-3 text-center text-2xl font-extrabold text-[#111111]">{titulo}</h2>
          <p className="mt-1 text-center text-sm text-gray-500">{sub}</p>
          <div className="mt-6">{children}</div>
          <p className="mt-6 text-center text-xs text-gray-400">Fides - Honor - Labor</p>
        </div>
      </div>
    </div>
  );
}

const SenhaInput = ({ value, onChange, mostrar, onToggle, placeholder }) => (
  <div className="relative">
    <Lock size={16} className="absolute left-3 top-3 text-gray-400" />
    <input type={mostrar ? "text" : "password"} className={inputCls + " pl-9 pr-11"} value={value} onChange={onChange} placeholder={placeholder} autoComplete="new-password" required />
    {onToggle && (
      <button type="button" onClick={onToggle} aria-label={mostrar ? "Ocultar senha" : "Mostrar senha"} className="absolute right-2 top-1.5 rounded-lg p-1.5 text-gray-400 transition hover:bg-[#af1e24]/10 hover:text-[#af1e24]">
        {mostrar ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    )}
  </div>
);

/* ───────────── Esqueci minha senha ───────────── */
function RecuperarSenha({ loginInicial, onVoltar }) {
  const [login, setLogin] = useState(loginInicial || "");
  const [erro, setErro] = useState("");
  const [estado, setEstado] = useState(null);
  const [enviado, setEnviado] = useState("");
  const [espera, setEspera] = useState(0);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const limite = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms));

  useEffect(() => {
    if (espera <= 0) return;
    const t = setTimeout(() => setEspera((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [espera]);

  const enviar = async (e) => {
    e?.preventDefault();
    if (estado) return;
    setErro("");
    const inicio = Date.now();
    setEstado({ fase: "loading", textos: { loading: "Enviando e-mail...", sub: "Preparando o link de recuperação. Aguarde.", ok: "E-mail enviado!", okSub: "Verifique sua caixa de entrada." } });
    try {
      const r = await Promise.race([pedirRecuperacao(login), limite(25000)]);
      if (r.status !== "enviado") {
        setEstado(null);
        setErro(r.status === "sem-email" ? "Este usuário não tem e-mail cadastrado. Peça ao administrador (master) para cadastrar." : "Login não encontrado.");
        return;
      }
      const falta = 2000 - (Date.now() - inicio);
      if (falta > 0) await sleep(falta);
      setEstado({ fase: "ok", textos: { ok: "E-mail enviado!", okSub: "Verifique sua caixa de entrada." } });
      await sleep(900);
      setEstado(null); setEnviado(mascarar(r.email)); setEspera(30);
    } catch (err) { setEstado(null); setErro(erroAuth(err)); }
  };

  return (
    <>
      {enviado ? (
        <AuthShell icone={<Mail size={26} />} titulo="Verifique seu e-mail" sub={`Enviamos o link de recuperação para ${enviado}`}>
          <div className="rounded-xl border border-gray-200 bg-[#f8f9fa] p-3.5 text-sm text-gray-600">
            <ul className="space-y-2">
              {["Confira também a caixa de spam ou lixo eletrônico.", "O link vale por tempo limitado e só pode ser usado uma vez.", "Não recebeu? Você pode reenviar em instantes."].map((t) => (
                <li key={t} className="flex gap-2"><CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#af1e24]" />{t}</li>
              ))}
            </ul>
          </div>
          {erro && <p className="mt-3 flex items-center gap-2 text-sm text-[#af1e24]"><AlertTriangle size={16} />{erro}</p>}
          <div className="mt-5 space-y-2">
            <button type="button" className={btnPrimary + " w-full"} onClick={onVoltar}><ArrowLeft size={16} />Voltar ao login</button>
            <button type="button" className={btnGhost + " w-full disabled:cursor-not-allowed disabled:opacity-50"} disabled={espera > 0 || !!estado} onClick={() => enviar()}>
              {espera > 0 ? `Reenviar e-mail em ${espera}s` : "Reenviar e-mail"}
            </button>
          </div>
        </AuthShell>
      ) : (
        <AuthShell icone={<KeyRound size={26} />} titulo="Esqueceu a senha?" sub="Sem problema! Informe seu login e enviaremos um link para criar uma nova senha.">
          <form onSubmit={enviar} className="space-y-4">
            <Campo label="Login">
              <div className="relative"><User size={16} className="absolute left-3 top-3 text-gray-400" />
                <input className={inputCls + " pl-9"} value={login} onChange={(e) => setLogin(e.target.value)} autoFocus required /></div>
            </Campo>
            {erro && <p className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-[#af1e24]"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{erro}</p>}
            <button className={btnPrimary + " w-full text-base"} disabled={!!estado}><Mail size={16} />Enviar link de recuperação</button>
            <button type="button" onClick={onVoltar} className="flex w-full items-center justify-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-[#af1e24]"><ArrowLeft size={15} />Voltar ao login</button>
          </form>
        </AuthShell>
      )}
      {estado && <SalvandoOverlay estado={estado} />}
    </>
  );
}

/* ───────────── Redefinir senha (link do e-mail) ───────────── */
const forcaSenha = (p) => {
  let n = 0;
  if (p.length >= 6) n++;
  if (p.length >= 8) n++;
  if (/[A-Z]/.test(p) && /[a-z]/.test(p)) n++;
  if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) n++;
  return n;
};

function ResetSenha({ oobCode, onFim }) {
  const [fase, setFase] = useState("verificando");
  const [email, setEmail] = useState("");
  const [nova, setNova] = useState("");
  const [conf, setConf] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [erro, setErro] = useState("");
  const [estado, setEstado] = useState(null);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  useEffect(() => {
    verifyPasswordResetCode(auth, oobCode).then((em) => { setEmail(em); setFase("form"); }).catch(() => setFase("invalido"));
  }, [oobCode]);

  const enviar = async (e) => {
    e.preventDefault();
    if (estado) return;
    if (nova.length < 6) return setErro("A senha precisa ter pelo menos 6 caracteres.");
    if (nova !== conf) return setErro("As senhas não conferem.");
    setErro("");
    const inicio = Date.now();
    setEstado({ fase: "loading", textos: { loading: "Salvando nova senha...", sub: "Aguarde um instante.", ok: "Senha alterada!", okSub: "Agora é só entrar." } });
    try {
      const limite = new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 20000));
      await Promise.race([confirmPasswordReset(auth, oobCode, nova), limite]);
      const falta = 2000 - (Date.now() - inicio);
      if (falta > 0) await sleep(falta);
      setEstado({ fase: "ok", textos: { ok: "Senha alterada!", okSub: "Agora é só entrar." } });
      await sleep(900);
      setEstado(null); setFase("sucesso");
    } catch (err) {
      setEstado(null);
      if (err.code === "auth/expired-action-code" || err.code === "auth/invalid-action-code") setFase("invalido");
      else setErro(err.code === "auth/weak-password" ? "Essa senha é muito fraca. Escolha outra." : erroAuth(err));
    }
  };

  const n = forcaSenha(nova);
  const rotulos = ["Muito fraca", "Fraca", "Média", "Boa", "Forte"];
  const cores = ["#af1e24", "#af1e24", "#f59e0b", "#16a34a", "#16a34a"];

  return (
    <>
      {fase === "verificando" && (
        <AuthShell icone={<Lock size={26} />} titulo="Verificando link..." sub="Só um instante.">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-gray-200 border-t-[#af1e24]" />
        </AuthShell>
      )}
      {fase === "invalido" && (
        <AuthShell icone={<AlertTriangle size={26} />} titulo="Link inválido ou expirado" sub="Esse link de recuperação já foi usado ou passou do prazo.">
          <p className="mb-5 text-center text-sm text-gray-600">Volte ao login e use "Esqueci minha senha" para receber um novo link.</p>
          <button className={btnPrimary + " w-full"} onClick={onFim}><ArrowLeft size={16} />Ir para o login</button>
        </AuthShell>
      )}
      {fase === "sucesso" && (
        <AuthShell icone={<CheckCircle2 size={26} />} titulo="Senha alterada!" sub="Sua nova senha já está valendo.">
          <button className={btnPrimary + " w-full text-base"} onClick={onFim}>Ir para o login</button>
        </AuthShell>
      )}
      {fase === "form" && (
        <AuthShell icone={<KeyRound size={26} />} titulo="Criar nova senha" sub={`Defina a nova senha de ${mascarar(email)}`}>
          <form onSubmit={enviar} className="space-y-4">
            <Campo label="Nova senha">
              <SenhaInput value={nova} onChange={(e) => setNova(e.target.value)} mostrar={mostrar} onToggle={() => setMostrar((v) => !v)} placeholder="Mínimo 6 caracteres" />
            </Campo>
            {nova && (
              <div>
                <div className="flex gap-1.5">{[0, 1, 2, 3].map((i) => <span key={i} className="h-1.5 flex-1 rounded-full transition-all" style={{ backgroundColor: i < n ? cores[n] : "#e5e7eb" }} />)}</div>
                <p className="mt-1 text-xs font-semibold" style={{ color: cores[n] }}>Força da senha: {rotulos[n]}</p>
              </div>
            )}
            <Campo label="Confirmar nova senha">
              <SenhaInput value={conf} onChange={(e) => setConf(e.target.value)} mostrar={mostrar} placeholder="Repita a senha" />
            </Campo>
            {conf && (
              <p className={`flex items-center gap-1.5 text-xs font-semibold ${conf === nova ? "text-green-700" : "text-[#af1e24]"}`}>
                {conf === nova ? <><Check size={14} />As senhas conferem</> : <><X size={14} />As senhas não conferem</>}
              </p>
            )}
            {erro && <p className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-[#af1e24]"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{erro}</p>}
            <button className={btnPrimary + " w-full text-base"} disabled={!!estado}>Salvar nova senha</button>
          </form>
        </AuthShell>
      )}
      {estado && <SalvandoOverlay estado={estado} />}
    </>
  );
}

/* ───────────── Login ───────────── */
function Login({ onLogin }) {
  const [login, setLogin] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [estado, setEstado] = useState(null);
  const [mostrar, setMostrar] = useState(false);
  const [recuperando, setRecuperando] = useState(false);
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const limite = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms));

  const entrar = async (e) => {
    e.preventDefault();
    if (estado) return;
    setErro("");
    const inicio = Date.now();
    setEstado({ fase: "loading", textos: { loading: "Entrando no sistema...", sub: "Verificando suas credenciais. Aguarde.", ok: "Bem-vindo!", okSub: "Acesso liberado." } });
    try {
      const u = await Promise.race([autenticar(login, senha), limite(20000)]);
      if (!u) { setEstado(null); setErro("Login ou senha incorretos."); return; }
      const falta = 2000 - (Date.now() - inicio);
      if (falta > 0) await espera(falta);
      setEstado({ fase: "ok", textos: { ok: "Bem-vindo!", okSub: "Acesso liberado." } });
      await espera(700);
      try { sessionStorage.setItem("perfurac_via_login", "1"); } catch {}
      onLogin(u);
    } catch (err) { setEstado(null); setErro(erroAuth(err)); }
  };

  if (recuperando) return <RecuperarSenha loginInicial={login} onVoltar={() => setRecuperando(false)} />;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#0d0d0d] p-4">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-[#af1e24]/40 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[30rem] w-[30rem] rounded-full bg-[#af1e24]/25 blur-[120px]" />
      <form onSubmit={entrar} className="pop relative w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-white p-8 shadow-[0_40px_90px_-20px_rgba(0,0,0,.85)] sm:p-10">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#d62d34] to-[#af1e24]" />
        <div className="mx-auto mb-4 flex h-44 w-44 items-center justify-center overflow-hidden rounded-full bg-white p-4 shadow-[0_18px_40px_-12px_rgba(175,30,36,.55)] ring-4 ring-[#af1e24]">
          <img src={LOGO} alt="Perfurac Engenharia de Fundações" className="h-full w-full object-contain" />
        </div>
        <p className="mb-6 text-center text-sm font-medium text-gray-500">Cadastro de Levantamento</p>
        <div className="space-y-4">
          <Campo label="Login">
            <div className="relative"><User size={16} className="absolute left-3 top-3 text-gray-400" />
              <input className={inputCls + " pl-9"} value={login} onChange={(e) => setLogin(e.target.value)} autoFocus required /></div>
          </Campo>
          <Campo label="Senha">
            <div className="relative"><Lock size={16} className="absolute left-3 top-3 text-gray-400" />
              <input type={mostrar ? "text" : "password"} className={inputCls + " pl-9 pr-11"} value={senha} onChange={(e) => setSenha(e.target.value)} required />
              <button type="button" onClick={() => setMostrar((v) => !v)} aria-label={mostrar ? "Ocultar senha" : "Mostrar senha"} title={mostrar ? "Ocultar senha" : "Mostrar senha"}
                className="absolute right-2 top-1.5 rounded-lg p-1.5 text-gray-400 transition hover:bg-[#af1e24]/10 hover:text-[#af1e24]">
                {mostrar ? <EyeOff size={18} /> : <Eye size={18} />}
              </button></div>
          </Campo>
          <div className="-mt-2 text-right">
            <button type="button" onClick={() => { setRecuperando(true); setErro(""); }} className="text-sm font-semibold text-[#af1e24] hover:underline">Esqueci minha senha</button>
          </div>
          {erro && <p className="flex items-center gap-2 text-sm text-[#af1e24]"><AlertTriangle size={16} />{erro}</p>}
          <button className={btnPrimary + " w-full text-base"} disabled={!!estado}>Entrar</button>
        </div>
        <p className="mt-6 text-center text-xs text-gray-400">Fides - Honor - Labor</p>
      </form>
      {estado && <SalvandoOverlay estado={estado} />}
    </div>
  );
}

const Toggle = ({ checked, onChange, children }) => (
  <label className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-sm transition hover:-translate-y-0.5 ${checked ? "border-[#af1e24] bg-[#af1e24]/10 text-[#af1e24]" : "border-gray-200 bg-white text-[#1f1f1f]"}`}>
    <input type="checkbox" className="h-4 w-4 accent-[#af1e24]" checked={checked} onChange={(e) => onChange(e.target.checked)} />{children}
  </label>
);
const Pill = ({ ok, sim, nao }) => (
  <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${ok ? "bg-green-100 text-green-800" : "bg-red-50 text-[#af1e24]"}`}>
    {ok ? <Check size={11} /> : <X size={11} />}{ok ? sim : nao}
  </span>
);

/* ───────────── Formulário de levantamento ───────────── */
function FormLevantamento({ inicial, clientes, perfis, proximo, onClose, onSave }) {
  const [f, setF] = useState(inicial ? { ...EXTRAS, ...inicial } : {
    numero: proximo, cliente: "", endereco: "", dataPedido: hoje(), dataLevantamento: "",
    precificacao: false, ...EXTRAS, dataPrecificacao: "", servicos: [], status: "Cotada",
    tipoAprovacao: "total", aprovados: [], motivoReprovacao: "",
  });
  const [erro, setErro] = useState("");
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const toggle = (k, s) => set(k, f[k].includes(s) ? f[k].filter((x) => x !== s) : [...f[k], s]);

  const toggleServico = (s) => {
    const novos = f.servicos.includes(s) ? f.servicos.filter((x) => x !== s) : [...f.servicos, s];
    setF((p) => {
      const q = { ...p.quantidades };
      if (novos.includes(s)) q[s] = q[s] || novoQ(s);
      else delete q[s];
      return { ...p, servicos: novos, aprovados: p.aprovados.filter((a) => novos.includes(a)), propostaServicos: (p.propostaServicos || []).filter((a) => novos.includes(a)), quantidades: q };
    });
  };
  const upd = (sv, fn) => setF((p) => ({ ...p, quantidades: { ...p.quantidades, [sv]: fn(qDe(p.quantidades, sv)) } }));
  const setQtd = (sv, campo, v) => upd(sv, (q) => ({ ...q, [campo]: v }));
  const setItem = (sv, i, campo, v) => upd(sv, (q) => ({ itens: q.itens.map((it, j) => (j === i ? { ...it, [campo]: v } : it)) }));
  const addItem = (sv) => upd(sv, (q) => ({ itens: [...q.itens, { d: "", m: "" }] }));
  const delItem = (sv, i) => upd(sv, (q) => ({ itens: q.itens.filter((_, j) => j !== i) }));

  const salvar = (e) => {
    e.preventDefault();
    if (!f.servicos.length) return setErro("Selecione ao menos um serviço.");
    if (f.precificacao && !f.precificadores.length) return setErro("Informe aos cuidados de quem foi enviada (Angela e/ou Alberto).");
    if (f.status === "Reprovado" && !f.motivoReprovacao.trim()) return setErro("Informe o motivo da reprovação.");
    if (f.status === "Proposta enviada" && f.tipoProposta === "parcial" && !(f.propostaServicos || []).length)
      return setErro("Marque os serviços incluídos na proposta parcial.");
    if (f.status === "Aprovado" && f.tipoAprovacao === "parcial" && !f.aprovados.length)
      return setErro("Marque os serviços aprovados na aprovação parcial.");
    onSave(f);
  };

  return (
    <Modal title={inicial ? "Editar levantamento" : "Novo levantamento / obra"} onClose={onClose} wide>
      <form onSubmit={salvar} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo label="Número do levantamento (automático, editável)"><input className={inputCls} value={f.numero} onChange={(e) => set("numero", e.target.value)} required /></Campo>
          <Campo label="Cliente">
            <input className={inputCls} list="lista-clientes" value={f.cliente} onChange={(e) => set("cliente", e.target.value)} placeholder="Escolha ou digite um novo" required />
            <datalist id="lista-clientes">{clientes.map((c) => <option key={c} value={c} />)}</datalist>
            <datalist id="perfis-usados">{perfis.map((x) => <option key={x} value={x} />)}</datalist>
          </Campo>
        </div>
        <Campo label="Endereço da obra"><input className={inputCls} value={f.endereco} onChange={(e) => set("endereco", e.target.value)} required /></Campo>
        <div className="grid gap-4 sm:grid-cols-3">
          <Campo label="Nome do solicitante"><input className={inputCls} value={f.solicitante} onChange={(e) => set("solicitante", e.target.value)} /></Campo>
          <Campo label="E-mail"><input type="email" className={inputCls} value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="nome@empresa.com" /></Campo>
          <Campo label="Telefone"><input type="tel" className={inputCls} value={f.telefone} onChange={(e) => set("telefone", e.target.value)} placeholder="(00) 00000-0000" /></Campo>
        </div>
        <div className="flex flex-wrap gap-3">
          <Toggle checked={f.temProjeto} onChange={(v) => set("temProjeto", v)}>Projeto recebido</Toggle>
          <Toggle checked={f.temSondagem} onChange={(v) => set("temSondagem", v)}>Sondagem recebida</Toggle>
          <Toggle checked={f.revisao} onChange={(v) => set("revisao", v)}><RefreshCw size={14} />É uma revisão</Toggle>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo label="Data do pedido"><input type="date" className={inputCls} value={f.dataPedido} onChange={(e) => set("dataPedido", e.target.value)} required /></Campo>
          <Campo label="Data do levantamento"><input type="date" className={inputCls} value={f.dataLevantamento} onChange={(e) => set("dataLevantamento", e.target.value)} /></Campo>
        </div>

        <div className="rounded-xl border border-gray-200 bg-[#f8f9fa] p-3.5">
          <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
            <input type="checkbox" className="h-4 w-4 accent-[#af1e24]" checked={f.precificacao} onChange={(e) => { const v = e.target.checked; setF((p) => ({ ...p, precificacao: v, aguardandoCliente: v ? false : p.aguardandoCliente, analiseInterna: v ? false : p.analiseInterna })); }} />
            Enviada aos cuidados de
          </label>
          {f.precificacao && (
            <div className="mt-3 space-y-3">
              <div>
                <p className="mb-2 text-sm font-medium">Aos cuidados de</p>
                <div className="flex flex-wrap gap-2">
                  {PRECIFICADORES.map((n) => {
                    const on = f.precificadores.includes(n);
                    return (
                      <button type="button" key={n} onClick={() => setF((p) => ({ ...p, aguardandoCliente: false, precificadores: p.precificadores.includes(n) ? p.precificadores.filter((x) => x !== n) : [...p.precificadores, n] }))}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-semibold shadow-sm transition hover:-translate-y-0.5 ${on ? "border-yellow-500 bg-yellow-300 text-[#111111] shadow-md" : "border-gray-300 bg-white text-[#1f1f1f]"}`}>
                        {on && <Check size={14} />}{n}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="max-w-xs"><Campo label="Data de envio (opcional)">
              <input type="date" className={inputCls} value={f.dataPrecificacao} onChange={(e) => set("dataPrecificacao", e.target.value)} /></Campo></div>
            </div>
          )}
        </div>

        <Toggle checked={!!f.aguardandoCliente} onChange={(v) => setF((p) => ({ ...p, aguardandoCliente: v, analiseInterna: v ? false : p.analiseInterna, precificacao: v ? false : p.precificacao, precificadores: v ? [] : p.precificadores, dataPrecificacao: v ? "" : p.dataPrecificacao }))}>
          <AlertTriangle size={14} />Aguardando informações do cliente (não enviada aos cuidados de ninguém)
        </Toggle>
        <Toggle checked={!!f.analiseInterna} onChange={(v) => setF((p) => ({ ...p, analiseInterna: v, aguardandoCliente: v ? false : p.aguardandoCliente, precificacao: v ? false : p.precificacao, precificadores: v ? [] : p.precificadores, dataPrecificacao: v ? "" : p.dataPrecificacao }))}>
          <AlertTriangle size={14} />Em análise mais criteriosa internamente (não enviada aos cuidados de ninguém)
        </Toggle>

        <div>
          <p className="mb-2 text-sm font-medium">Serviços</p>
          <div className="flex flex-wrap gap-2">
            {SERVICOS.map((s) => {
              const on = f.servicos.includes(s);
              return (
                <button type="button" key={s} onClick={() => toggleServico(s)}
                  style={on ? { backgroundColor: corServico(s), borderColor: corServico(s), color: "#fff" } : { borderColor: corServico(s), color: corServico(s) }}
                  className="rounded-full border-2 bg-white px-3.5 py-1.5 text-sm font-semibold shadow-sm transition hover:-translate-y-0.5">
                  {on && <Check size={12} className="mr-1 inline" />}{s}
                </button>
              );
            })}
          </div>
          {f.servicos.length > 0 && (
            <div className="mt-3 space-y-2 rounded-xl border border-gray-200 bg-[#f8f9fa] p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Quantitativo por serviço (opcional)</p>
              <div className="grid gap-2 lg:grid-cols-2">
                {f.servicos.map((sv) => {
                  const tipo = SERVICO_TIPO[sv];
                  const q = qDe(f.quantidades, sv);
                  return (
                    <div key={sv} className="rounded-lg bg-white p-2.5 shadow-sm ring-1 ring-black/5" style={{ borderLeft: `4px solid ${corServico(sv)}` }}>
                      <div className="mb-2 flex items-center justify-between gap-2 text-sm font-semibold">
                        <span>{sv}</span>
                        {tipo && <span className="rounded-full px-2 py-0.5 text-xs text-white" style={{ backgroundColor: corServico(sv) }}>Total: {qtdTxt(q) || "0 m"}</span>}
                      </div>
                      {tipo ? (
                        <>
                          <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                            <span style={{ flex: tipo === "tala" ? 2 : 1 }}>{tipo === "tala" ? "Nome da tala / perfil" : "Diâmetro (cm)"}</span>
                            <span style={{ flex: 1 }}>Metragem (m)</span>
                            <span style={{ width: 30 }} />
                          </div>
                          {q.itens.map((it, i) => (
                            <div key={i} className="mb-1.5 flex items-center gap-2">
                              {tipo === "diametro"
                                ? <input type="number" min="0" step="any" inputMode="decimal" placeholder="Ex.: 40" aria-label="Diâmetro em centímetros" className={inputCls + " min-w-0 py-1.5"} style={{ flex: 1 }} value={it.d} onChange={(e) => setItem(sv, i, "d", e.target.value)} />
                                : <input type="text" list="perfis-usados" autoComplete="off" placeholder="Tala / perfil (ex.: W250X32)" aria-label="Nome da tala ou perfil" className={inputCls + " min-w-0 py-1.5 uppercase placeholder:normal-case"} style={{ flex: 2 }} value={it.d ?? ""} onChange={(e) => setItem(sv, i, "d", e.target.value.toUpperCase())} />}
                              <input type="number" min="0" step="any" inputMode="decimal" placeholder="Ex.: 120" aria-label="Metragem" className={inputCls + " min-w-0 py-1.5"} style={{ flex: 1 }} value={it.m} onChange={(e) => setItem(sv, i, "m", e.target.value)} />
                              <button type="button" onClick={() => delItem(sv, i)} disabled={q.itens.length === 1} aria-label="Remover linha" className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-[#af1e24] disabled:opacity-30"><Trash2 size={15} /></button>
                            </div>
                          ))}
                          <button type="button" onClick={() => addItem(sv)} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#af1e24] hover:underline"><Plus size={13} />{tipo === "tala" ? "Adicionar tala" : "Adicionar diâmetro"}</button>
                        </>
                      ) : (
                        <div className="flex items-center gap-2">
                          <input type="number" min="0" step="any" inputMode="decimal" placeholder="0" aria-label={`Quantidade de ${sv}`} className={inputCls + " py-1.5"} value={q.qtd} onChange={(e) => setQtd(sv, "qtd", e.target.value)} />
                          <select aria-label={`Unidade de ${sv}`} className={inputCls + " py-1.5"} style={{ width: 96 }} value={q.un} onChange={(e) => setQtd(sv, "un", e.target.value)}>
                            {UNIDADES.map((u) => <option key={u} value={u}>{u}</option>)}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div>
          <p className="mb-2 text-sm font-medium">Status</p>
          <div className="flex flex-wrap gap-2">
            {STATUS.map((s) => {
              const rot = s === "Cotada" && f.aguardandoCliente ? "Em andamento" : s;
              return (
              <button type="button" key={s} onClick={() => setF((p) => ({ ...p, status: s, dataAprovacao: s === "Aprovado" && !p.dataAprovacao ? hoje() : p.dataAprovacao, dataProposta: s === "Proposta enviada" && !p.dataProposta ? hoje() : p.dataProposta }))}
                className={`rounded-xl border px-5 py-2.5 text-sm font-semibold shadow-sm transition hover:-translate-y-0.5 ${f.status === s ? STATUS_SEL[rot] + " shadow-lg" : "border-gray-200 bg-white hover:bg-gray-100"}`}>{rot}</button>
              );
            })}
          </div>
        </div>

        {f.status === "Proposta enviada" && (
          <div className="space-y-3 rounded-xl border border-gray-200 bg-[#f8f9fa] p-3.5">
            <div className="max-w-xs"><Campo label="Data de envio da proposta">
              <input type="date" className={inputCls} value={f.dataProposta} onChange={(e) => set("dataProposta", e.target.value)} required /></Campo></div>
            <div className="flex flex-wrap gap-4 text-sm">
              {[["total", "Proposta total (todos os serviços)"], ["parcial", "Proposta parcial"]].map(([v, lab]) => (
                <label key={v} className="flex cursor-pointer items-center gap-2">
                  <input type="radio" className="accent-[#af1e24]" checked={f.tipoProposta === v} onChange={() => set("tipoProposta", v)} />{lab}
                </label>
              ))}
            </div>
            {f.tipoProposta === "parcial" && (
              <div className="grid gap-2 sm:grid-cols-2">
                {f.servicos.map((sv) => (
                  <label key={sv} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-[#af1e24]" checked={(f.propostaServicos || []).includes(sv)} onChange={() => toggle("propostaServicos", sv)} />{sv}
                  </label>
                ))}
                {!f.servicos.length && <p className="text-sm text-gray-500">Selecione os serviços acima primeiro.</p>}
              </div>
            )}
          </div>
        )}

        {f.status === "Aprovado" && (
          <div className="space-y-3 rounded-xl border border-gray-200 bg-[#f8f9fa] p-3.5">
            <div className="max-w-xs"><Campo label="Data de aprovação da proposta">
              <input type="date" className={inputCls} value={f.dataAprovacao} onChange={(e) => set("dataAprovacao", e.target.value)} required /></Campo></div>
            <div className="flex flex-wrap gap-4 text-sm">
              {[["total", "Aprovação total (todos os serviços)"], ["parcial", "Aprovação parcial"]].map(([v, l]) => (
                <label key={v} className="flex cursor-pointer items-center gap-2">
                  <input type="radio" className="accent-[#af1e24]" checked={f.tipoAprovacao === v} onChange={() => set("tipoAprovacao", v)} />{l}
                </label>
              ))}
            </div>
            {f.tipoAprovacao === "parcial" && (
              <div className="grid gap-2 sm:grid-cols-2">
                {f.servicos.map((s) => (
                  <label key={s} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-[#af1e24]" checked={f.aprovados.includes(s)} onChange={() => toggle("aprovados", s)} />{s}
                  </label>
                ))}
                {!f.servicos.length && <p className="text-sm text-gray-500">Selecione os serviços acima primeiro.</p>}
              </div>
            )}
          </div>
        )}

        {f.status === "Reprovado" && (
          <Campo label="Motivo da reprovação / resposta do cliente *">
            <textarea rows={3} className={inputCls} value={f.motivoReprovacao} onChange={(e) => set("motivoReprovacao", e.target.value)} />
          </Campo>
        )}

        {erro && <p className="flex items-center gap-2 text-sm text-[#af1e24]"><AlertTriangle size={16} />{erro}</p>}
        <div className="flex justify-end gap-2 border-t border-gray-200 pt-4">
          <button type="button" className={btnGhost} onClick={onClose}>Cancelar</button>
          <button className={btnPrimary}>Salvar levantamento</button>
        </div>
      </form>
    </Modal>
  );
}

/* ───────────── Gerenciar usuários (master) ───────────── */
function ModalUsuarios({ usuarioAtual, onClose }) {
  const [lista, setLista] = useState([]);
  const [f, setF] = useState({ nome: "", login: "", email: "", senha: "", perfil: "comum" });
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(null);

  useEffect(() => onSnapshot(collection(db, "usuarios"), (s) => setLista(s.docs.map((d) => ({ id: d.id, ...d.data() })))), []);

  const criar = async (e) => {
    e.preventDefault(); setErro(""); setOk("");
    const id = f.login.trim().toLowerCase();
    const email = f.email.trim().toLowerCase();
    if (!/^[a-z0-9._-]+$/.test(id)) return setErro("Login: use apenas letras, números, ponto, hífen ou sublinhado.");
    setBusy(true);
    try {
      if ((await getDoc(doc(db, "usuarios", id))).exists()) { setErro("Este login já existe."); return; }
      await createUserWithEmailAndPassword(authSec, email, f.senha);
      await signOut(authSec);
      await setDoc(doc(db, "usuarios", id), { nome: f.nome.trim(), login: id, email, perfil: f.perfil, criadoEm: serverTimestamp() });
      await registrarLog(usuarioAtual, "Criou", `Criou o usuário ${id} (${f.nome}) - perfil ${f.perfil}`);
      setF({ nome: "", login: "", email: "", senha: "", perfil: "comum" }); setOk("Usuário criado.");
    } catch (err) { setErro(erroAuth(err)); } finally { setBusy(false); }
  };

  const salvarEmail = async (u) => {
    const email = edit.v.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErro("Informe um e-mail válido.");
    setErro(""); setOk("");
    try {
      await updateDoc(doc(db, "usuarios", u.id), { email });
      await registrarLog(usuarioAtual, "Editou", `Definiu o e-mail do usuário ${u.login}`);
      setEdit(null); setOk("E-mail salvo.");
    } catch (err) { setErro(erroAuth(err)); }
  };

  const redefinir = async (u) => {
    setErro(""); setOk("");
    try {
      await enviarRedefinicao(u.email);
      await registrarLog(usuarioAtual, "Editou", `Enviou e-mail de redefinição de senha para ${u.login}`);
      setOk(`E-mail de redefinição enviado para ${mascarar(u.email)}.`);
    } catch (err) { setErro(erroAuth(err)); }
  };

  return (
    <Modal title="Gerenciar usuários" onClose={onClose} wide logo>
      <form onSubmit={criar} className="grid gap-3 sm:grid-cols-2">
        <Campo label="Nome"><input className={inputCls} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required /></Campo>
        <Campo label="Login"><input className={inputCls} value={f.login} onChange={(e) => setF({ ...f, login: e.target.value })} required /></Campo>
        <Campo label="E-mail (para recuperar a senha)"><input type="email" className={inputCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="nome@empresa.com" required /></Campo>
        <Campo label="Senha inicial (mínimo 6 caracteres)"><input type="text" className={inputCls} value={f.senha} onChange={(e) => setF({ ...f, senha: e.target.value })} required minLength={6} /></Campo>
        <Campo label="Perfil">
          <select className={inputCls} value={f.perfil} onChange={(e) => setF({ ...f, perfil: e.target.value })}>
            <option value="comum">Comum</option><option value="master">Master</option>
          </select>
        </Campo>
        <div className="flex items-end justify-between gap-3">
          <span className={`text-sm ${erro ? "text-[#af1e24]" : "text-green-700"}`}>{erro || ok}</span>
          <button className={btnPrimary} disabled={busy}><Plus size={16} />{busy ? "Criando..." : "Criar usuário"}</button>
        </div>
      </form>
      <div className="mt-5 divide-y divide-gray-200 rounded-lg border border-gray-200">
        {[...lista].sort((a, b) => (b.ultimoAcesso?.seconds || 0) - (a.ultimoAcesso?.seconds || 0)).map((u) => (
          <div key={u.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <div className="min-w-0">
              <p className="font-medium">{u.nome}</p><p className="text-gray-500">@{u.login}</p>
              <p className="flex items-center gap-1 text-xs text-gray-500"><Clock size={12} />{u.ultimoAcesso ? `Último acesso: ${fmtTs(u.ultimoAcesso)}` : "Nunca acessou"}{u.totalAcessos ? ` · ${u.totalAcessos} ${u.totalAcessos === 1 ? "acesso" : "acessos"}` : ""}</p>
              <p className="flex items-center gap-1 text-xs text-gray-500"><Mail size={12} />{u.email || "Sem e-mail cadastrado"}</p>
              {edit?.id === u.id ? (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <input type="email" className={inputCls} style={{ width: 220, paddingTop: 4, paddingBottom: 4 }} placeholder="nome@empresa.com" value={edit.v} onChange={(e) => setEdit({ ...edit, v: e.target.value })} />
                  <button type="button" onClick={() => salvarEmail(u)} className="rounded-lg bg-[#af1e24] px-3 text-xs font-semibold text-white">Salvar</button>
                  <button type="button" onClick={() => setEdit(null)} className="rounded-lg border border-gray-300 px-3 text-xs font-semibold">Cancelar</button>
                </div>
              ) : u.email ? (
                <button type="button" onClick={() => redefinir(u)} className="mt-1 text-xs font-semibold text-[#af1e24] hover:underline">Enviar e-mail de redefinição de senha</button>
              ) : (
                <button type="button" onClick={() => setEdit({ id: u.id, v: "" })} className="mt-1 text-xs font-semibold text-[#af1e24] hover:underline">Adicionar e-mail</button>
              )}
            </div>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${u.perfil === "master" ? "bg-[#af1e24] text-white" : "bg-gray-200 text-[#1f1f1f]"}`}>
              {u.perfil === "master" ? "Master" : "Comum"}</span>
          </div>
        ))}
      </div>
    </Modal>
  );
}

/* ───────────── Auditoria (master) ───────────── */
function ModalAuditoria({ onClose }) {
  const [logs, setLogs] = useState([]);
  const [filtro, setFiltro] = useState("Todos");
  useEffect(() => onSnapshot(query(collection(db, "logs"), orderBy("data", "desc"), limit(500)), (s) => setLogs(s.docs.map((d) => ({ id: d.id, ...d.data() })))), []);
  const cor = { Entrou: "bg-[#111111] text-white", Criou: "bg-green-100 text-green-800", Editou: "bg-amber-100 text-amber-800", Excluiu: "bg-[#af1e24] text-white", "Relatório": "bg-blue-100 text-blue-800" };
  const vis = filtro === "Todos" ? logs : logs.filter((l) => l.acao === filtro);
  const filtros = ["Todos", "Entrou", "Criou", "Editou", "Excluiu", "Relatório"];
  return (
    <Modal title="Histórico de alterações (auditoria)" onClose={onClose} wide logo>
      <div className="mb-3 flex flex-wrap gap-2">
        {filtros.map((f) => (
          <button key={f} type="button" onClick={() => setFiltro(f)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${filtro === f ? "border-[#af1e24] bg-[#af1e24] text-white shadow" : "border-gray-300 bg-white text-[#1f1f1f] hover:border-[#af1e24]"}`}>
            {f === "Entrou" ? "Entradas" : f === "Relatório" ? "Relatórios" : f} ({f === "Todos" ? logs.length : logs.filter((l) => l.acao === f).length})
          </button>
        ))}
      </div>
      {!vis.length && <p className="text-sm text-gray-500">Nenhum registro encontrado.</p>}
      <div className="max-h-[60vh] divide-y divide-gray-200 overflow-y-auto rounded-lg border border-gray-200">
        {vis.map((l) => (
          <div key={l.id} className="space-y-1 px-3 py-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cor[l.acao] || "bg-gray-200"}`}>{l.acao}</span>
              <span className="font-medium">{l.usuario}</span>
              <span className="ml-auto text-xs text-gray-500">{fmtTs(l.data)}</span>
            </div>
            <p className="text-gray-700">{l.detalhes}</p>
            {l.endereco && <p className="flex items-start gap-1 text-[11px] leading-tight text-gray-500"><MapPin size={11} className="mt-px shrink-0 text-[#af1e24]" />{l.endereco}</p>}
          </div>
        ))}
      </div>
      {logs.length >= 500 && <p className="mt-2 text-xs text-gray-500">Mostrando os 500 registros mais recentes.</p>}
    </Modal>
  );
}

/* ───────────── Visualizar (somente leitura) ───────────── */
function ModalVisualizar({ l, onClose }) {
  const parcial = l.status === "Aprovado" && l.tipoAprovacao === "parcial";
  const aguard = estaAguardando(l);
  const analise = estaAnalise(l);
  const Linha = ({ icon: I, label, children }) => (
    <div className="rounded-xl border border-gray-200 bg-[#f8f9fa] p-3">
      <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500"><I size={13} className="text-[#af1e24]" />{label}</p>
      <div className="text-sm font-medium text-[#111111]">{children}</div>
    </div>
  );
  return (
    <Modal title={`Levantamento #${l.numero}${l.revisao ? " (Revisão)" : ""}`} onClose={onClose} wide logo>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-2xl font-extrabold text-[#111111]">{l.cliente}</h3>
          <span className={`rounded-full border px-3 py-1 text-sm font-semibold shadow ${STATUS_SEL[statusEfetivo(l)]}`}>
            {statusEfetivo(l)}{l.status === "Aprovado" && (parcial ? " parcial" : " total")}{l.status === "Proposta enviada" && l.tipoProposta === "parcial" && " parcial"}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><Linha icon={MapPin} label="Endereço da obra">{l.endereco}</Linha></div>
          <Linha icon={Calendar} label="Data do pedido">{fmtData(l.dataPedido)}</Linha>
          <Linha icon={Calendar} label="Data do levantamento">{fmtData(l.dataLevantamento)}</Linha>
        </div>
        {(l.solicitante || l.email || l.telefone) && (
          <div className="grid gap-3 sm:grid-cols-3">
            <Linha icon={User} label="Solicitante">{l.solicitante || "—"}</Linha>
            <Linha icon={Mail} label="E-mail">{l.email ? <a href={`mailto:${l.email}`} className="break-all text-[#af1e24] underline">{l.email}</a> : "—"}</Linha>
            <Linha icon={Phone} label="Telefone">{l.telefone || "—"}</Linha>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Pill ok={l.temProjeto} sim="Projeto recebido" nao="Aguardando projeto" />
          <Pill ok={l.temSondagem} sim="Sondagem recebida" nao="Aguardando sondagem" />
          {l.revisao && <span className="inline-flex items-center gap-1 rounded-lg bg-[#111111] px-2 py-1 text-xs font-semibold text-white"><RefreshCw size={12} />Revisão</span>}
        </div>
        {l.status === "Aprovado" && l.dataAprovacao && <Linha icon={CheckCircle2} label="Data de aprovação da proposta">{fmtData(l.dataAprovacao)}</Linha>}
        {l.dataProposta && <Linha icon={Send} label="Data de envio da proposta">{fmtData(l.dataProposta)}</Linha>}
        {aguard || analise ? null : l.precificacao ? (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-yellow-300 px-3 py-2 text-sm font-bold text-[#af1e24] ring-2 ring-yellow-400">
            <Send size={15} />Enviada aos cuidados de
            {(l.precificadores || []).map((n) => <span key={n} className="rounded-md bg-white/70 px-1.5 text-xs font-extrabold text-[#af1e24]">{n}</span>)}
            {l.dataPrecificacao ? <span className="font-semibold">em {fmtData(l.dataPrecificacao)}</span> : null}
          </p>
        ) : (
          <p className="flex items-center gap-2 text-sm text-gray-500"><Send size={15} />Não enviada aos cuidados de ninguém</p>
        )}
        {aguard && (
          <p className="flex items-center gap-2 rounded-lg bg-[#ffffff] px-3 py-2 text-sm font-bold text-[#af1e24] ring-2 ring-[#111111]"><AlertTriangle size={15} className="shrink-0" />Não finalizada, aguardando informações do cliente.</p>
        )}
        {analise && !aguard && (
          <p className="flex items-center gap-2 rounded-lg bg-[#ffffff] px-3 py-2 text-sm font-bold text-[#af1e24] ring-2 ring-[#111111]"><AlertTriangle size={15} className="shrink-0" />Não finalizada, em análise mais criteriosa internamente.</p>
        )}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Serviços</p>
          <div className="flex flex-wrap gap-2">
            {l.servicos.map((sv) => {
              const pi = parcialInfo(l);
              const aprov = !!pi && pi.lista.includes(sv);
              return (
                <span key={sv} style={{ backgroundColor: corServico(sv), opacity: pi && !aprov ? 0.45 : 1 }} className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-semibold text-white shadow-sm ${aprov ? "ring-2 ring-offset-1 " + pi.ring : ""}`}>
                  {aprov && <Check size={13} />}{sv}{qtdTxt(l.quantidades?.[sv]) && <b className="ml-1 rounded-full bg-white/25 px-2 text-xs font-bold">{qtdTxt(l.quantidades?.[sv])}</b>}
                </span>
              );
            })}
          </div>
        </div>
        {l.status === "Reprovado" && (
          <Linha icon={XCircle} label="Motivo da reprovação / resposta do cliente">{l.motivoReprovacao}</Linha>
        )}
        <div className="grid gap-3 border-t border-gray-200 pt-4 text-xs text-gray-500 sm:grid-cols-2">
          <p>Criado por <b className="text-[#111111]">{l.criadoPor}</b><br />em {fmtTs(l.criadoEm)}</p>
          <p>{l.editadoPor ? <>Última edição por <b className="text-[#111111]">{l.editadoPor}</b><br />em {fmtTs(l.editadoEm)}</> : "Sem edições."}</p>
        </div>
        <div className="flex justify-end"><button className={btnGhost} onClick={onClose}>Fechar</button></div>
      </div>
    </Modal>
  );
}

/* ───────────── Quantitativos (resumo) ───────────── */
function ModalQuantitativos({ l, onClose }) {
  const lista = l.servicos.filter((sv) => normQ(l.quantidades?.[sv]));
  return (
    <Modal title={`Quantitativos - Levantamento #${l.numero}`} onClose={onClose} wide logo>
      <div className="space-y-4">
        <div><p className="text-xl font-extrabold text-[#111111]">{l.cliente}</p><p className="text-sm text-gray-600">{l.endereco}</p></div>
        {!lista.length && <p className="text-sm text-gray-500">Nenhum quantitativo informado.</p>}
        <div className="grid gap-3 md:grid-cols-2">
          {lista.map((sv) => {
            const q = l.quantidades[sv]; const tipo = SERVICO_TIPO[sv];
            return (
              <div key={sv} className="overflow-hidden rounded-xl border border-gray-200 shadow-sm">
                <div className="flex items-center justify-between px-3 py-2 text-white" style={{ backgroundColor: corServico(sv) }}>
                  <b>{sv}</b><span className="rounded-full bg-white/25 px-2 py-0.5 text-xs font-bold">Total {qtdTxt(q)}</span>
                </div>
                {q.itens ? (
                  <table className="w-full text-sm">
                    <thead className="bg-[#f8f9fa] text-xs text-gray-500"><tr><th className="px-3 py-1.5 text-left">{tipo === "tala" ? "Tala / perfil" : "Diâmetro"}</th><th className="px-3 py-1.5 text-right">Metragem</th></tr></thead>
                    <tbody>
                      {q.itens.map((it, i) => (
                        <tr key={i} className="border-t border-gray-100">
                          <td className="px-3 py-1.5">{tipo === "tala" ? it.d || `Tala ${i + 1}` : it.d ? `Ø ${fmtN(it.d)} cm` : "—"}</td>
                          <td className="px-3 py-1.5 text-right font-semibold">{fmtN(it.m)} m</td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-gray-200 bg-[#f8f9fa] font-bold"><td className="px-3 py-1.5">Total</td><td className="px-3 py-1.5 text-right">{qtdTxt(q)}</td></tr>
                    </tbody>
                  </table>
                ) : <p className="px-3 py-3 text-sm font-semibold">{qtdTxt(q)}</p>}
              </div>
            );
          })}
        </div>
        <div className="flex justify-end"><button className={btnGhost} onClick={onClose}>Fechar</button></div>
      </div>
    </Modal>
  );
}

function CardSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-white bg-white p-3.5 pt-4 shadow-[0_12px_24px_-12px_rgba(17,17,17,.3)] ring-1 ring-black/5">
      <div className="flex items-center gap-2.5">
        <div className="h-9 w-9 rounded-xl bg-gray-200" />
        <div className="flex-1 space-y-1.5"><div className="h-2.5 w-1/3 rounded bg-gray-200" /><div className="h-3.5 w-2/3 rounded bg-gray-300" /></div>
        <div className="h-5 w-16 rounded-full bg-gray-200" />
      </div>
      <div className="mt-3 h-6 rounded-lg bg-[#af1e24]/15" />
      <div className="mt-2 space-y-1.5"><div className="h-3 w-4/5 rounded bg-gray-200" /><div className="h-3 w-3/5 rounded bg-gray-200" /></div>
      <div className="mt-3 flex gap-1.5"><div className="h-5 w-20 rounded-full bg-gray-200" /><div className="h-5 w-24 rounded-full bg-gray-200" /><div className="h-5 w-16 rounded-full bg-gray-200" /></div>
      <div className="mt-4 flex justify-between"><div className="h-6 w-28 rounded bg-gray-200" /><div className="h-6 w-20 rounded bg-gray-200" /></div>
    </div>
  );
}

/* ───────────── Card 3D ───────────── */
function Card({ l, onView, onQuant, onEdit, onDelete }) {
  const aguard = estaAguardando(l);
  const analise = estaAnalise(l);
  const [t, setT] = useState({ x: 0, y: 0, on: false });
  const parcial = l.status === "Aprovado" && l.tipoAprovacao === "parcial";
  const st = statusEfetivo(l);
  const [badgeCls, Icon] = {
    Cotada: ["bg-amber-400 text-[#111111]", Clock, "from-amber-300 to-amber-500"],
    "Em andamento": ["bg-orange-600 text-white", Clock, ""],
    "Proposta enviada": ["bg-teal-700 text-white", Send, ""],
    Aprovado: ["bg-green-600 text-white", CheckCircle2, "from-green-500 to-green-700"],
    Reprovado: ["bg-[#af1e24] text-white", XCircle, "from-[#d62d34] to-[#af1e24]"],
  }[st];

  const mover = (e) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    setT({ x: -py * 7, y: px * 7, on: true });
  };

  return (
    <article
      onMouseMove={mover}
      onMouseLeave={() => setT({ x: 0, y: 0, on: false })}
      style={{
        transform: `rotateX(${t.x}deg) rotateY(${t.y}deg) translateY(${t.on ? -6 : 0}px)`,
        transformStyle: "preserve-3d",
        transition: t.on ? "transform .08s linear, box-shadow .2s" : "transform .45s cubic-bezier(.2,.8,.2,1), box-shadow .3s",
      }}
      className={`relative flex flex-col overflow-hidden rounded-2xl border border-white bg-gradient-to-br from-white via-white to-[#eceef1] p-3.5 pt-4 ring-1 ring-black/5 ${
        t.on
          ? "shadow-[0_2px_0_#fff_inset,0_30px_50px_-18px_rgba(17,17,17,.45),0_12px_20px_-10px_rgba(175,30,36,.30)]"
          : "shadow-[0_2px_0_#fff_inset,0_12px_24px_-12px_rgba(17,17,17,.35),0_2px_4px_rgba(17,17,17,.06)]"
      }`}
    >
      <div className="absolute inset-x-0 top-0 h-1 bg-[#af1e24]" />
      <div style={{ transform: "translateZ(26px)" }} className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1.5">
        <div className="flex min-w-[9rem] flex-1 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2a2a2a] to-[#111111] text-base font-extrabold text-white shadow-lg ring-2 ring-[#af1e24]/40">{(l.cliente || "?").charAt(0).toUpperCase()}</span>
          <div className="min-w-0">
          <p className="text-[11px] font-bold text-[#af1e24]">Levantamento #{l.numero}{l.revisao && <span className="ml-2 inline-flex items-center gap-1 rounded bg-[#111111] px-1.5 py-0.5 text-[10px] font-bold text-white"><RefreshCw size={10} />REVISÃO</span>}</p>
          <h3 className="break-words text-base font-extrabold leading-tight text-[#111111]">{l.cliente}</h3>
          </div>
        </div>
        <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold shadow-md ${badgeCls}`}>
          <Icon size={12} />{st}{l.status === "Aprovado" && (parcial ? " parcial" : " total")}{l.status === "Proposta enviada" && l.tipoProposta === "parcial" && " parcial"}
        </span>
          {temQuant(l) && (
            <button onClick={() => onQuant(l)} title="Ver quantitativos" className="inline-flex items-center gap-1 rounded-full bg-gradient-to-b from-[#2a2a2a] to-[#111111] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-[0_6px_14px_-4px_rgba(175,30,36,.8)] ring-2 ring-[#af1e24] transition hover:-translate-y-0.5 hover:from-[#af1e24] hover:to-[#8f181d]"><Ruler size={12} className="text-[#ff6b72]" />Quantitativos</button>
          )}
        </div>
      </div>

      <div style={{ transform: "translateZ(14px)" }} className="mt-2 space-y-1 text-xs text-gray-700">
        <p title={l.endereco} className="flex items-start gap-2 rounded-lg bg-[#af1e24] px-2.5 py-1 text-xs font-semibold leading-snug text-[#ffffff] shadow-sm"><MapPin size={13} className="mt-0.5 shrink-0 text-[#ffffff]" /><span className="line-clamp-2">{l.endereco}</span></p>
        <p className="flex gap-2"><Calendar size={13} className="mt-0.5 shrink-0 text-[#af1e24]" />
          Pedido {fmtData(l.dataPedido)} · Levantamento {fmtData(l.dataLevantamento)}</p>
        {l.status === "Aprovado" && l.dataAprovacao && (
          <p className="flex gap-2 font-semibold text-green-700"><CheckCircle2 size={13} className="mt-0.5 shrink-0" />Proposta aprovada em {fmtData(l.dataAprovacao)}</p>
        )}
        {l.status === "Proposta enviada" && l.dataProposta && (
          <p className="flex gap-2 font-semibold text-teal-700"><Send size={13} className="mt-0.5 shrink-0" />Proposta enviada em {fmtData(l.dataProposta)}</p>
        )}
        {(l.solicitante || l.telefone || l.email) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-lg bg-[#f8f9fa] px-2 py-1 text-[11px] ring-1 ring-black/5">
            {l.solicitante && <p className="flex items-center gap-2 font-semibold text-[#111111]"><User size={13} className="shrink-0 text-[#af1e24]" />{l.solicitante}</p>}
            {l.telefone && <p className="flex items-center gap-2"><Phone size={13} className="shrink-0 text-[#af1e24]" />{l.telefone}</p>}
            {l.email && <p className="flex items-center gap-2 break-all"><Mail size={13} className="shrink-0 text-[#af1e24]" />{l.email}</p>}
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          <Pill ok={l.temProjeto} sim="Projeto recebido" nao="Aguardando projeto" />
          <Pill ok={l.temSondagem} sim="Sondagem recebida" nao="Aguardando sondagem" />
        </div>
        {aguard || analise ? null : l.precificacao ? (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-yellow-300 px-2.5 py-1 font-bold text-[#af1e24] shadow-[0_6px_16px_-6px_rgba(175,30,36,.55)] ring-2 ring-yellow-400">
            <span className="relative flex h-2.5 w-2.5 shrink-0"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#af1e24] opacity-75" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#af1e24]" /></span>
            <Send size={13} className="shrink-0" />
            Enviada aos cuidados de
            {(l.precificadores || []).map((n) => <span key={n} className="rounded-md bg-white/70 px-1.5 text-xs font-extrabold text-[#af1e24]">{n}</span>)}
            {l.dataPrecificacao ? <span className="font-semibold">em {fmtData(l.dataPrecificacao)}</span> : null}
          </p>
        ) : (
          <p className="flex gap-2"><Send size={13} className="mt-0.5 shrink-0 text-gray-400" />Não enviada aos cuidados de ninguém</p>
        )}
        {aguard && (
          <p className="flex items-center gap-2 rounded-lg bg-[#ffffff] px-2.5 py-1 font-bold text-[#af1e24] shadow-sm ring-2 ring-[#111111]"><AlertTriangle size={13} className="shrink-0" />Não finalizada, aguardando informações do cliente.</p>
        )}
        {analise && !aguard && (
          <p className="flex items-center gap-2 rounded-lg bg-[#ffffff] px-2.5 py-1 font-bold text-[#af1e24] shadow-sm ring-2 ring-[#111111]"><AlertTriangle size={13} className="shrink-0" />Não finalizada, em análise mais criteriosa internamente.</p>
        )}
      </div>

      <div style={{ transform: "translateZ(20px)" }} className="mt-2 flex flex-wrap gap-1">
        {l.servicos.map((s) => {
          const pi = parcialInfo(l);
          const aprov = !!pi && pi.lista.includes(s);
          return (
            <span key={s} style={{ backgroundColor: corServico(s), opacity: pi && !aprov ? 0.45 : 1 }} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white shadow-sm ${aprov ? "ring-2 ring-offset-1 " + pi.ring : ""}`}>
              {aprov && <Check size={12} />}{s}{qtdTxt(l.quantidades?.[s]) && <b className="ml-0.5 rounded-full bg-white/25 px-1.5 text-[10px] font-bold">{qtdTxt(l.quantidades?.[s])}</b>}
            </span>
          );
        })}
      </div>

      {l.status === "Reprovado" && (
        <p style={{ transform: "translateZ(10px)" }} className="mt-2 rounded-lg border border-gray-200 bg-white p-2 text-xs text-gray-700 shadow-inner"><b>Motivo:</b> {l.motivoReprovacao}</p>
      )}

      <div style={{ transform: "translateZ(18px)" }} className="mt-auto flex items-end justify-between gap-2 pt-2">
        <p className="text-[11px] leading-tight text-gray-500">
          Criado por {l.criadoPor}<br />
          {l.editadoPor && <>Última edição: {l.editadoPor}</>}
        </p>
        <div className="flex gap-1.5">
          <button onClick={() => onView(l)} className="rounded-lg border border-gray-300 bg-white p-1.5 shadow-sm transition hover:-translate-y-0.5 hover:bg-[#111111] hover:text-white hover:shadow-md" aria-label="Visualizar" title="Visualizar"><Eye size={14} /></button>
          <button onClick={() => onEdit(l)} className="rounded-lg border border-gray-300 bg-white p-1.5 shadow-sm transition hover:-translate-y-0.5 hover:bg-[#111111] hover:text-white hover:shadow-md" aria-label="Editar"><Pencil size={14} /></button>
          <button onClick={() => onDelete(l)} className="rounded-lg border border-gray-300 bg-white p-1.5 text-[#af1e24] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#af1e24] hover:text-white hover:shadow-md" aria-label="Excluir"><Trash2 size={14} /></button>
        </div>
      </div>
    </article>
  );
}

/* ───────────── Relatório mensal em PDF ───────────── */
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function gerarRelatorio({ mes, itens, usuario }) {
  const [ano, m] = mes.split("-");
  const periodo = `${MESES[Number(m) - 1]} de ${ano}`;
  const total = itens.length;
  const aprov = itens.filter((l) => l.status === "Aprovado").length;
  const reprov = itens.filter((l) => l.status === "Reprovado").length;
  const analise = itens.filter((l) => statusEfetivo(l) === "Cotada").length;
  const emAndamento = itens.filter((l) => statusEfetivo(l) === "Em andamento").length;
  const propostas = itens.filter((l) => l.status === "Proposta enviada").length;
  const precif = itens.filter((l) => l.precificacao && !estaAguardando(l)).length;
  const taxa = aprov + reprov ? Math.round((aprov / (aprov + reprov)) * 100) : 0;

  const stats = {};
  itens.forEach((l) => l.servicos.forEach((sv) => {
    const st = (stats[sv] = stats[sv] || { cot: 0, apr: 0 });
    st.cot++;
    if (l.status === "Aprovado" && (l.tipoAprovacao === "parcial" ? l.aprovados?.includes(sv) : true)) st.apr++;
  }));
  const rank = Object.entries(stats).sort((a, b) => b[1].cot - a[1].cot || a[0].localeCompare(b[0]));
  const max = rank[0]?.[1].cot || 1;

  const cor = { "Em andamento": "background:#ea580c;color:#fff", "Proposta enviada": "background:#0f766e;color:#fff", Cotada: "background:#facc15;color:#111", Aprovado: "background:#15803d;color:#fff", Reprovado: "background:#af1e24;color:#fff" };
  const ordenados = [...itens].sort((a, b) => String(a.numero).localeCompare(String(b.numero), "pt-BR", { numeric: true }));

  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatorio-Perfurac-${ano}-${m}</title>
<style>
@page{size:A4;margin:14mm 12mm 16mm}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:Arial,Helvetica,sans-serif;color:#111;font-size:11px;margin:0}
.top{display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #af1e24;padding-bottom:10px}
.top img{height:64px}
.top .t{text-align:right}
.top h1{margin:0;font-size:20px;color:#111}
.top .p{margin-top:4px;font-size:15px;font-weight:700;color:#af1e24}
.top .g{margin-top:3px;font-size:10px;color:#6b7280}
h2{font-size:13px;margin:20px 0 8px;padding-left:8px;border-left:4px solid #af1e24;text-transform:uppercase;letter-spacing:.5px}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:14px}
.k{border:1px solid #e5e7eb;border-top:4px solid #af1e24;border-radius:6px;padding:8px 10px;background:#f8f9fa}
.k b{display:block;font-size:22px;line-height:1.1}
.k span{font-size:9.5px;color:#4b5563}
.k.dk{background:#111;color:#fff;border-color:#111;border-top-color:#af1e24}.k.dk span{color:#d1d5db}
table{width:100%;border-collapse:collapse}
th{background:#111;color:#fff;text-align:left;padding:6px 7px;font-size:10px}
td{padding:5px 7px;border-bottom:1px solid #e5e7eb;vertical-align:top}
tr{page-break-inside:avoid}
tbody tr:nth-child(even){background:#f8f9fa}
.c{text-align:center}.pos{width:28px;text-align:center;font-weight:700;color:#af1e24}
.bar{height:8px;background:#e5e7eb;border-radius:4px;min-width:90px}.bar i{display:block;height:8px;border-radius:4px;background:#af1e24}
.tag{display:inline-block;padding:2px 7px;border-radius:10px;font-size:9px;font-weight:700;white-space:nowrap}
.ft{position:fixed;left:0;right:0;bottom:0;border-top:1px solid #d1d5db;padding-top:4px;font-size:9px;color:#6b7280;display:flex;justify-content:space-between}
.vazio{color:#6b7280;padding:10px 0}
</style></head><body>
<div class="top"><img src="${LOGO}" alt="Perfurac">
 <div class="t"><h1>Relatório Mensal de Levantamentos</h1><div class="p">${esc(periodo)}</div>
 <div class="g">Gerado em ${new Date().toLocaleString("pt-BR")} por ${esc(usuario.nome)}</div></div></div>

<div class="kpis">
 <div class="k dk"><b>${total}</b><span>Levantamentos no mês</span></div>
 <div class="k"><b style="color:#15803d">${aprov}</b><span>Aprovados</span></div>
 <div class="k"><b style="color:#af1e24">${reprov}</b><span>Reprovados</span></div>
 <div class="k"><b style="color:#a16207">${analise}</b><span>Cotadas</span></div>
 <div class="k"><b>${propostas}</b><span>Propostas enviadas</span></div>
 <div class="k"><b>${emAndamento}</b><span>Em andamento</span></div>
 <div class="k"><b>${precif}</b><span>Enviadas aos cuidados de</span></div>
</div>
<p style="margin:8px 0 0;color:#4b5563">Taxa de aprovação (aprovados entre os já decididos): <b>${taxa}%</b></p>

<h2>Ranking de serviços cotados</h2>
${rank.length ? `<table><thead><tr><th class="c">#</th><th>Serviço</th><th class="c">Cotações</th><th class="c">Aprovados</th><th class="c">% dos levantamentos</th><th>Volume</th></tr></thead><tbody>
${rank.map(([sv, st], i) => `<tr><td class="pos">${i + 1}º</td><td><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${corServico(sv)};margin-right:6px"></span><b>${esc(sv)}</b></td><td class="c">${st.cot}</td><td class="c">${st.apr}</td><td class="c">${Math.round((st.cot / total) * 100)}%</td><td><div class="bar"><i style="width:${(st.cot / max) * 100}%;background:${corServico(sv)}"></i></div></td></tr>`).join("")}
</tbody></table>` : `<p class="vazio">Sem serviços cotados no período.</p>`}

<h2>Levantamentos do mês</h2>
<table><thead><tr><th>Nº</th><th>Cliente</th><th>Obra</th><th>Levant.</th><th>Serviços</th><th>Status</th></tr></thead><tbody>
${ordenados.map((l) => {
  const parcial = l.status === "Aprovado" && l.tipoAprovacao === "parcial";
  const svs = l.servicos.map((sv) => esc(sv) + (qtdTxt(l.quantidades?.[sv]) ? " (" + esc(qtdTxt(l.quantidades?.[sv])) + ")" : "") + (parcial && l.aprovados?.includes(sv) ? " ✓" : "")).join(", ");
  return `<tr><td><b>#${esc(l.numero)}</b>${l.revisao ? "<br><small>(Revisão)</small>" : ""}</td><td>${esc(l.cliente)}</td><td>${esc(l.endereco)}</td><td>${fmtData(l.dataLevantamento)}</td><td>${svs}</td><td><span class="tag" style="${cor[statusEfetivo(l)]}">${esc(statusEfetivo(l))}${l.status === "Aprovado" ? (parcial ? " parcial" : " total") : ""}</span>${l.status === "Aprovado" && l.dataAprovacao ? `<br><small>${fmtData(l.dataAprovacao)}</small>` : ""}${estaAguardando(l) ? `<br><small style="color:#af1e24"><b>Aguardando cliente</b></small>` : ""}${estaAnalise(l) && !estaAguardando(l) ? `<br><small style="color:#af1e24"><b>Em análise interna</b></small>` : ""}</td></tr>`;
}).join("")}
</tbody></table>
<div class="ft"><span>Perfurac Engenharia de Fundações - Fides, Honor, Labor</span><span>Relatório de ${esc(periodo)}</span></div>
</body></html>`;

  const antigo = document.title;
  document.title = `Relatorio-Perfurac-${ano}-${m}`;
  const iframe = document.createElement("iframe");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(iframe);
  const w = iframe.contentWindow;
  w.document.open(); w.document.write(html); w.document.close();
  const limpar = () => { document.title = antigo; iframe.remove(); };
  w.onafterprint = limpar;
  setTimeout(() => iframe.isConnected && limpar(), 120000);
  const go = () => { w.focus(); w.print(); };
  const img = w.document.querySelector("img");
  if (img && !img.complete) { img.onload = go; img.onerror = go; } else setTimeout(go, 250);
}

/* ───────────── Loading de gravação ───────────── */
function SalvandoOverlay({ estado }) {
  const ok = estado.fase === "ok";
  const mask = "radial-gradient(farthest-side, transparent calc(100% - 7px), #000 calc(100% - 6px))";
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md" role="status" aria-live="polite">
      <div className="pop relative w-full max-w-xs overflow-hidden rounded-3xl bg-white p-8 text-center shadow-[0_40px_90px_-20px_rgba(0,0,0,.85)]">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-[#af1e24]" />
        {ok ? (
          <div className="pop mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-green-100 text-green-600"><CheckCircle2 size={56} /></div>
        ) : (
          <div className="relative mx-auto h-24 w-24">
            <div className="absolute inset-0 rounded-full" style={{ background: "conic-gradient(from 0deg, rgba(175,30,36,0), #af1e24)", WebkitMask: mask, mask, animation: "girar .9s linear infinite" }} />
            <div className="absolute inset-0 rounded-full bg-[#af1e24]/10" style={{ WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 7px), #000 calc(100% - 6px))", mask }} />
            <div className="absolute inset-3 flex items-center justify-center rounded-full bg-white p-2 shadow-inner"><img src={LOGO} alt="" className="h-full w-full object-contain" /></div>
          </div>
        )}
        <p className="mt-5 text-lg font-extrabold text-[#111111]">
          {ok ? estado.textos?.ok || (estado.edicao ? "Alterações salvas!" : "Levantamento salvo!") : estado.textos?.loading || (estado.edicao ? "Atualizando levantamento..." : "Salvando levantamento...")}
        </p>
        <p className="mt-1 text-sm text-gray-500">{ok ? estado.textos?.okSub || "Tudo certo." : estado.textos?.sub || "Gravando no banco de dados. Aguarde."}</p>
        {!ok && (
          <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-gray-200">
            <div className="h-full rounded-full bg-gradient-to-r from-[#d62d34] to-[#af1e24]" style={{ animation: "barra 2s ease-out forwards" }} />
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────────── Animação: hélice contínua + cravação de perfil metálico ───────────── */
function AnimacaoFundacao({ largura }) {
  if (!largura || largura < 80) return null;
  return (
    <svg viewBox="0 0 150 96" className="fnd pointer-events-none absolute right-2 top-2" style={{ width: largura, height: (largura * 96) / 150, WebkitMaskImage: "linear-gradient(to right, transparent 0, #000 16%)", maskImage: "linear-gradient(to right, transparent 0, #000 16%)" }} role="img" aria-label="Hélice contínua perfurando e martelo cravando um perfil metálico">
      <style>{`
        .fnd .descer{animation:fnd-desce 4s ease-in-out infinite alternate}
        .fnd .girar{animation:fnd-gira .6s linear infinite}
        .fnd .afund{animation:fnd-afunda 6s linear infinite}
        .fnd .mart{animation:fnd-mart 1.2s ease-in infinite}
        .fnd .fag{transform-origin:113px 32px;animation:fnd-fag 1.2s linear infinite}
        .fnd .pou{animation:fnd-pou 1.4s ease-out infinite;opacity:0}
        @keyframes fnd-desce{from{transform:translateY(0)}to{transform:translateY(18px)}}
        @keyframes fnd-gira{from{transform:translateY(0)}to{transform:translateY(8px)}}
        @keyframes fnd-afunda{0%,15%{transform:translateY(0)}16%,35%{transform:translateY(2px)}36%,55%{transform:translateY(4px)}56%,75%{transform:translateY(6px)}76%,95%{transform:translateY(8px)}96%,100%{transform:translateY(10px)}}
        @keyframes fnd-mart{0%{transform:translateY(-18px)}60%{transform:translateY(-18px)}78%{transform:translateY(0)}84%{transform:translateY(-3px)}100%{transform:translateY(-18px)}}
        @keyframes fnd-fag{0%,74%{opacity:0;transform:scale(.4)}78%{opacity:1;transform:scale(1.2)}92%,100%{opacity:0;transform:scale(1.7)}}
        @keyframes fnd-pou{0%{opacity:0;transform:translate(0,0)}20%{opacity:.85}100%{opacity:0;transform:translate(var(--dx),-14px)}}
        @media (prefers-reduced-motion: reduce){.fnd *{animation:none!important}}
      `}</style>
      <defs>
        <clipPath id="fnd-clip"><rect x="28" y="18" width="26" height="66" /></clipPath>
        <clipPath id="fnd-solo"><rect x="0" y="0" width="150" height="70" /></clipPath>
      </defs>
      <g clipPath="url(#fnd-solo)">
      {/* torre da perfuratriz */}
      <rect x="12" y="4" width="4" height="68" rx="1" fill="#6b7280" />
      <rect x="10" y="2" width="8" height="3" rx="1" fill="#9ca3af" />
      {/* hélice contínua */}
      <g className="descer">
        <rect x="16" y="6" width="18" height="3" fill="#6b7280" />
        <rect x="33" y="3" width="16" height="9" rx="2" fill="#af1e24" />
        <rect x="39" y="12" width="4" height="76" fill="#e5e7eb" />
        <g clipPath="url(#fnd-clip)">
          <g className="girar">
            {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M31 ${10 + i * 8} L51 ${15 + i * 8}`} stroke="#af1e24" strokeWidth="3" strokeLinecap="round" />)}
          </g>
        </g>
      </g>
      {/* perfil metálico + martelo */}
      <rect x="112.5" y="0" width="1" height="70" fill="#4b5563" />
      <g className="afund">
        <rect x="108" y="35" width="10" height="50" fill="#9ca3af" />
        <rect x="110.5" y="35" width="5" height="50" fill="#6b7280" />
        <rect x="106" y="32" width="14" height="3" fill="#e5e7eb" />
        <g className="mart">
          <rect x="102" y="21" width="22" height="11" rx="2" fill="#af1e24" />
          <rect x="102" y="21" width="22" height="3" rx="1.5" fill="#d62d34" />
        </g>
      </g>
      <g className="fag" stroke="#facc15" strokeWidth="1.5" strokeLinecap="round">
        <path d="M113 32 L113 26" /><path d="M113 32 L106 28" /><path d="M113 32 L120 28" />
      </g>
      </g>
      {/* solo */}
      <rect x="0" y="70" width="150" height="26" fill="#af1e24" opacity=".07" />
      <rect x="0" y="70" width="150" height="2" fill="#6b7280" />
      {/* poeira da perfuração */}
      {[[-9, 0], [8, 0.45], [-4, 0.9]].map(([dx, d], i) => <circle key={i} className="pou" cx="41" cy="68" r="2" fill="#9ca3af" style={{ "--dx": `${dx}px`, animationDelay: `${d}s` }} />)}
    </svg>
  );
}

/* ───────────── App principal ───────────── */
export default function App() {
  // Neutraliza o CSS padrão do template Vite (#root com largura fixa, texto centralizado)
  useEffect(() => {
    const el = document.createElement("style");
    el.textContent = `html,body,#root{width:100%!important;max-width:none!important;min-height:100vh;margin:0!important;padding:0!important;display:block!important;text-align:left!important;place-items:initial!important}@keyframes pop{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}.pop{animation:pop .25s ease-out}@keyframes girar{to{transform:rotate(360deg)}}@keyframes barra{from{width:4%}to{width:96%}}.cards-scroll{scroll-behavior:smooth}.cards-scroll::-webkit-scrollbar{width:12px}.cards-scroll::-webkit-scrollbar-track{background:rgba(17,17,17,.06);border-radius:999px;margin:6px 0}.cards-scroll::-webkit-scrollbar-thumb{background:linear-gradient(#d62d34,#af1e24);border-radius:999px;border:3px solid transparent;background-clip:padding-box}.cards-scroll::-webkit-scrollbar-thumb:hover{background:#8f181d;background-clip:padding-box;border:3px solid transparent}@supports not selector(::-webkit-scrollbar){.cards-scroll{scrollbar-width:thin;scrollbar-color:#af1e24 transparent}}@media (prefers-reduced-motion:reduce){.pop{animation:none}}`;
    document.head.appendChild(el);
    return () => el.remove();
  }, []);

  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("perfurac_user")); } catch { return null; }
  });
  const [pronto, setPronto] = useState(false);
  const [levs, setLevs] = useState([]);
  const [mes, setMes] = useState(mesAtual());
  const [busca, setBusca] = useState("");
  const [buscaTodos, setBuscaTodos] = useState(false);
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [form, setForm] = useState(null); // null | "novo" | objeto
  const [excluir, setExcluir] = useState(null);
  const [ver, setVer] = useState(null);
  const [qt, setQt] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const kpiRef = useRef(null);
  const titRef = useRef(null);
  const chipsRef = useRef(null);
  const [animW, setAnimW] = useState(0);
  const [reset, setReset] = useState(() => {
    try { const q = new URLSearchParams(window.location.search); return q.get("mode") === "resetPassword" ? q.get("oobCode") : null; } catch { return null; }
  });
  const [salvando, setSalvando] = useState(null);
  const [painel, setPainel] = useState(null); // "usuarios" | "auditoria"
  const [erroGlobal, setErroGlobal] = useState("");

  // Seed do usuário padrão
  useEffect(() => {
    (async () => {
      try {
        const limite = new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 15000));
        await Promise.race([(async () => {
          const ref = doc(db, "usuarios", "perfurac");
          if (!(await getDoc(ref)).exists())
            await setDoc(ref, { login: "perfurac", senha: "perfurac2027", perfil: "master", nome: "Administrador Perfurac", criadoEm: serverTimestamp() });
        })(), limite]);
      } catch (e) {
        setErroGlobal(e.message === "timeout" ? "O banco de dados não respondeu. Verifique a internet e recarregue a página." : "Falha ao acessar o Firestore. Confira as regras de segurança do projeto.");
      }
      setPronto(true);
    })();
  }, []);

  // Mede o título e os selos do card de totais: a animação só ocupa o espaço que sobra
  useEffect(() => {
    const el = kpiRef.current, tit = titRef.current, chips = chipsRef.current;
    if (!el || !tit || !chips || typeof ResizeObserver === "undefined") return;
    const calc = () => {
      const W = el.offsetWidth;
      const tituloDir = (tit.offsetParent ? tit.offsetParent.offsetLeft : 16) + tit.offsetLeft + tit.offsetWidth;
      const selosDir = chips.offsetLeft + Math.max(0, ...Array.from(chips.children).map((c) => c.offsetLeft + c.offsetWidth));
      let w = Math.min(168, W - 8 - (tituloDir + 12));
      if (W - 8 - w < selosDir && (w * 96) / 150 + 8 > 76) w = Math.min(w, 108);
      setAnimW(w >= 70 ? Math.round(w) : 0);
    };
    const ro = new ResizeObserver(calc);
    ro.observe(el); ro.observe(tit); ro.observe(chips);
    calc();
    return () => ro.disconnect();
  }, [user, pronto, reset, mes, carregando]);

  // Registra cada entrada no sistema (login novo ou sessão salva reaberta) uma vez por aba
  useEffect(() => {
    if (!user) return;
    try {
      if (sessionStorage.getItem("perfurac_registrado")) return;
      sessionStorage.setItem("perfurac_registrado", "1");
      const viaLogin = sessionStorage.getItem("perfurac_via_login") === "1";
      sessionStorage.removeItem("perfurac_via_login");
      registrarLog(user, "Entrou", viaLogin ? "Entrou no sistema (login)" : "Abriu o sistema (sessão salva)").catch(() => {});
      updateDoc(doc(db, "usuarios", user.id), { ultimoAcesso: serverTimestamp(), totalAcessos: increment(1) }).catch(() => {});
    } catch {}
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setCarregando(true);
    return onSnapshot(query(collection(db, "levantamentos"), orderBy("criadoEm", "desc")),
      (s) => { setLevs(s.docs.map((d) => { const x = d.data(); return { id: d.id, ...x, status: x.status === "Em Análise" ? "Cotada" : x.status }; })); setCarregando(false); },
      () => { setErroGlobal("Sem permissão para ler os levantamentos."); setCarregando(false); });
  }, [user]);

  const entrar = (u) => {
    const sess = { id: u.id, nome: u.nome, login: u.login, perfil: u.perfil };
    try { localStorage.setItem("perfurac_user", JSON.stringify(sess)); } catch {}
    setUser(sess);
  };
  const sair = () => { try { localStorage.removeItem("perfurac_user"); sessionStorage.removeItem("perfurac_registrado"); } catch {} signOut(auth).catch(() => {}); setUser(null); };

  const clientes = useMemo(() => [...new Set(levs.map((l) => l.cliente))].sort(), [levs]);
  const anos = useMemo(() => {
    const cur = new Date().getFullYear();
    const ys = [Number(mes.slice(0, 4)), ...levs.map((l) => Number(mesDe(l).slice(0, 4))).filter(Boolean)];
    const min = Math.min(2024, cur, ...ys), max = Math.max(cur + 5, ...ys);
    return Array.from({ length: max - min + 1 }, (_, i) => min + i);
  }, [levs, mes]);
  const perfisUsados = useMemo(() => [...new Set(levs.flatMap((l) => (l.quantidades?.["Perfil Metálico"]?.itens || []).map((i) => String(i.d || "").trim()).filter(Boolean)))].sort(), [levs]);
  const proximoNumero = useMemo(() => {
    const nums = levs.map((l) => parseInt((String(l.numero).match(/^\s*#?(\d+)/) || [])[1], 10)).filter((n) => !isNaN(n));
    return String((nums.length ? Math.max(...nums) : 0) + 1);
  }, [levs]);
  const doMes = useMemo(() => levs.filter((l) => mesDe(l) === mes), [levs, mes]);
  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const okStatus = (l) => { const st = statusEfetivo(l); return filtroStatus === "todos" || (filtroStatus === "prop+aprov" ? st === "Proposta enviada" || st === "Aprovado" : st === filtroStatus); };
    return (buscaTodos ? levs : doMes).filter((l) => okStatus(l) && (!q || [l.numero, l.cliente, l.endereco, l.solicitante].some((v) => String(v).toLowerCase().includes(q))));
  }, [doMes, levs, busca, buscaTodos, filtroStatus]);

  const ranking = useMemo(() => {
    const c = {};
    doMes.forEach((l) => l.servicos.forEach((s) => (c[s] = (c[s] || 0) + 1)));
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }, [doMes]);
  const aprov = doMes.filter((l) => l.status === "Aprovado").length;
  const reprov = doMes.filter((l) => l.status === "Reprovado").length;
  const analise = doMes.filter((l) => statusEfetivo(l) === "Cotada").length;
  const propostas = doMes.filter((l) => l.status === "Proposta enviada").length;

  const salvar = async (f) => {
    if (salvando) return;
    const dados = {
      numero: f.numero.trim(), cliente: f.cliente.trim(), endereco: f.endereco.trim(),
      dataPedido: f.dataPedido, dataLevantamento: f.dataLevantamento,
      precificacao: f.precificacao, precificadores: f.precificacao ? f.precificadores : [], dataPrecificacao: f.precificacao ? f.dataPrecificacao : "",
      servicos: f.servicos, status: f.status,
      solicitante: f.solicitante.trim(), email: f.email.trim(), telefone: f.telefone.trim(),
      temProjeto: !!f.temProjeto, temSondagem: !!f.temSondagem, revisao: !!f.revisao,
      dataAprovacao: f.status === "Aprovado" ? f.dataAprovacao : "",
      dataProposta: f.dataProposta || "", tipoProposta: f.tipoProposta || "total",
      propostaServicos: f.tipoProposta === "parcial" ? (f.propostaServicos || []) : f.servicos,
      aguardandoCliente: !!f.aguardandoCliente && !f.precificacao,
      analiseInterna: !!f.analiseInterna && !f.precificacao && !f.aguardandoCliente,
      quantidades: Object.fromEntries(f.servicos.map((sv) => {
        const q = f.quantidades?.[sv];
        if (!q) return null;
        if (q.itens) { const it = q.itens.filter((i) => Number(i.m) > 0).map((i) => ({ d: String(i.d ?? "").trim(), m: Number(i.m) })); return it.length ? [sv, { itens: it }] : null; }
        return qtdValida(q) ? [sv, { qtd: Number(q.qtd), un: q.un }] : null;
      }).filter(Boolean)),
      tipoAprovacao: f.status === "Aprovado" ? f.tipoAprovacao : "",
      aprovados: f.status === "Aprovado" ? (f.tipoAprovacao === "total" ? f.servicos : f.aprovados) : [],
      motivoReprovacao: f.status === "Reprovado" ? f.motivoReprovacao.trim() : "",
    };
    const nome = `${user.nome} (${user.login})`;
    const inicio = Date.now();
    setSalvando({ fase: "loading", edicao: !!f.id });
    try {
      const gravar = async () => {
        if (f.id) {
          await updateDoc(doc(db, "levantamentos", f.id), { ...dados, editadoPor: nome, editadoEm: serverTimestamp() });
          await registrarLog(user, "Editou", `Editou o levantamento #${dados.numero} - ${dados.cliente}`, { endereco: dados.endereco });
        } else {
          await addDoc(collection(db, "levantamentos"), { ...dados, criadoPor: nome, criadoEm: serverTimestamp(), editadoPor: "", editadoEm: null });
          await registrarLog(user, "Criou", `Criou o levantamento #${dados.numero} - ${dados.cliente}`, { endereco: dados.endereco });
        }
      };
      const limite = new Promise((_, rej) => setTimeout(() => rej(new Error("Tempo esgotado. Verifique a conexão com a internet e tente novamente.")), 20000));
      await Promise.race([gravar(), limite]);
      const falta = 2000 - (Date.now() - inicio);
      if (falta > 0) await new Promise((r) => setTimeout(r, falta));
      setSalvando({ fase: "ok", edicao: !!f.id });
      await new Promise((r) => setTimeout(r, 700));
      const m = (dados.dataLevantamento || dados.dataPedido).slice(0, 7);
      if (m) setMes(m);
      setForm(null);
      setSalvando(null);
    } catch (e) { setSalvando(null); alert("Erro ao salvar: " + e.message); }
  };

  const confirmarExclusao = async () => {
    try {
      await deleteDoc(doc(db, "levantamentos", excluir.id));
      await registrarLog(user, "Excluiu", `Excluiu o levantamento #${excluir.numero} - ${excluir.cliente}`, { endereco: excluir.endereco });
    } catch (e) { alert("Erro ao excluir: " + e.message); }
    setExcluir(null);
  };

  if (reset) return <ResetSenha oobCode={reset} onFim={() => { try { window.history.replaceState({}, "", window.location.pathname); } catch {} setReset(null); }} />;
  if (!pronto) return <div className="min-h-screen bg-[#0d0d0d]"><SalvandoOverlay estado={{ fase: "loading", textos: { loading: "Conectando ao sistema...", sub: "Verificando o banco de dados. Aguarde." } }} /></div>;
  if (!user) return <><Login onLogin={entrar} />{erroGlobal && <p className="fixed bottom-4 left-1/2 -translate-x-1/2 rounded bg-white px-3 py-2 text-sm text-[#af1e24]">{erroGlobal}</p>}</>;

  const master = user.perfil === "master";
  const maxRank = ranking[0]?.[1] || 1;

  return (
    <div className="flex min-h-screen flex-col bg-[#f3f4f6] lg:h-screen lg:overflow-hidden bg-[radial-gradient(ellipse_at_top_right,rgba(175,30,36,.09),transparent_55%)] text-[#111111]">
      <header className="relative z-40 shrink-0 border-b border-[#af1e24]/60 bg-gradient-to-r from-[#0d0d0d] via-[#161616] to-[#1f1f1f] text-white shadow-[0_10px_30px_-10px_rgba(0,0,0,.6)]">
        <div className="flex w-full flex-wrap items-center gap-3 px-4 py-2 sm:px-6 lg:px-10">
          <LogoPill size="h-11 w-11" />
          <span className="hidden text-sm text-gray-400 sm:inline">Cadastro de Levantamento</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {master && <>
              <button onClick={() => setPainel("usuarios")} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-sm font-medium backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/15"><Users size={16} /><span className="hidden sm:inline">Gerenciar usuários</span></button>
              <button onClick={() => setPainel("auditoria")} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-sm font-medium backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/15"><History size={16} /><span className="hidden sm:inline">Auditoria</span></button>
            </>}
            <span className="hidden text-sm md:inline">{user.nome} <span className="ml-1 rounded-full bg-[#af1e24] px-2 py-0.5 text-xs font-semibold">{master ? "Master" : "Comum"}</span></span>
            <button onClick={sair} className="rounded-xl border border-white/15 bg-white/5 p-2.5 transition hover:bg-[#af1e24]" aria-label="Sair"><LogOut size={16} /></button>
          </div>
        </div>
      </header>

      <main className="flex w-full flex-col gap-4 px-4 py-4 sm:px-6 lg:min-h-0 lg:flex-1 lg:px-10">
        {erroGlobal && <p className="rounded-lg border border-[#af1e24] bg-white p-3 text-sm text-[#af1e24]">{erroGlobal}</p>}

        <div className="flex flex-wrap items-end gap-3">
          <Campo label="Mês">
            <select disabled={buscaTodos} className={inputCls + " min-w-[130px] bg-white disabled:opacity-50"} value={mes.slice(5, 7)} onChange={(e) => setMes(mes.slice(0, 4) + "-" + e.target.value)}>
              {MESES.map((n, i) => { const v = String(i + 1).padStart(2, "0"); return <option key={v} value={v}>{n}</option>; })}
            </select>
          </Campo>
          <Campo label="Ano">
            <select disabled={buscaTodos} className={inputCls + " min-w-[110px] bg-white disabled:opacity-50"} value={mes.slice(0, 4)} onChange={(e) => setMes(e.target.value + "-" + mes.slice(5, 7))}>
              {anos.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </Campo>
          <Campo label="Status">
            <select className={inputCls + " min-w-[150px] bg-white"} value={filtroStatus} onChange={(e) => setFiltroStatus(e.target.value)}>
              <option value="todos">Todos os status</option>
              <option value="prop+aprov">Proposta enviada + Aprovado</option>
              <option value="Proposta enviada">Proposta enviada</option>
              <option value="Aprovado">Aprovado</option>
              <option value="Cotada">Cotada</option>
              <option value="Em andamento">Em andamento</option>
              <option value="Reprovado">Reprovado</option>
            </select>
          </Campo>
          <div className="relative min-w-[140px] flex-1">
            <Search size={16} className="absolute left-3.5 top-3.5 text-gray-400" />
            <input className={inputCls + " bg-white pl-10 shadow-sm"} placeholder="Buscar por número, cliente ou endereço" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
          <Toggle checked={buscaTodos} onChange={setBuscaTodos}>Busca todos</Toggle>
          <button className={btnGhost + " disabled:cursor-not-allowed disabled:opacity-50"} disabled={!doMes.length} onClick={() => { registrarLog(user, "Relatório", `Gerou o relatório de ${MESES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)} (${doMes.length} ${doMes.length === 1 ? "levantamento" : "levantamentos"})`).catch(() => {}); gerarRelatorio({ mes, itens: doMes, usuario: user }); }} title="Gerar relatório do mês em PDF"><FileDown size={16} />Relatório PDF</button>
          <button className={btnPrimary} onClick={() => setForm("novo")}><Plus size={16} />Novo levantamento / obra</button>
        </div>

        <section className={`grid gap-4 lg:grid-cols-3 ${carregando ? "animate-pulse" : ""}`}>
          <div ref={kpiRef} className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#111111] to-[#2a2a2a] p-4 text-white shadow-[0_20px_40px_-18px_rgba(17,17,17,.7)]">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#af1e24]/50 blur-3xl" />
            <AnimacaoFundacao largura={animW} />
            <p className="relative flex items-center gap-2 text-sm text-gray-300"><FileText size={16} /><span ref={titRef}>Levantamentos em {MESES[Number(mes.slice(5, 7)) - 1]}/{mes.slice(0, 4)}</span></p>
            <p className="relative text-4xl font-extrabold leading-none text-white">{carregando ? "–" : doMes.length}</p>
            <div ref={chipsRef} className="relative mt-2 flex flex-wrap gap-1.5 whitespace-nowrap text-[11px] font-semibold leading-4 xl:flex-nowrap">
              <span className="rounded-full bg-green-600 px-2 py-1 text-white shadow-lg shadow-green-600/30">{aprov} aprovados</span>
              <span className="rounded-full bg-[#af1e24] px-2 py-1 text-white shadow-lg shadow-[#af1e24]/30">{reprov} reprovados</span>
              <span className="rounded-full bg-amber-400 px-2 py-1 text-[#111111]">{analise} cotadas</span>
              <span className="rounded-full bg-teal-700 px-2 py-1 text-white">{propostas} propostas</span>
            </div>
          </div>
          <div className="rounded-3xl border border-white bg-gradient-to-b from-white to-[#f4f5f7] p-4 shadow-[0_20px_40px_-20px_rgba(17,17,17,.35)] ring-1 ring-black/5">
            <p className="text-sm text-gray-500">Serviço mais cotado</p>
            {ranking[0] ? (
              <div className="mt-2 flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#d62d34] to-[#8f181d] text-white shadow-lg shadow-[#af1e24]/40"><Trophy size={22} /></span>
                <div><p className="text-xl font-extrabold leading-tight">{ranking[0][0]}</p>
                  <p className="text-sm text-gray-600">{ranking[0][1]} {ranking[0][1] === 1 ? "cotação" : "cotações"} no mês</p></div>
              </div>
            ) : <p className="mt-2 text-sm text-gray-500">Sem dados neste mês.</p>}
          </div>
          <div className="rounded-3xl border border-white bg-gradient-to-b from-white to-[#f4f5f7] p-4 shadow-[0_20px_40px_-20px_rgba(17,17,17,.35)] ring-1 ring-black/5">
            <p className="mb-2 flex items-center gap-2 text-sm text-gray-500"><BarChart3 size={16} />Ranking de serviços</p>
            <div className="space-y-1.5">
              {ranking.slice(0, 5).map(([sv, n]) => (
                <div key={sv} className="flex items-center gap-2 text-xs">
                  <span className="w-32 shrink-0 truncate font-semibold">{sv}</span>
                  <div className="h-2 flex-1 rounded-full bg-gray-200 shadow-inner"><div className="h-2 rounded-full bg-gradient-to-r from-[#d62d34] to-[#af1e24] shadow" style={{ width: `${(n / maxRank) * 100}%`, background: corServico(sv) }} /></div>
                  <span className="w-5 text-right font-bold text-[#af1e24]">{n}</span>
                  <span className="w-28 shrink-0 truncate text-right text-[11px] text-gray-500" title={somaQtd(doMes, sv)}>{somaQtd(doMes, sv)}</span>
                </div>
              ))}
              {!ranking.length && <p className="text-sm text-gray-500">Sem dados neste mês.</p>}
            </div>
          </div>
        </section>

        <div className="cards-scroll -mx-2 px-2 pb-6 pt-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {(buscaTodos || filtroStatus !== "todos") && !carregando && <p className="mb-3 text-xs font-semibold text-gray-500">{buscaTodos ? "Todos os meses e anos" : "Mês selecionado"}{filtroStatus !== "todos" ? ` · Status: ${filtroStatus === "prop+aprov" ? "Proposta enviada + Aprovado" : filtroStatus}` : ""}: {lista.length} {lista.length === 1 ? "resultado" : "resultados"}.</p>}
        {carregando ? (
          <section className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(min(100%,400px),1fr))]" aria-busy="true" aria-label="Carregando levantamentos">
            {Array.from({ length: 8 }, (_, i) => <CardSkeleton key={i} />)}
          </section>
        ) : lista.length ? (
          <section className="grid gap-4 [perspective:1400px] grid-cols-[repeat(auto-fill,minmax(min(100%,400px),1fr))]">
            {lista.map((l) => <Card key={l.id} l={l} onView={setVer} onQuant={setQt} onEdit={setForm} onDelete={setExcluir} />)}
          </section>
        ) : (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center text-gray-500">
            {busca ? "Nenhum levantamento encontrado para esta busca." : "Nenhum levantamento neste mês. Clique em “Novo levantamento / obra” para começar."}
          </div>
        )}
        </div>
      </main>

      {form && <FormLevantamento inicial={form === "novo" ? null : form} clientes={clientes} perfis={perfisUsados} proximo={proximoNumero} onClose={() => setForm(null)} onSave={salvar} />}
      {qt && <ModalQuantitativos l={qt} onClose={() => setQt(null)} />}
      {ver && <ModalVisualizar l={ver} onClose={() => setVer(null)} />}
      {painel === "usuarios" && master && <ModalUsuarios usuarioAtual={user} onClose={() => setPainel(null)} />}
      {painel === "auditoria" && master && <ModalAuditoria onClose={() => setPainel(null)} />}
      {excluir && (
        <Modal title="Excluir levantamento" onClose={() => setExcluir(null)}>
          <p className="text-sm">Tem certeza que deseja excluir o levantamento <b>#{excluir.numero} - {excluir.cliente}</b>? Esta ação não pode ser desfeita e ficará registrada na auditoria.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button className={btnGhost} onClick={() => setExcluir(null)}>Cancelar</button>
            <button className={btnPrimary} onClick={confirmarExclusao}><Trash2 size={16} />Excluir</button>
          </div>
        </Modal>
      )}
      {salvando && <SalvandoOverlay estado={salvando} />}
    </div>
  );
}