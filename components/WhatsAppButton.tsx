import WhatsAppIcon from "./WhatsAppIcon";
import { whatsappUrl } from "@/lib/site";

export default function WhatsAppButton({ label, className = "" }: { label: string; className?: string }) {
  return (
    <a className={`btn wa ${className}`} href={whatsappUrl} target="_blank" rel="noopener noreferrer">
      <WhatsAppIcon />
      {label}
    </a>
  );
}
