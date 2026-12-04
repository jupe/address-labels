import { render } from "preact";
import { App } from "./ui/App";
import { registerServiceWorker } from "./ui/pwa";
import "./styles.css";

render(<App />, document.getElementById("app")!);
registerServiceWorker();
