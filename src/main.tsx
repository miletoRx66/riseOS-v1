
  import { createRoot } from "react-dom/client";
  import App from "./app/App.tsx";
  import "./styles/index.css";

  // Links de convite e de recuperação de senha enviados pelo Supabase caem na
  // Site URL (raiz) com os tokens no hash. Leva para a tela de definir senha
  // antes do roteador montar, preservando o hash para a página processar.
  {
    const tipo = new URLSearchParams(window.location.hash.slice(1)).get("type");
    if ((tipo === "recovery" || tipo === "invite") && window.location.pathname !== "/redefinir-senha") {
      window.history.replaceState(null, "", `/redefinir-senha${window.location.hash}`);
    }
  }

  createRoot(document.getElementById("root")!).render(<App />);
  