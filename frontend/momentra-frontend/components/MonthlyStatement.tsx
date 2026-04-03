"use client";

import { useRef } from "react";
import { useReactToPrint } from "react-to-print";
import { Inter, Cormorant_Garamond } from "next/font/google";

const inter = Inter({ subsets: ["latin"], variable: '--font-inter' });
const cormorant = Cormorant_Garamond({ 
  weight: ['300', '400', '500', '600', '700'],
  subsets: ["latin"],
  variable: '--font-cormorant',
});

type Payment = {
  date: string;
  amount: number;
  mode: string;
};

type Booking = {
  booking_id: string;
  hall_name: string;
  date: string;
  slot: string;
  total_amount?: number | null;
  discount_amount?: number;
  amount_paid?: number;
  payments?: Payment[];
  booked_by_owner: boolean;
  customer?: {
    name?: string | null;
  } | null;
};

interface MonthlyStatementProps {
  bookings: Booking[];
  summary: {
    month: string;
    year: number;
    total_earnings: number;
    total_collected: number;
    online_bookings: number;
    offline_bookings: number;
    platform_commission: number;
    customer_pending: number;
    bookings_count: number;
    completed_count: number;
    upcoming_count: number;
  };
  venueName: string;
  onClose: () => void;
}

export default function MonthlyStatement({ bookings, summary, venueName, onClose }: MonthlyStatementProps) {
  const statementRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef: statementRef,
    documentTitle: `${venueName}_Statement_${summary.month}_${summary.year}`,
    pageStyle: `
      @page {
        size: A4;
        margin: 1.5cm;
      }
      @media print {
        body {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
          background: white;
        }
        .no-print {
          display: none !important;
        }
        .print-only {
          display: block !important;
        }
        .page-break {
          page-break-before: always;
        }
      }
    `
  });

  const goldText = "text-[#D4AF37]";
  const goldBorder = "border-[#D4AF37]";
  const goldBg = "bg-[#D4AF37]";

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  const niceMoney = (amount?: number | null) => {
    if (amount === null || amount === undefined) return "—";
    return `₹${amount.toLocaleString('en-IN')}`;
  };

  // Separate bookings by type
  const onlineBookings = bookings.filter(b => !b.booked_by_owner);
  const offlineBookings = bookings.filter(b => b.booked_by_owner);

  // Calculate totals
  const onlineTotal = onlineBookings.reduce((sum, b) => {
    const finalAmount = (b.total_amount || 0) - (b.discount_amount || 0);
    return sum + finalAmount;
  }, 0);
  
  const offlineTotal = offlineBookings.reduce((sum, b) => {
    const finalAmount = (b.total_amount || 0) - (b.discount_amount || 0);
    return sum + finalAmount;
  }, 0);

  // Calculate net amount (your earnings)
  const netAmount = summary.total_collected - summary.platform_commission;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-8">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-6xl bg-white rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] overflow-y-auto">
        
        {/* Print Button - Only visible on screen */}
        <div className="sticky top-0 z-10 bg-white border-b border-zinc-200 p-4 flex justify-end gap-3 no-print">
          <button
            onClick={handlePrint}
            className="px-6 py-2.5 bg-[#D4AF37] hover:bg-[#B8860B] text-black rounded-lg transition-colors flex items-center gap-2 text-sm font-medium"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            Download PDF
          </button>
          <button
            onClick={onClose}
            className="px-6 py-2.5 border border-zinc-200 bg-white text-zinc-700 rounded-lg hover:bg-zinc-50 transition-colors flex items-center gap-2 text-sm font-medium"
          >
            ✕ Close
          </button>
        </div>

        {/* Statement Content */}
        <div ref={statementRef} className={`${inter.variable} ${cormorant.variable} font-sans bg-white p-8 print:p-6`}>
          
          {/* Header */}
          <div className="text-center mb-8 border-b-2 border-[#D4AF37] pb-4">
            <h1 className={`${cormorant.className} text-4xl font-bold text-zinc-900 mb-2`}>
              {venueName}
            </h1>
            <p className="text-2xl font-semibold text-zinc-700 mb-2">
              Monthly Statement
            </p>
            <p className="text-lg text-[#D4AF37]">
              {summary.month} {summary.year}
            </p>
            <p className="text-xs text-zinc-400 mt-2">
              Generated on {new Date().toLocaleDateString('en-IN', { 
                day: 'numeric', month: 'long', year: 'numeric',
                hour: '2-digit', minute: '2-digit'
              })}
            </p>
          </div>

          {/* Executive Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <div className="bg-gradient-to-br from-zinc-50 to-white rounded-lg p-4 border border-zinc-200">
              <p className="text-xs text-zinc-500 mb-1">Total Bookings Value</p>
              <p className={`${cormorant.className} text-2xl font-bold text-[#D4AF37]`}>
                {niceMoney(summary.total_earnings)}
              </p>
              <p className="text-xs text-zinc-400 mt-2">{summary.bookings_count} bookings</p>
            </div>
            
            <div className="bg-gradient-to-br from-zinc-50 to-white rounded-lg p-4 border border-zinc-200">
              <p className="text-xs text-zinc-500 mb-1">Amount Collected</p>
              <p className={`${cormorant.className} text-2xl font-bold text-emerald-600`}>
                {niceMoney(summary.total_collected)}
              </p>
              <p className="text-xs text-zinc-400 mt-2">{((summary.total_collected / summary.total_earnings) * 100 || 0).toFixed(1)}% collected</p>
            </div>
            
            <div className="bg-gradient-to-br from-zinc-50 to-white rounded-lg p-4 border border-zinc-200">
              <p className="text-xs text-zinc-500 mb-1">Platform Commission</p>
              <p className={`${cormorant.className} text-2xl font-bold text-amber-600`}>
                {niceMoney(summary.platform_commission)}
              </p>
              <p className="text-xs text-zinc-400 mt-2">₹500 per online booking</p>
            </div>
            
            <div className="bg-gradient-to-br from-zinc-50 to-white rounded-lg p-4 border border-zinc-200">
              <p className="text-xs text-zinc-500 mb-1">Pending Collection</p>
              <p className={`${cormorant.className} text-2xl font-bold text-blue-600`}>
                {niceMoney(summary.customer_pending)}
              </p>
              <p className="text-xs text-zinc-400 mt-2">To be collected</p>
            </div>
          </div>

          {/* Detailed Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            {/* Online Bookings */}
            <div>
              <h3 className={`${cormorant.className} text-xl font-semibold text-zinc-800 mb-4 flex items-center gap-2`}>
                <span className="w-1 h-6 bg-[#D4AF37] rounded-full"></span>
                Online Bookings ({onlineBookings.length})
              </h3>
              
              {onlineBookings.length === 0 ? (
                <p className="text-zinc-400 text-sm italic">No online bookings this month</p>
              ) : (
                <div className="space-y-3">
                  {onlineBookings.map((b) => {
                    const finalAmount = (b.total_amount || 0) - (b.discount_amount || 0);
                    return (
                      <div key={b.booking_id} className="bg-zinc-50 rounded-lg p-3 border border-zinc-200">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium text-zinc-900">{formatDate(b.date)}</p>
                            <p className="text-xs text-zinc-500">{b.customer?.name || 'Anonymous'}</p>
                            {b.discount_amount ? (
                              <p className="text-xs text-emerald-600">Discount: {niceMoney(b.discount_amount)}</p>
                            ) : null}
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-[#D4AF37]">{niceMoney(finalAmount)}</p>
                            <p className="text-xs text-zinc-500">Paid: {niceMoney(b.amount_paid)}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div className="mt-3 pt-3 border-t border-zinc-300">
                    <div className="flex justify-between font-medium">
                      <span>Online Total</span>
                      <span className="text-[#D4AF37]">{niceMoney(onlineTotal)}</span>
                    </div>
                    <div className="flex justify-between text-sm text-zinc-600 mt-1">
                      <span>Commission ({onlineBookings.length} × ₹500)</span>
                      <span className="text-amber-600">{niceMoney(onlineBookings.length * 500)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Offline Bookings */}
            <div>
              <h3 className={`${cormorant.className} text-xl font-semibold text-zinc-800 mb-4 flex items-center gap-2`}>
                <span className="w-1 h-6 bg-zinc-400 rounded-full"></span>
                Offline Bookings ({offlineBookings.length})
              </h3>
              
              {offlineBookings.length === 0 ? (
                <p className="text-zinc-400 text-sm italic">No offline bookings this month</p>
              ) : (
                <div className="space-y-3">
                  {offlineBookings.map((b) => {
                    const finalAmount = (b.total_amount || 0) - (b.discount_amount || 0);
                    return (
                      <div key={b.booking_id} className="bg-zinc-50 rounded-lg p-3 border border-zinc-200">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium text-zinc-900">{formatDate(b.date)}</p>
                            <p className="text-xs text-zinc-500">{b.customer?.name || 'Anonymous'}</p>
                            {b.discount_amount ? (
                              <p className="text-xs text-emerald-600">Discount: {niceMoney(b.discount_amount)}</p>
                            ) : null}
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-zinc-700">{niceMoney(finalAmount)}</p>
                            <p className="text-xs text-zinc-500">Paid: {niceMoney(b.amount_paid)}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div className="mt-3 pt-3 border-t border-zinc-300">
                    <div className="flex justify-between font-medium">
                      <span>Offline Total</span>
                      <span className="text-zinc-700">{niceMoney(offlineTotal)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Monthly Summary Table */}
          <div className="mb-8">
            <h3 className={`${cormorant.className} text-xl font-semibold text-zinc-800 mb-4`}>
              Financial Summary
            </h3>
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-zinc-100">
                  <th className="p-3 text-left text-sm font-semibold text-zinc-700">Metric</th>
                  <th className="p-3 text-right text-sm font-semibold text-zinc-700">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                <tr>
                  <td className="p-3 text-zinc-600">Total Bookings</td>
                  <td className="p-3 text-right font-medium">{summary.bookings_count}</td>
                </tr>
                <tr>
                  <td className="p-3 text-zinc-600">Completed Bookings</td>
                  <td className="p-3 text-right font-medium text-emerald-600">{summary.completed_count}</td>
                </tr>
                <tr>
                  <td className="p-3 text-zinc-600">Upcoming Bookings</td>
                  <td className="p-3 text-right font-medium text-blue-600">{summary.upcoming_count}</td>
                </tr>
                <tr>
                  <td className="p-3 text-zinc-600">Online / Offline</td>
                  <td className="p-3 text-right font-medium">{summary.online_bookings} / {summary.offline_bookings}</td>
                </tr>
                <tr className="border-t-2 border-zinc-300">
                  <td className="p-3 font-semibold text-zinc-800">Total Bookings Value</td>
                  <td className="p-3 text-right font-bold text-[#D4AF37]">{niceMoney(summary.total_earnings)}</td>
                </tr>
                <tr>
                  <td className="p-3 text-zinc-600">Amount Collected</td>
                  <td className="p-3 text-right font-medium text-emerald-600">{niceMoney(summary.total_collected)}</td>
                </tr>
                <tr>
                  <td className="p-3 text-zinc-600">Platform Commission</td>
                  <td className="p-3 text-right font-medium text-amber-600">{niceMoney(summary.platform_commission)}</td>
                </tr>
                <tr className="bg-amber-50">
                  <td className="p-3 font-semibold text-zinc-800">Net Amount (Your Earnings)</td>
                  <td className="p-3 text-right font-bold text-emerald-600">{niceMoney(netAmount)}</td>
                </tr>
                <tr>
                  <td className="p-3 text-zinc-600">Pending Collection</td>
                  <td className="p-3 text-right font-medium text-blue-600">{niceMoney(summary.customer_pending)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="text-center pt-6 border-t border-zinc-300">
            <p className="text-xs text-zinc-500 mb-2">
              This is a computer-generated statement. No signature is required.
            </p>
            <p className="text-xs text-zinc-400">
              Generated by <span className="text-[#D4AF37] font-medium">Momentra</span> · {new Date().toLocaleDateString('en-IN')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}