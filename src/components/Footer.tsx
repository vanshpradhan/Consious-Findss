import React from 'react';

export default function Footer() {
  return (
    <footer className="bg-gray-50 border-t border-gray-100 mt-auto">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <h3 className="text-sm font-semibold text-gray-900 tracking-wider font-sans">
              About CONCIOUS FINDS
            </h3>
            <p className="mt-4 text-sm text-gray-500 font-sans max-w-xs leading-relaxed">
              Curated premium clothes featuring beautiful vintage-inspired and modern blouses, dresses, tops, and rompers. Custom tailored to fit your style.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-900 tracking-wider font-sans">
              Quick Links
            </h3>
            <ul role="list" className="mt-4 space-y-2">
              <li>
                <a href="/collections/all" className="text-sm text-gray-500 hover:text-gray-900 transition-colors font-sans">
                  Shop All
                </a>
              </li>
              <li>
                <a href="/collections/dresses" className="text-sm text-gray-500 hover:text-gray-900 transition-colors font-sans">
                  Dresses
                </a>
              </li>
              <li>
                <a href="/collections/tops" className="text-sm text-gray-500 hover:text-gray-900 transition-colors font-sans">
                  Tops
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-gray-900 tracking-wider font-sans">
              Support
            </h3>
            <ul role="list" className="mt-4 space-y-2">
              <li>
                <span className="text-sm text-gray-500 font-sans">
                  Email: support@conciousfinds.com
                </span>
              </li>
              <li>
                <span className="text-sm text-gray-500 font-sans">
                  Offline Store: Delhi, India
                </span>
              </li>
              <li>
                <a
                  href="https://www.instagram.com/conscious_findss/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-gray-500 hover:text-gray-900 transition-colors font-sans"
                >
                  Instagram
                </a>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-gray-200 pt-8 flex flex-col sm:flex-row justify-between items-center">
          <p className="text-xs text-gray-400 font-sans">
            &copy; {new Date().getFullYear()} CONCIOUS FINDS. All rights reserved.
          </p>
          <div className="mt-4 sm:mt-0 flex space-x-4">
            {/* Payment badge icons or labels */}
            <span className="text-[10px] text-gray-400 border border-gray-200 rounded px-2 py-0.5 font-sans">Cards</span>
            <span className="text-[10px] text-gray-400 border border-gray-200 rounded px-2 py-0.5 font-sans">UPI</span>
            <span className="text-[10px] text-gray-400 border border-gray-200 rounded px-2 py-0.5 font-sans">Net Banking</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
