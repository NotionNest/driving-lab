import { createRoot } from "react-dom/client";
import "./presentation/styles/game.css";
import "./presentation/styles/lab.css";
import "./presentation/styles/workspace.css";
import App from "./presentation/shell/App.jsx";

createRoot(document.getElementById("app")).render(<App />);
