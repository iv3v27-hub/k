import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'حدث خطأ غير متوقع في النظام.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#EFEBE5] flex items-center justify-center p-6" dir="rtl">
          <div className="max-w-lg w-full bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-6 space-y-4">
            <h1 className="text-xl font-bold text-[#623E2A]">تعذر إتمام العملية</h1>
            <p className="text-sm text-[#4A3528] leading-relaxed">
              حدث خطأ أثناء معالجة البيانات. يمكنك إعادة تحميل الصفحة للمتابعة بأمان.
            </p>
            <div className="bg-white border border-[#D5C9BC] rounded-lg p-3 text-xs font-mono text-[#6E594D] overflow-auto max-h-40" dir="ltr">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 bg-[#623E2A] text-white text-sm font-semibold rounded-lg hover:bg-[#4E3020] transition-colors"
            >
              إعادة تحميل التطبيق
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
