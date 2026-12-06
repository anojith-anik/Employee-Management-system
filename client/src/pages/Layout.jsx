import { useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import HRAssistant from "../components/HRAssistant";

const Layout = () => {
  const { pathname } = useLocation();
  const [hrAssistantOpen, setHrAssistantOpen] = useState(false);
  if (pathname.startsWith("/print/")) return <Outlet />;
  return <div className="flex h-screen overflow-hidden bg-[#F8FAFC] print:block print:h-auto print:overflow-visible print:bg-white"><Sidebar hrAssistantOpen={hrAssistantOpen} onToggleHrAssistant={() => setHrAssistantOpen((open) => !open)}><Outlet /></Sidebar><HRAssistant isOpen={hrAssistantOpen} onClose={() => setHrAssistantOpen(false)} /></div>;
};

export default Layout;
