"use client";

import { useRef } from "react";
import { useReactToPrint } from "react-to-print";
import { BookingDetails } from "@/types/booking";
import { Inter, Cormorant_Garamond } from "next/font/google";

// Premium font configuration
const inter = Inter({ 
  subsets: ["latin"],
  display: 'swap',
  variable: '--font-inter',
});

const cormorant = Cormorant_Garamond({ 
  weight: ['300', '400', '500', '600', '700'],
  subsets: ["latin"],
  display: 'swap',
  variable: '--font-cormorant',
});

interface BookingReceiptProps {
  booking: BookingDetails;
  hallName: string;
  hallAddress: string;
  onClose?: () => void;
}

// Professional theme with gold accents
const goldAccent = "text-[#D4AF37]";
const goldBorder = "border-[#D4AF37]";
const goldBg = "bg-[#D4AF37]";
const goldLightBg = "bg-amber-50";

export default function BookingReceipt({ booking, hallName, hallAddress, onClose }: BookingReceiptProps) {
  const receiptRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef: receiptRef,
    documentTitle: `${hallName}_Booking_${booking.id}`,
    pageStyle: `
      @page {
        size: A4;
        margin: 0.5in;
      }
      @media print {
        html, body {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
          background: white;
          margin: 0;
          padding: 0;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }
        .no-print {
          display: none !important;
        }
        .receipt-content {
          box-shadow: none !important;
          background: white !important;
          max-height: 100%;
          overflow: visible;
        }
        .receipt-content {
          page-break-after: avoid;
          page-break-before: avoid;
          page-break-inside: avoid;
        }
        .print\\:text-xs {
          font-size: 0.75rem !important;
        }
        .print\\:p-2 {
          padding: 0.5rem !important;
        }
        .print\\:mb-2 {
          margin-bottom: 0.5rem !important;
        }
        .print\\:gap-2 {
          gap: 0.5rem !important;
        }
        table, tr, td, th {
          page-break-inside: avoid !important;
          page-break-after: auto !important;
        }
        .gold-print {
          color: #D4AF37 !important;
        }
        .line-through {
          text-decoration: line-through;
          text-decoration-color: #ef4444;
          text-decoration-thickness: 1.5px;
        }
      }
    `
  });

  const niceDate = (isoDate: string) => {
    try {
      const d = new Date(isoDate + "T00:00:00");
      return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });
    } catch {
      return isoDate;
    }
  };

  const niceMoney = (amount?: number | null) => {
    if (amount === null || amount === undefined) return "—";
    return `₹${amount.toLocaleString('en-IN')}`;
  };

  const formatDateTime = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  const formatTime = (slotType: string) => {
    switch(slotType) {
      case "AFTERNOON": return "12:00 PM - 5:00 PM";
      case "EVENING": return "6:00 PM - 11:00 PM";
      case "FULL_DAY": return "Full Day (12:00 PM - 11:00 PM)";
      default: return slotType;
    }
  };

  const hasDiscount = booking.discount_amount && booking.discount_amount > 0;
  const originalTotal = hasDiscount ? (booking.total_amount || 0) + (booking.discount_amount || 0) : (booking.total_amount || 0);
  const currentTotal = booking.total_amount || 0;
  const pendingAmount = currentTotal - (booking.amount_paid || 0);
  
  const getPaymentStatus = () => {
    if (!booking.amount_paid) return "PENDING";
    if (booking.amount_paid >= currentTotal) return "PAID";
    return "PARTIAL";
  };

  const paymentStatus = getPaymentStatus();

  const sortedPayments = booking.payments ? [...booking.payments].sort((a, b) => 
    new Date(b.date).getTime() - new Date(a.date).getTime()
  ) : [];

  return (
    <div className={`${inter.variable} ${cormorant.variable}`}>
      {/* Print Button */}
      <div className="sticky top-0 z-10 bg-white border-b border-gray-200 p-4 flex justify-end gap-3 no-print shadow-sm">
        <button
          onClick={handlePrint}
          className="px-6 py-2.5 bg-[#D4AF37] hover:bg-[#B8860B] text-black rounded-lg transition-colors flex items-center gap-2 text-sm font-medium"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
          </svg>
          Download PDF
        </button>
        {onClose && (
          <button
            onClick={onClose}
            className="px-6 py-2.5 border border-gray-200 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2 text-sm font-medium"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            Close
          </button>
        )}
      </div>

      {/* Receipt Content - Optimized for Single Page */}
      <div 
        ref={receiptRef} 
        className="receipt-content bg-white p-8 print:p-6" 
        style={{ 
          maxWidth: '21cm', 
          margin: '0 auto',
          fontSize: '14px',
          lineHeight: '1.4'
        }}
      >
        {/* Header - Compact */}
        <div className="text-center border-b border-gray-300 pb-4 mb-4">
          <h1 className="font-serif text-2xl text-gray-900 mb-1">{hallName}</h1>
          {hallAddress && (
            <p className="text-gray-600 text-xs">{hallAddress}</p>
          )}
          <div className="flex items-center justify-center gap-2 mt-2">
            <div className="w-6 h-px bg-[#D4AF37]"></div>
            <p className="text-[10px] text-[#D4AF37] font-medium tracking-wider">OFFICIAL BOOKING RECEIPT</p>
            <div className="w-6 h-px bg-[#D4AF37]"></div>
          </div>
        </div>

        {/* Booking Reference & Status - Side by Side */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-gray-50 p-2 rounded border-l-2 border-[#D4AF37]">
            <span className="text-[10px] text-gray-500 block">BOOKING REFERENCE</span>
            <span className="font-mono font-medium text-gray-900 text-xs">{booking.id}</span>
          </div>
          <div className="bg-gray-50 p-2 rounded flex justify-between items-center">
            <span className="text-[10px] text-gray-500">STATUS</span>
            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-medium">
              CONFIRMED
            </span>
          </div>
        </div>

        {/* Event Details - Compact Grid */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="border border-gray-200 p-2 rounded">
            <p className="text-[10px] text-gray-500 mb-0.5">Date</p>
            <p className="font-medium text-gray-900 text-sm">{niceDate(booking.date)}</p>
          </div>
          <div className="border border-gray-200 p-2 rounded">
            <p className="text-[10px] text-gray-500 mb-0.5">Time</p>
            <p className="font-medium text-gray-900 text-sm">{booking.slot_type} ({formatTime(booking.slot_type)})</p>
          </div>
        </div>

        {/* Spaces - Compact Table */}
        <div className="mb-4">
          <h2 className="text-xs font-semibold text-gray-700 mb-2 flex items-center gap-1">
            <span className="w-1 h-3 bg-[#D4AF37] rounded-full"></span>
            Spaces
          </h2>
          <div className="border border-gray-200 rounded overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="p-1.5 text-left font-medium text-gray-600">Space</th>
                  <th className="p-1.5 text-left font-medium text-gray-600">Details</th>
                  <th className="p-1.5 text-right font-medium text-gray-600">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {booking.spaces.map((space, idx) => {
                  const isPerPerson = space.pricing_model === "PER_PERSON";
                  return (
                    <tr key={space.id}>
                      <td className="p-1.5">
                        <span className="font-medium text-gray-900">{space.name}</span>
                        {space.capacity && (
                          <span className="text-[10px] text-gray-500 block">Cap: {space.capacity}</span>
                        )}
                      </td>
                      <td className="p-1.5">
                        {isPerPerson && space.guest_count ? (
                          <span className="text-[10px] text-gray-600">
                            {space.guest_count} guests • {space.food_type || '—'}
                          </span>
                        ) : (
                          <span className="text-[10px] text-gray-500">Fixed rate</span>
                        )}
                      </td>
                      <td className="p-1.5 text-right font-medium text-[#D4AF37] text-xs">{niceMoney(space.calculated_price)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Payment Summary - Compact with Discount Display */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="border border-[#D4AF37] rounded p-2">
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs text-gray-700">Total</span>
              {hasDiscount ? (
                <div className="text-right">
                  <span className="text-sm text-gray-400 line-through mr-2">{niceMoney(originalTotal)}</span>
                  <span className="font-bold text-[#D4AF37]">{niceMoney(currentTotal)}</span>
                </div>
              ) : (
                <span className="font-bold text-[#D4AF37]">{niceMoney(currentTotal)}</span>
              )}
            </div>
            {hasDiscount && (
              <div className="flex justify-between text-[10px] mt-1 pt-1 border-t border-dashed border-gray-200">
                <span className="text-gray-500">Discount Applied:</span>
                <span className="text-emerald-600 font-medium">-{niceMoney(booking.discount_amount)}</span>
              </div>
            )}
          </div>
          
          <div className="border border-gray-200 rounded p-2">
            <div className="flex justify-between items-center mb-1">
              <span className="text-xs text-gray-700">Paid</span>
              <span className="font-medium text-emerald-600">{niceMoney(booking.amount_paid)}</span>
            </div>
            <div className="flex justify-between items-center border-t border-gray-100 pt-1 mt-1">
              <span className="text-[10px] text-gray-500">Balance</span>
              <span className={`text-xs font-medium ${pendingAmount > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                {niceMoney(pendingAmount)}
              </span>
            </div>
            <div className="flex justify-end mt-1">
              <span className={`px-1.5 py-0.5 rounded-full text-[8px] font-medium
                ${paymentStatus === 'PAID' ? 'bg-emerald-100 text-emerald-700' : 
                  paymentStatus === 'PARTIAL' ? 'bg-blue-100 text-blue-700' : 
                  'bg-yellow-100 text-yellow-700'}`}
              >
                {paymentStatus}
              </span>
            </div>
          </div>
        </div>

        {/* Discount Summary - Highlight if discount applied */}
        {hasDiscount && (
          <div className="mb-4 p-2 bg-amber-50 rounded border border-amber-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-amber-600">🏷️</span>
                <span className="text-xs font-medium text-amber-800">Discount Applied</span>
              </div>
              <span className="text-xs font-bold text-emerald-600">-{niceMoney(booking.discount_amount)}</span>
            </div>
            <div className="flex justify-between text-[10px] text-gray-600 mt-1">
              <span>Original Amount:</span>
              <span className="line-through text-gray-400">{niceMoney(originalTotal)}</span>
            </div>
            <div className="flex justify-between text-[10px] text-gray-600">
              <span>Final Amount:</span>
              <span className="font-medium text-[#D4AF37]">{niceMoney(currentTotal)}</span>
            </div>
          </div>
        )}

        {/* Payment History - Only if exists, compact */}
        {sortedPayments.length > 0 && (
          <div className="mb-4">
            <h2 className="text-xs font-semibold text-gray-700 mb-2 flex items-center gap-1">
              <span className="w-1 h-3 bg-[#D4AF37] rounded-full"></span>
              Payments
            </h2>
            <div className="border border-gray-200 rounded overflow-hidden">
              <table className="w-full text-[10px]">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="p-1 text-left font-medium text-gray-600">Date</th>
                    <th className="p-1 text-left font-medium text-gray-600">Amount</th>
                    <th className="p-1 text-left font-medium text-gray-600">Method</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {sortedPayments.slice(0, 3).map((payment, idx) => (
                    <tr key={idx}>
                      <td className="p-1 text-gray-600">{formatDateTime(payment.date).split(',')[0]}</td>
                      <td className="p-1 font-medium text-[#D4AF37]">₹{payment.amount.toLocaleString()}</td>
                      <td className="p-1 text-gray-600">{payment.mode}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Customer - Compact */}
        {booking.user && (
          <div className="grid grid-cols-3 gap-2 mb-4">
            {booking.user.name && (
              <div className="border border-gray-200 rounded p-1.5">
                <p className="text-[8px] text-gray-500 mb-0.5">Name</p>
                <p className="text-xs font-medium text-gray-900 truncate">{booking.user.name}</p>
              </div>
            )}
            {booking.user.phone && (
              <div className="border border-gray-200 rounded p-1.5">
                <p className="text-[8px] text-gray-500 mb-0.5">Phone</p>
                <p className="text-xs font-medium text-gray-900">{booking.user.phone}</p>
              </div>
            )}
            {booking.user.email && (
              <div className="border border-gray-200 rounded p-1.5">
                <p className="text-[8px] text-gray-500 mb-0.5">Email</p>
                <p className="text-xs font-medium text-gray-900 truncate">{booking.user.email}</p>
              </div>
            )}
          </div>
        )}

        {/* Footer - Minimal */}
        <div className="text-center pt-3 border-t border-gray-300">
          <p className="text-[8px] text-gray-400">
            Generated by <span className="text-[#D4AF37]">Momentra</span> · {new Date().toLocaleDateString('en-IN')}
          </p>
          {hasDiscount && (
            <p className="text-[8px] text-gray-400 mt-1">
              * Discount of {niceMoney(booking.discount_amount)} has been applied to this booking
            </p>
          )}
        </div>
      </div>
    </div>
  );
}