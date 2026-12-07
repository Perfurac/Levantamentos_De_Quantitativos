
import { X, HardHat } from "lucide-react";

const LOGO = "https://perfurac.com.br/wp-content/uploads/2023/08/Logo-Perfurac-70-2.png";

const LogoPill = ({ size = "h-14 w-14" }) => (
  <span className={`inline-flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1.5 shadow-lg ring-2 ring-[#af1e24]`}>
    <img
      src={LOGO}
      alt="Perfurac"
      className="h-full w-full object-contain"
    />
  </span>
);

function Modal({ title, onClose, children, wide, logo }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm">
      <div className={`pop my-6 w-full overflow-hidden ${wide ? "max-w-4xl" : "max-w-md"} rounded-2xl bg-white shadow-[0_40px_80px_-20px_rgba(0,0,0,.6)]`}>

        {/* Cabeçalho */}
        <div className="flex items-center justify-between border-b-2 border-[#af1e24] bg-gradient-to-r from-[#111111] to-[#2a2a2a] px-5 py-3.5 text-white">

          <div className="flex items-center gap-3">
            {logo && <LogoPill size="h-11 w-11" />}
            <h3 className="font-semibold">{title}</h3>
          </div>

          <button onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>

        </div>

        {/* Conteúdo */}
        <div className="p-5">
          {children}
        </div>

      </div>
    </div>
  );
}

export default Modal;
