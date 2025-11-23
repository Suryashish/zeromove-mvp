// import Navbar from '../components/navbar/navbar';
import { useState } from 'react';
import Sidebar from '../components/sidebar/Sidebar';
import MoveIDE from '../components/ide/MoveIDE';
import Terminal from '../components/terminal/Terminal';
import './landing.css';

export default function Landing() {
  const [sidebarPanelOpen, setSidebarPanelOpen] = useState(false);

  return (
    <div className="landing-page">
      {/* <Navbar /> */}
      <div className="landing-shell">
        <Sidebar onPanelOpenChange={setSidebarPanelOpen} />
        <main className="landing-main" data-terminal-anchor="main">
          <MoveIDE />
          <Terminal sidebarPanelOpen={sidebarPanelOpen} />
        </main>
      </div>
    </div>
  );
}
