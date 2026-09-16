import { WHATSAPP_NUMBER } from '../../lib/env.js';

export default function FloatingHelp() {
  return (
    <div className="floating-help">
      <a
        className="help-btn"
        href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Namaste Saral Sewa, I need help with a home service booking.')}`}
        target="_blank"
        rel="noreferrer"
      >
        💬 Need Help?
      </a>
    </div>
  );
}
