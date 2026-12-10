import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ToastProvider } from "./components/Toast";
import { BrandProvider } from "./brand";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrandProvider>
      <ToastProvider>
        <App />
      </ToastProvider>
    </BrandProvider>
  </React.StrictMode>
);
