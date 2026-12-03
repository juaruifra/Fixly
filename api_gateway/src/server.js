import { createApp } from "./app.js";
import { config } from "./config/env.js";

const app = createApp(config);

app.listen(config.port, config.host, () => {
  console.log("----------------------------------------");
  console.log("API Gateway de Fixly iniciado");
  console.log(`Gateway: http://${config.host}:${config.port}`);
  console.log(`Backend: ${config.backendUrl}`);
  console.log(`Backend IA: ${config.backendIaUrl}`);
  console.log("----------------------------------------");
});