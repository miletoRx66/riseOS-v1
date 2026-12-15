import { createRoot } from "react-dom/client";
import App from "./app/App.tsx";
import "./styles/index.css";
import { redirecionamentoLinkAuth } from "./lib/authLinks";

// Links de convite e de recuperação de senha caem na Site URL (raiz) com os
// tokens no hash. Leva para a tela de definir senha antes do roteador montar.
const destino = redirecionamentoLinkAuth(window.location.pathname, window.location.hash);
if (destino) window.history.replaceState(null, "", destino);

createRoot(document.getElementById("root")!).render(<App />);
