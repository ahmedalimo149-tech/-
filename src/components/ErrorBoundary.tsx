import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'حدث خطأ غير متوقع في الاتصال بالنظام.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && parsed.error) {
        if (String(parsed.error).toLowerCase().includes('permission')) {
          readable = 'ليس لديك صلاحية تنفيذ هذه العملية أو انتهت الجلسة. يرجى إعادة التحقق من صلاحيتك في الشركة.';
        } else {
          readable = String(parsed.error);
        }
      }
    } catch {
      // plain error string
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f4f6f5] flex items-center justify-center p-6" dir="rtl">
          <div className="max-w-md w-full bg-white border border-neutral-200 rounded-xl p-6 text-right">
            <div className="flex items-center gap-3 text-red-700 mb-3">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-bold">تعذر إتمام العملية</h2>
            </div>
            <p className="text-sm text-neutral-600 leading-relaxed mb-5">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#0f5132] text-white text-sm font-semibold rounded-lg hover:bg-[#0c4228] transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              إعادة تحميل النظام
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
