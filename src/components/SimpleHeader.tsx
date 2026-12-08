// Header for standalone pages (home value, privacy): logo back to the home page and a call button.
export default function SimpleHeader() {
  return (
    <header className="bg-white border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <a href="/" className="flex items-center gap-2.5">
          <span className="font-extrabold text-2xl leading-none text-[#BF5700]" style={{ fontFamily: 'Georgia, serif', letterSpacing: '-0.02em' }}>W</span>
          <div className="leading-tight">
            <div className="text-sm font-extrabold tracking-tight text-navy">WILLIAMSON</div>
            <div className="text-[10px] tracking-widest uppercase text-gray-500">Real Estate</div>
          </div>
        </a>
        <a href="tel:+13868527207" className="btn btn-sm btn-cta">Call (386) 852-7207</a>
      </div>
    </header>
  )
}
