import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Circle,
  Clock,
  PackageMinus,
  Send,
  Trash2,
} from 'lucide-react';
import { useErp } from '../context/ErpContext';
import type { TaskItem } from '../types/erp';
import { formatNowDateTime } from '../utils/calculations';
import { searchErpAssistant, type AssistantReply } from '../utils/erpAssistant';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text?: string;
  reply?: AssistantReply;
  timeStr: string;
}

const QUICK_SEARCH_PROMPTS = [
  'ديون الزبائن',
  'المنتجات الناقصة',
  'رواتب العمال',
  'دفتر الجملة والخرج',
  'المهام المتأخرة',
];

export function TasksRemindersView() {
  const {
    settings,
    products,
    stockMovements,
    sales,
    customerDebts,
    workers,
    ledgerEntries,
    currencyConversions,
    dailyClosings,
    tasks,
    exportArchives,
    auditLogs,
    toggleTaskStatus,
    deleteTask,
  } = useErp();

  const todayStr = formatNowDateTime().dateStr;
  const [filterTab, setFilterTab] = useState<'all' | 'overdue' | 'pending' | 'completed'>('all');

  const [chatInput, setChatInput] = useState('');
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      timeStr: formatNowDateTime().timeStr,
      reply: {
        summary:
          'أهلاً بك في إسألني! أرسل لي أي موضوع من البرنامج (مثل: ديون الزبائن، المنتجات الناقصة، رواتب العمال، اسم زبون أو صنف) وسأبحث عنه وأرسل لك أدق التفاصيل فوراً.',
        blocks: [],
      },
    },
  ]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages]);

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock <= p.minStock),
    [products]
  );

  const taskCounts = useMemo(() => {
    let completed = 0;
    let overdue = 0;
    let pending = 0;
    for (const t of tasks) {
      if (t.status === 'completed') {
        completed += 1;
      } else if (t.dueDate < todayStr) {
        overdue += 1;
      } else {
        pending += 1;
      }
    }
    return { total: tasks.length, completed, overdue, pending };
  }, [tasks, todayStr]);

  const displayedTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filterTab === 'completed') return t.status === 'completed';
      if (filterTab === 'overdue') return t.status !== 'completed' && t.dueDate < todayStr;
      if (filterTab === 'pending') return t.status !== 'completed' && t.dueDate >= todayStr;
      return true;
    });
  }, [filterTab, tasks, todayStr]);

  const sendAssistantQuery = (rawText: string) => {
    const query = rawText.trim();
    if (!query) return;
    const { timeStr } = formatNowDateTime();
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}_${Math.random()}`,
      sender: 'user',
      text: query,
      timeStr,
    };
    const reply = searchErpAssistant(query, {
      settings,
      products,
      stockMovements,
      sales,
      customerDebts,
      workers,
      ledgerEntries,
      currencyConversions,
      dailyClosings,
      tasks,
      exportArchives,
      auditLogs,
    });
    const botMsg: ChatMessage = {
      id: `a_${Date.now()}_${Math.random()}`,
      sender: 'assistant',
      reply,
      timeStr,
    };
    setMessages((prev) => [...prev, userMsg, botMsg]);
    setChatInput('');
  };

  const getTaskBadge = (t: TaskItem) => {
    if (t.status === 'completed') {
      return { label: 'منجزة', cls: 'text-emerald-700' };
    }
    if (t.dueDate < todayStr) {
      return { label: 'متأخرة', cls: 'text-red-700' };
    }
    return { label: 'قيد التنفيذ', cls: 'text-[#623E2A]' };
  };

  return (
    <div className="space-y-4">
      {/* Split Screen 50/50: Right = Tracking & Missing Stock, Left = Interactive Search Chat (إسألني) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        {/* النصف الأيمن: متابعة المهام والمنتجات الناقصة */}
        <div className="space-y-4">
          {/* متابعة المهام المنجزة والمتأخرة */}
          <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D5C9BC] pb-2.5">
              <h2 className="font-bold text-base text-[#623E2A]">متابعة المهام والتذكيرات</h2>
              <div className="text-[11px] font-semibold text-[#6E594D] tabular-nums">
                منجزة: {taskCounts.completed} · متأخرة: {taskCounts.overdue} · نشطة:{' '}
                {taskCounts.pending}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-xs">
              {(
                [
                  { id: 'all', label: `الكل (${taskCounts.total})` },
                  { id: 'overdue', label: `متأخرة (${taskCounts.overdue})` },
                  { id: 'pending', label: `قيد التنفيذ (${taskCounts.pending})` },
                  { id: 'completed', label: `منجزة (${taskCounts.completed})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`py-1.5 px-2 rounded-lg font-semibold border cursor-pointer ${
                    filterTab === tab.id
                      ? 'bg-[#623E2A] text-white border-[#623E2A]'
                      : 'bg-white text-[#623E2A] border-[#D5C9BC]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {displayedTasks.length === 0 ? (
              <p className="text-xs text-[#6E594D] py-6 text-center bg-white border border-[#D5C9BC] rounded-xl">
                لا توجد مهام ضمن هذا التصنيف.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {displayedTasks.map((t) => {
                  const statusInfo = getTaskBadge(t);
                  const isOverdue = t.status !== 'completed' && t.dueDate < todayStr;
                  return (
                    <div
                      key={t.id}
                      className={`rounded-xl p-3 border text-xs space-y-1.5 ${
                        isOverdue ? 'bg-red-50 border-red-400' : 'bg-white border-[#D5C9BC]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => void toggleTaskStatus(t)}
                          className="flex items-start gap-2 text-right cursor-pointer min-w-0 flex-1"
                        >
                          {t.status === 'completed' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-[#623E2A] shrink-0 mt-0.5" />
                          )}
                          <span
                            className={`font-bold text-sm ${
                              t.status === 'completed'
                                ? 'line-through text-[#6E594D]'
                                : 'text-[#623E2A]'
                            }`}
                          >
                            {t.title}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void deleteTask(t)}
                          aria-label={`حذف ${t.title}`}
                          className="text-red-700 hover:text-red-900 p-1 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-[#4A3528] tabular-nums pr-6">
                        <span>
                          المسؤول: <strong>{t.assignee}</strong> · الموعد: {t.dueDate}
                          {t.dueTime ? ` (${t.dueTime})` : ''}
                        </span>
                        <span className={`font-bold ${statusInfo.cls}`}>
                          {isOverdue && <Clock className="w-3 h-3 inline ml-1" />}
                          {statusInfo.label}
                        </span>
                      </div>
                      {t.notes && <p className="text-[#6E594D] pr-6">{t.notes}</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* المنتجات الناقصة من المخزون ويجب توفيرها */}
          <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-2.5">
              <h3 className="font-bold text-base text-[#623E2A] flex items-center gap-2">
                <PackageMinus className="w-5 h-5 text-red-700" />
                المنتجات الناقصة من المخزون ويجب توفيرها
              </h3>
              <span className="text-xs font-bold text-red-700 tabular-nums">
                {lowStockProducts.length} صنف
              </span>
            </div>

            {lowStockProducts.length === 0 ? (
              <p className="text-xs text-emerald-700 font-semibold py-4 text-center bg-white border border-[#D5C9BC] rounded-xl">
                جميع الأصناف متوفرة بكميات كافية فوق الحد الأدنى.
              </p>
            ) : (
              <div className="space-y-2">
                {lowStockProducts.map((p) => (
                  <div
                    key={p.id}
                    className={`rounded-xl p-3 border flex flex-wrap items-center justify-between gap-2 text-xs ${
                      p.stock <= 0 ? 'bg-red-50 border-red-500' : 'bg-white border-amber-300'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <p className="font-bold text-sm text-[#623E2A] flex items-center gap-1.5">
                        <AlertTriangle
                          className={`w-4 h-4 ${p.stock <= 0 ? 'text-red-700' : 'text-amber-600'}`}
                        />
                        {p.name}
                      </p>
                      <p className="text-[#4A3528] tabular-nums">
                        المتوفر حالياً: <strong>{p.stock}</strong> · الحد الأدنى:{' '}
                        <strong>{p.minStock}</strong>
                      </p>
                    </div>
                    <span
                      className={`font-bold ${
                        p.stock <= 0 ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {p.stock <= 0 ? 'نافد — يجب التوفير فوراً' : 'منخفض — يحتاج توفير'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* النصف الأيسر: شات إسألني للبحث في البرنامج */}
        <section className="bg-[#FAF7F2] border border-[#D5C9BC] rounded-xl p-4 sm:p-5 flex flex-col gap-3 h-[680px]">
          <div className="flex items-center justify-between border-b border-[#D5C9BC] pb-3 shrink-0">
            <h2 className="text-lg font-bold text-[#623E2A] flex items-center gap-2">
              <Bot className="w-5 h-5" />
              إسألني — البحث الذكي في البرنامج
            </h2>
            <span className="text-[11px] text-[#6E594D]">يبحث في أدق تفاصيل القاعدة</span>
          </div>

          {/* أزرار بحث سريعة */}
          <div className="flex flex-wrap gap-1.5 shrink-0">
            {QUICK_SEARCH_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendAssistantQuery(prompt)}
                className="px-2.5 py-1 bg-[#EFEBE5] hover:bg-[#E4DCD1] border border-[#D5C9BC] text-[#623E2A] text-xs font-semibold rounded-lg cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* سجل الرسائل */}
          <div
            ref={chatScrollRef}
            data-testid="erp-chat-messages"
            className="flex-1 overflow-y-auto space-y-3 bg-white border border-[#D5C9BC] rounded-xl p-3.5"
          >
            {messages.map((msg) =>
              msg.sender === 'user' ? (
                <div key={msg.id} className="flex justify-start">
                  <div className="bg-[#623E2A] text-white rounded-xl px-3.5 py-2.5 max-w-[85%] text-sm space-y-1">
                    <p>{msg.text}</p>
                    <p className="text-[10px] text-white/75 tabular-nums">{msg.timeStr}</p>
                  </div>
                </div>
              ) : (
                <div key={msg.id} className="flex justify-end">
                  <div className="bg-[#FAF7F2] border border-[#D5C9BC] text-[#2C1C14] rounded-xl p-3.5 max-w-[95%] w-full text-xs space-y-2.5">
                    <p className="font-bold text-sm text-[#623E2A]">{msg.reply?.summary}</p>
                    {msg.reply?.blocks.map((block, bIdx) => (
                      <div key={bIdx} className="space-y-1.5 border-t border-[#EAE2D8] pt-2">
                        <p className="font-bold text-[#623E2A]">{block.heading}</p>
                        <ul className="space-y-1.5 list-disc pr-4 text-[#4A3528] leading-relaxed tabular-nums">
                          {block.items.map((line, lIdx) => (
                            <li key={lIdx}>{line}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                    <p className="text-[10px] text-[#6E594D] tabular-nums text-left">
                      {msg.timeStr}
                    </p>
                  </div>
                </div>
              )
            )}
          </div>

          {/* مربع إرسال رسالة البحث */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendAssistantQuery(chatInput);
            }}
            className="flex gap-2 shrink-0"
          >
            <input
              type="text"
              aria-label="أرسل بحثك لشات إسألني"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="اكتب مثلاً: ديون الزبائن أو المنتجات الناقصة..."
              className="flex-1 min-w-0 px-3 py-2.5 rounded-xl text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#623E2A] text-white text-sm font-bold rounded-xl hover:bg-[#4E3020] cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
              إرسال
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
