import React from "react";
import { createRoot } from "react-dom/client";

const monthlyRevenue = 89000;
const profile = () => {};

function exportCsv() {
  throw new Error("Not implemented");
}

function App() {
  return (
    <>
      <h1>Operations dashboard</h1>
      <p>Monthly revenue: {monthlyRevenue}</p>
      <button onClick={profile}>Save profile</button>
      <a href="#">Transactions</a>
      <button
        onClick={() => {
          try {
            exportCsv();
          } catch {}
        }}
      >
        Export CSV
      </button>
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
