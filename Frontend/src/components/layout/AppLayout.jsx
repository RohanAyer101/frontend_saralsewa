import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';
import FloatingHelp from './FloatingHelp.jsx';
import AuthModal from '../../features/auth/AuthModal.jsx';
import HelpModal from '../../features/help/HelpModal.jsx';

export default function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] transition-colors duration-200 dark:bg-[#0B1120] dark:text-[#F8FAFC]">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <FloatingHelp />
      <AuthModal />
      <HelpModal />
    </div>
  );
}
