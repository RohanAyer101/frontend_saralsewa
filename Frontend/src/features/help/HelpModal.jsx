import Modal from '../../components/ui/Modal.jsx';
import { useModal } from '../../context/ModalContext.jsx';
import { RiChat3Line, RiPhoneLine, RiWhatsappLine } from 'react-icons/ri';

const faqs = [
  {
    q: 'How do I book a technician?',
    a: 'Browse the service catalog or verified technicians, choose a service, pick a date and time, enter your address, and confirm. You will receive a booking code to track progress.'
  },
  {
    q: 'How are technicians verified?',
    a: 'Providers submit their CTEVT license and citizenship documents through the technician portal. An administrator reviews each document before the provider is approved and before a CTEVT Verified badge is shown.'
  },
  {
    q: 'How do I pay?',
    a: 'Saral Sewa currently supports cash payment on service. The price breakdown shown before booking (base price, visit fee, and optional emergency fee) is calculated by the server and fixed on your booking.'
  },
  {
    q: 'Can I cancel a booking?',
    a: 'Yes. A customer can cancel their own booking while it is still Confirmed and before the technician is on the way. The reserved time slot is released automatically.'
  },
  {
    q: 'How do I track my booking?',
    a: 'Enter your booking code on the home page to see a safe live status view. Only limited details are shown publicly — never your address, phone number or private notes.'
  },
  {
    q: 'I did not receive my OTP. What should I do?',
    a: 'Wait for the resend cooldown and request a new code. In local development, OTPs are printed in the API server console and saved to storage/dev-mail.log (run npm run otp:last in the server folder).'
  }
];

export default function HelpModal() {
  const { helpOpen, closeHelp } = useModal();

  return (
    <Modal
      open={helpOpen}
      onClose={closeHelp}
      title={
        <span className="inline-flex items-center gap-2">
          <RiChat3Line className="h-5 w-5 text-royal-900 dark:text-blue-400" aria-hidden="true" />
          24/7 Helpline &amp; FAQ
        </span>
      }
      subtitle="We are here to help across Nepal"
      maxWidth="max-w-2xl"
    >
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <a href="tel:+9779800000000" className="block rounded-2xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-royal-950/60">
          <div className="flex items-center gap-1.5 text-xs font-bold text-royal-900 dark:text-blue-300">
            <RiPhoneLine className="inline-icon" aria-hidden="true" /> Emergency Dispatch Helpline
          </div>
          <div className="mt-1 font-heading text-lg font-black text-royal-900 dark:text-blue-200">+977-9800000000</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">7:00 AM – 9:00 PM, every day</div>
        </a>
        <a
          href="https://wa.me/9779800000000"
          target="_blank"
          rel="noreferrer"
          className="block rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/40"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
            <RiWhatsappLine className="inline-icon" aria-hidden="true" /> WhatsApp Support
          </div>
          <div className="mt-1 font-heading text-lg font-black text-emerald-800 dark:text-emerald-200">Chat with us</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Share your booking code for faster help</div>
        </a>
      </div>
      <div className="space-y-3">
        {faqs.map((item) => (
          <details key={item.q} className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800/60">
            <summary className="cursor-pointer text-sm font-bold text-slate-800 dark:text-slate-100">{item.q}</summary>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{item.a}</p>
          </details>
        ))}
      </div>
    </Modal>
  );
}
