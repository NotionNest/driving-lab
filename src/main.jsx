import { createRoot } from "react-dom/client";
import "./presentation/styles/game.css";
import "./presentation/styles/garage.css";
import "./presentation/styles/workspace.css";
import App from "./presentation/shell/App.jsx";
import "./presentation/lab/lab-console.css";
import "./presentation/shell/home-return.css";

createRoot(document.getElementById("app")).render(<App />);
