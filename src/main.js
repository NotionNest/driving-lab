import "./presentation/styles/game.css";
import "./presentation/styles/lab.css";
import navigation from "./presentation/layout/navigation.html?raw";
import exam from "./presentation/layout/exam.html?raw";
import training from "./presentation/layout/training.html?raw";
import garage from "./presentation/layout/garage.html?raw";
import lab from "./presentation/lab/lab.html?raw";
import { mountGame } from "./application/game/controller.js";

// These fragments are static source assets; do not interpolate external input here.
document.querySelector("#app").innerHTML = [navigation, exam, training, garage, lab].join("\n");
mountGame();
