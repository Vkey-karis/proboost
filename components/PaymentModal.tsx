import React, { useState } from 'react';
import { PayPalScriptProvider, PayPalButtons } from '@paypal/react-paypal-js';

interface PaymentModalProps {
    plan: string;
    price: string;
    onClose: () => void;
    onSuccess: (orderId: string) => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({ plan, price, onClose, onSuccess }) => {
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const clientId = import.meta.env.VITE_PAYPAL_CLIENT_ID || '';
    const isConfigured = clientId.trim().length > 0 && clientId !== 'test';
    const numericPrice = Number.parseFloat(price.replace(/[^0-9.]/g, ''));
    const hasValidPrice = Number.isFinite(numericPrice) && numericPrice > 0;

    const handleApprove = (orderId: string) => {
        setSuccess(true);
        setTimeout(() => {
            onSuccess(orderId);
            onClose();
        }, 2000);
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-slate-800 rounded-[2rem] p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-700 relative overflow-hidden">

                <button onClick={onClose} className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white transition-colors rounded-full hover:bg-slate-100 dark:hover:bg-slate-700">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>

                {!success ? (
                    <>
                        <div className="text-center mb-8">
                            <div className="w-16 h-16 bg-primary-50 dark:bg-primary-900/40 rounded-2xl flex items-center justify-center mx-auto mb-4 text-primary-600">
                                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                            </div>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Upgrade to {plan}</h3>
                            <p className="text-slate-500 mt-2 font-medium">Total: <span className="text-slate-900 dark:text-white font-bold">{price}</span></p>
                        </div>

                        <div className="space-y-4">
                            {!isConfigured || !hasValidPrice ? (
                                <div className="p-4 bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 text-xs rounded-xl border border-amber-200 dark:border-amber-800 text-center">
                                    {!isConfigured
                                        ? 'Payments are not configured yet. Please set VITE_PAYPAL_CLIENT_ID to enable checkout.'
                                        : 'Invalid plan price. Please close and select a valid plan.'}
                                </div>
                            ) : (
                                <PayPalScriptProvider options={{ clientId, currency: "USD" }}>
                                    <PayPalButtons
                                        style={{ layout: "vertical", shape: "rect", borderRadius: 12, label: "pay" }}
                                        createOrder={(_data, actions) => {
                                            return actions.order.create({
                                                intent: "CAPTURE",
                                                purchase_units: [
                                                    {
                                                        amount: {
                                                            value: numericPrice.toFixed(2),
                                                            currency_code: "USD"
                                                        },
                                                        description: `${plan} Plan Subscription`
                                                    },
                                                ],
                                            });
                                        }}
                                        onApprove={async (_data, actions) => {
                                            if (!actions.order) {
                                                setError("Unable to finalize payment order. Please try again.");
                                                return;
                                            }
                                            try {
                                                const details = await actions.order.capture();
                                                handleApprove(details.id || 'unknown');
                                            } catch (err) {
                                                console.error("PayPal Capture Error:", err);
                                                setError("Payment capture failed. Please try again.");
                                            }
                                        }}
                                        onError={(err) => {
                                            console.error("PayPal Error:", err);
                                            setError("Payment failed. Please try again.");
                                        }}
                                    />
                                </PayPalScriptProvider>
                            )}

                            {error && <p className="text-center text-red-500 text-xs font-bold mt-2">{error}</p>}
                        </div>

                        <div className="mt-6 text-center">
                            <p className="text-[10px] text-slate-400 font-medium">
                                Secure payment processed by PayPal. <br />
                                Includes Guest Checkout for Card Payments.
                            </p>
                        </div>
                    </>
                ) : (
                    <div className="text-center py-12">
                        <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6 animate-bounce">
                            <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                        </div>
                        <h3 className="text-2xl font-black text-slate-900 dark:text-white uppercase tracking-tight mb-2">Payment Successful!</h3>
                        <p className="text-slate-500">Welcome to ProBoost {plan}.</p>
                    </div>
                )}
            </div>
        </div>
    );
};
