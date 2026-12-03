import React, { useEffect } from 'react';
import { Download, Paintbrush, X } from 'lucide-react';
import type { StockColoringPage } from '../types';
import { getStockPagePreviewUrl } from '../data/stockPages';

interface PagePreviewModalProps {
  page: StockColoringPage | null;
  onClose: () => void;
  onStartColoring: (page: StockColoringPage) => void;
}

export const PagePreviewModal: React.FC<PagePreviewModalProps> = ({
  page,
  onClose,
  onStartColoring,
}) => {
  useEffect(() => {
    if (!page) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [page, onClose]);

  if (!page) return null;

  const previewUrl = getStockPagePreviewUrl(page);

  const handleDownloadPrintable = () => {
    const link = document.createElement('a');
    link.href = previewUrl;
    link.download = `${page.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-coloring-page.${page.imageUrl ? 'jpg' : 'svg'}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${page.title}`}
      className="fixed inset-0 z-50 bg-[#1F1D1B]/65 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-[#FAF9F7] dark:bg-[#1A1917] rounded-3xl border border-[#DFDBD2] dark:border-[#34302C] max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col md:flex-row shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left: Crisp Coloring Page Artwork Preview */}
        <div className="flex-1 bg-[#F2EFE9] dark:bg-[#11100F] p-5 sm:p-8 flex items-center justify-center overflow-auto">
          <div className="bg-white rounded-xl border border-[#DFDBD2] dark:border-white/55 shadow-sm dark:shadow-[0_0_0_1px_rgba(255,255,255,0.45),0_0_24px_rgba(255,255,255,0.2),0_18px_40px_rgba(0,0,0,0.7)] p-2 max-w-[440px] w-full aspect-[3/4] flex items-center justify-center">
            <img
              src={previewUrl}
              alt={page.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain rounded-lg"
            />
          </div>
        </div>

        {/* Right: Clean Metadata & Actions */}
        <div className="w-full md:w-80 lg:w-96 p-6 sm:p-8 flex flex-col justify-between bg-white dark:bg-[#1D1C1A] border-t md:border-t-0 md:border-l border-[#E6E2DA] dark:border-[#2F2C28]">
          <div>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <p className="text-xs font-medium text-[#5C574F] dark:text-[#A39C92] mb-1.5">
                  {page.category}
                  <span aria-hidden="true" className="mx-2 text-[#B8B2A7] dark:text-[#666059]">·</span>
                  {page.lineStyle === 'bold' ? 'Bold & Cozy' : 'Fine Detail'}
                </p>
                <h2 className="font-display text-2xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] leading-snug">
                  {page.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close preview"
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#5C574F] dark:text-[#A8A196] hover:bg-[#F3F0EA] dark:hover:bg-[#2A2825] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[#5C574F] dark:text-[#A8A196] leading-relaxed mb-6">
              {page.lineStyle === 'bold'
                ? 'Smooth, bold outlines crafted for relaxing alcohol marker layering, soft blending, and clean tap-to-fill shading.'
                : 'Intricate fine-line illustration tailored for Apple Pencil precision shading, colored pencils, and detailed watercolor washes.'}
            </p>

            <div className="pt-4 border-t border-[#ECE8E0] dark:border-[#2F2C28] text-xs text-[#6B655D] dark:text-[#A39C92] space-y-2">
              <div className="flex justify-between">
                <span>Canvas Format</span>
                <span className="font-medium text-[#1F1D1B] dark:text-[#F3F0EA] tabular-nums">
                  3:4 Portrait · High DPI
                </span>
              </div>
              <div className="flex justify-between">
                <span>Apple Pencil</span>
                <span className="font-medium text-[#1F1D1B] dark:text-[#F3F0EA]">
                  Pressure &amp; Tilt Ready
                </span>
              </div>
              <div className="flex justify-between">
                <span>Themes</span>
                <span className="font-medium text-[#1F1D1B] dark:text-[#F3F0EA] truncate max-w-[170px]">
                  {page.keywords.slice(0, 3).join(', ')}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => onStartColoring(page)}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#1E4D3B] text-white text-sm font-semibold hover:bg-[#173D2E] dark:hover:bg-[#256049] active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Paintbrush className="w-4 h-4" />
              <span>Color This Page</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPrintable}
              className="w-full min-h-[44px] px-5 py-2.5 rounded-xl border border-[#DFDBD2] dark:border-[#36322E] bg-white dark:bg-[#242220] text-[#1F1D1B] dark:text-[#F3F0EA] text-sm font-medium hover:bg-[#F3F0EA] dark:hover:bg-[#2E2B28] transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download Blank Line Art</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
