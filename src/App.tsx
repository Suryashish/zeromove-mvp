import "@aptos-labs/wallet-adapter-ant-design/dist/index.css";
import './App.css'
import { Routes, Route } from "react-router-dom";

import Builder from "./pages/builder";
import Landing from "./pages/landing";
import Lol from "./pages/lol";
import Github from "./pages/github";

function App() {

  return (
    <>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/builder" element={<Builder />} />
        <Route path="/lol" element={<Lol />} />
        <Route path="/auth/github/callback" element={<Github />} />
      </Routes>
    </>
  )
}

export default App
