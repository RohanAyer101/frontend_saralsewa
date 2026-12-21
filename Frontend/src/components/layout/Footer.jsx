import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useModal } from '../../context/ModalContext.jsx';
import {
  RiCashLine,
  RiChat3Line,
  RiDropLine,
  RiFlashlightLine,
  RiKeyLine,
  RiLinksLine,
  RiPhoneLine,
  RiShieldCheckLine,
  RiShieldKeyholeLine,
  RiToolsLine,
  RiUserStarLine
} from 'react-icons/ri';

const API_DOCS_URL = import.meta.env.VITE_API_DOCS_URL || 'http://localhost:4000/api-docs';

export default function Footer() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { openAuth, openHelp } = useModal();

  return (
    <footer className="footer mt-auto border-t border-slate-800 bg-slate-900 py-12 text-slate-400">
      <div className="container mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 text-xs sm:grid-cols-2 md:grid-cols-4">
        <div>
          <button type="button" className="mb-3 flex items-center gap-2" onClick={() => navigate('/')}>
            <img src="/assets/logo.png" className="h-8 w-8 rounded-full bg-white object-contain" alt="Saral Sewa logo" />
            <span className="font-heading text-lg font-black text-white">Saral Sewa</span>
          </button>
          <p className="leading-relaxed text-slate-400">
            Nepal&apos;s premier on-demand marketplace connecting certified plumbers, electricians and home technicians with
            households across Kathmandu, Lalitpur, Bhaktapur &amp; Pokhara.
          </p>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-bold text-white">Quick Repair Services</h4>
          <ul className="space-y-2">
            <li>
              <button type="button" className="hover:text-white" onClick={() => navigate('/')}>
                <RiDropLine className="inline-icon" aria-hidden="true" /> Tap &amp; Pipe Leak Repair
              </button>
            </li>
            <li>
              <button type="button" className="hover:text-white" onClick={() => navigate('/')}>
                <RiDropLine className="inline-icon" aria-hidden="true" /> Water Tank &amp; Motor Pump
              </button>
            </li>
            <li>
              <button type="button" className="hover:text-white" onClick={() => navigate('/')}>
                <RiFlashlightLine className="inline-icon" aria-hidden="true" /> Short Circuit Emergency
              </button>
            </li>
            <li>
              <button type="button" className="hover:text-white" onClick={() => navigate('/')}>
                <RiFlashlightLine className="inline-icon" aria-hidden="true" /> Inverter &amp; Solar Battery
              </button>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-bold text-white">Household Trust</h4>
          <ul className="space-y-2">
            <li><RiShieldCheckLine className="inline-icon" aria-hidden="true" /> 7-Day Re-Service Warranty</li>
            <li><RiUserStarLine className="inline-icon" aria-hidden="true" /> CTEVT Licensed Professionals</li>
            <li><RiCashLine className="inline-icon" aria-hidden="true" /> Cash on Service (NPR)</li>
            <li><RiPhoneLine className="inline-icon" aria-hidden="true" /> Helpline: +977-9800000000</li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-bold text-white">System Portals</h4>
          <ul className="space-y-2">
            {user?.role === 'ADMIN' && (
              <li>
                <button type="button" className="font-bold text-royal-400 hover:underline" onClick={() => navigate('/admin')}>
                  Platform Admin Console <RiShieldKeyholeLine className="inline-icon" aria-hidden="true" />
                </button>
              </li>
            )}
            {user?.role === 'PROVIDER' && (
              <li>
                <button type="button" className="font-bold text-blue-400 hover:underline" onClick={() => navigate('/technician')}>
                  Technician Portal <RiToolsLine className="inline-icon" aria-hidden="true" />
                </button>
              </li>
            )}
            {!user && (
              <li>
                <button type="button" className="font-bold text-blue-400 hover:underline" onClick={() => openAuth('LOGIN')}>
                  Technician &amp; Admin Sign In <RiKeyLine className="inline-icon" aria-hidden="true" />
                </button>
              </li>
            )}
            <li>
              <button type="button" className="hover:text-white" onClick={openHelp}>
                <RiChat3Line className="inline-icon" aria-hidden="true" /> Help &amp; FAQ
              </button>
            </li>
            <li>
              <a href={API_DOCS_URL} target="_blank" rel="noreferrer" className="hover:text-white">
                API Documentation <RiLinksLine className="inline-icon" aria-hidden="true" />
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="container mx-auto mt-8 flex max-w-6xl flex-col items-center justify-between gap-2 border-t border-slate-800 px-4 pt-6 text-xs text-slate-500 sm:flex-row">
        <div>© 2026 Saral Sewa Nepal (सरल सेवा). All Rights Reserved.</div>
        <div>Serving Kathmandu Valley &amp; Pokhara</div>
      </div>
    </footer>
  );
}
