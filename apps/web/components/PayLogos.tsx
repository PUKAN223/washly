// Small payment marks drawn in code. Swap for the official brand files before going live.
export function PromptPayLogo() {
  return <span role="img" aria-label="PromptPay" className="grid h-8 w-[4.5rem] shrink-0 place-items-center rounded-md bg-[#113566] text-[10px] font-extrabold text-white">
    <span>Prompt<span className="ml-px rounded-[2px] bg-white px-0.5 text-[#113566]">Pay</span></span></span>;
}

export function CardLogos() {
  return (
    <span className="flex shrink-0 gap-1">
      <span role="img" aria-label="Visa" className="grid h-8 w-12 place-items-center rounded-md border bg-white text-[13px] font-extrabold italic text-[#1a1f71]">VISA</span>
      <span role="img" aria-label="Mastercard" className="grid h-8 w-12 place-items-center rounded-md border bg-white">
        <svg viewBox="0 0 32 20" className="h-5 w-8" aria-hidden><circle cx="12" cy="10" r="8" fill="#eb001b" /><circle cx="20" cy="10" r="8" fill="#f79e1b" fillOpacity=".85" /></svg>
      </span>
    </span>
  );
}
