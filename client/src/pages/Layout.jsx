import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import HRAssistant from "../components/HRAssistant";

const Layout = () => {
  const { pathname } = useLocation();
  if (pathname.startsWith("/print/")) return <Outlet />;
  return <div className="flex h-screen overflow-hidden bg-[#F8FAFC] print:block print:h-auto print:overflow-visible print:bg-white"><Sidebar><Outlet /></Sidebar><HRAssistant /></div>;
};

export default Layout;
