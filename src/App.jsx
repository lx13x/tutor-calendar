import { useState, useEffect, useMemo } from 'react';
import { Calendar, momentLocalizer } from 'react-big-calendar';
import moment from 'moment';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { supabase } from './supabaseClient';
import './index.css';

const localizer = momentLocalizer(moment);

function App() {
  const [lessons, setLessons] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingLesson, setEditingLesson] = useState(null);
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [moveTargetDate, setMoveTargetDate] = useState(null);
  const [showCalculator, setShowCalculator] = useState(false);
  const [calcPeriod, setCalcPeriod] = useState({ start: '', end: '' });
  const [calcResult, setCalcResult] = useState(null);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [currentView, setCurrentView] = useState('month');

  const [formData, setFormData] = useState({
    student_name: '',
    start_time: '18:00',
    note: '',
    platform_link: '',
    board_link: '',
    price: 0,
    is_paid: false,
  });

  useEffect(() => {
    loadLessons();
  }, []);

  async function loadLessons() {
    const { data, error } = await supabase
      .from('lessons')
      .select('*')
      .eq('status', 'scheduled')
      .order('lesson_date', { ascending: true });

    if (error) {
      console.error('Ошибка загрузки:', error);
      return;
    }

    const events = data.map((l) => ({
      id: l.id,
      title: `${l.start_time.slice(0, 5)} — ${l.student_name}`,
      start: new Date(`${l.lesson_date}T${l.start_time}`),
      end: new Date(`${l.lesson_date}T${l.start_time}`),
      ...l,
    }));
    setLessons(events);
  }

  function handleSelectSlot({ start }) {
    setSelectedDate(start);
    setEditingLesson(null);
    setShowForm(false);
  }

  function handleSelectEvent(event) {
    setEditingLesson(event);
    setFormData({
      student_name: event.student_name,
      start_time: event.start_time,
      note: event.note || '',
      platform_link: event.platform_link || '',
      board_link: event.board_link || '',
      price: event.price,
      is_paid: event.is_paid,
    });
    setShowForm(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (editingLesson) {
      const { error } = await supabase
        .from('lessons')
        .update({
          student_name: formData.student_name,
          start_time: formData.start_time,
          note: formData.note,
          platform_link: formData.platform_link,
          board_link: formData.board_link,
          price: formData.price,
          is_paid: formData.is_paid,
        })
        .eq('id', editingLesson.id);

      if (error) {
        alert('Ошибка обновления: ' + error.message);
        return;
      }
    } else {
      const lessonDate = moment(selectedDate).format('YYYY-MM-DD');
      const { error } = await supabase.from('lessons').insert([
        { ...formData, lesson_date: lessonDate },
      ]);

      if (error) {
        alert('Ошибка: ' + error.message);
        return;
      }
    }

    setShowForm(false);
    setEditingLesson(null);
    setFormData({
      student_name: '', start_time: '18:00', note: '',
      platform_link: '', board_link: '', price: 0, is_paid: false,
    });
    loadLessons();
  }

  async function handleDelete() {
    if (!editingLesson) return;
    if (!confirm('Удалить занятие? Это действие нельзя отменить.')) return;

    const { error } = await supabase
      .from('lessons')
      .delete()
      .eq('id', editingLesson.id);

    if (error) {
      alert('Ошибка удаления: ' + error.message);
      return;
    }

    setShowForm(false);
    setEditingLesson(null);
    loadLessons();
  }

  function handleMove() {
    if (!editingLesson || !moveTargetDate) {
      alert('Выберите новую дату');
      return;
    }

    const newLesson = {
      student_name: editingLesson.student_name,
      lesson_date: moment(moveTargetDate).format('YYYY-MM-DD'),
      start_time: editingLesson.start_time,
      note: editingLesson.note,
      platform_link: editingLesson.platform_link,
      board_link: editingLesson.board_link,
      price: editingLesson.price,
      is_paid: editingLesson.is_paid,
      status: 'scheduled',
    };

    supabase.from('lessons').insert([newLesson]).then(({ error }) => {
      if (error) {
        alert('Ошибка переноса: ' + error.message);
        return;
      }

      supabase
        .from('lessons')
        .update({ status: 'moved' })
        .eq('id', editingLesson.id)
        .then(() => {
          setShowMoveModal(false);
          setShowForm(false);
          setEditingLesson(null);
          setMoveTargetDate(null);
          loadLessons();
        });
    });
  }

  function handleCalculate() {
    if (!calcPeriod.start || !calcPeriod.end) {
      alert('Выберите период');
      return;
    }

    const start = moment(calcPeriod.start).startOf('day');
    const end = moment(calcPeriod.end).endOf('day');

    const paidLessons = lessons.filter((l) => {
      const lessonDate = moment(l.lesson_date);
      return l.is_paid && lessonDate.isBetween(start, end, null, '[]');
    });

    const total = paidLessons.reduce((sum, l) => sum + Number(l.price), 0);
    setCalcResult({ count: paidLessons.length, total });
  }

  const eventStyleGetter = (event) => ({
    style: {
      backgroundColor: event.is_paid ? '#10b981' : '#6366f1',
      borderRadius: '8px',
      color: 'white',
      fontSize: '12px',
      padding: '2px 8px',
      fontWeight: 500,
      boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
    },
  });

  const dayEvents = useMemo(() => {
    if (!selectedDate) return [];
    return lessons
      .filter(
        (l) => moment(l.start).format('YYYY-MM-DD') === moment(selectedDate).format('YYYY-MM-DD')
      )
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
  }, [selectedDate, lessons]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50 p-4 md:p-6">
      <div className="max-w-6xl mx-auto">
        {/* Шапка */}
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-800 flex items-center gap-2">
              <span className="text-3xl"></span>
              Календарь
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              {lessons.length} {lessons.length === 1 ? 'занятие' : 'занятий'} запланировано
            </p>
          </div>
          <button
            onClick={() => setShowCalculator(true)}
            className="bg-emerald-600 text-white px-5 py-2.5 rounded-lg hover:bg-emerald-700 transition-colors shadow-sm flex items-center gap-2 font-medium"
          >
            <span></span>Калькулятор оплат
          </button>
        </header>

        {/* Календарь */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 md:p-6 mb-6">
          <Calendar
            localizer={localizer}
            events={lessons}
            startAccessor="start"
            endAccessor="end"
            style={{ height: 500 }}
            onSelectSlot={handleSelectSlot}
            onSelectEvent={handleSelectEvent}
            selectable
            eventPropGetter={eventStyleGetter}
            views={['month', 'week', 'day']}
            view={currentView}
            date={currentDate}
            onView={(view) => setCurrentView(view)}
            onNavigate={(date) => setCurrentDate(date)}
            toolbar={true}
            messages={{
              next: '→',
              previous: '←',
              today: 'Сегодня',
              month: 'Месяц',
              week: 'Неделя',
              day: 'День',
            }}
          />
        </div>

        {/* Панель выбранного дня */}
        {selectedDate && (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 md:p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg md:text-xl font-semibold text-slate-800">
                {moment(selectedDate).format('D MMMM YYYY, dddd')}
              </h2>
              <span className="text-sm text-slate-500">
                {dayEvents.length} {dayEvents.length === 1 ? 'занятие' : 'занятий'}
              </span>
            </div>

            {dayEvents.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <div className="text-4xl mb-2">🌿</div>
                <p>В этот день занятий нет</p>
              </div>
            ) : (
              <ul className="space-y-2 mb-4">
                {dayEvents.map((e) => (
                  <li
                    key={e.id}
                    onClick={() => handleSelectEvent(e)}
                    className="p-3 bg-gradient-to-r from-indigo-50 to-white border border-indigo-100 rounded-xl cursor-pointer hover:shadow-md transition-all flex justify-between items-center group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="bg-indigo-600 text-white px-3 py-1 rounded-lg font-mono text-sm font-semibold">
                        {e.start_time.slice(0, 5)}
                      </div>
                      <div>
                        <div className="font-medium text-slate-800">{e.student_name}</div>
                        {e.note && (
                          <div className="text-xs text-slate-500 mt-0.5 truncate max-w-[200px]">
                            {e.note}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {e.is_paid && (
                        <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded-md font-medium">
                          ✓ оплачено
                        </span>
                      )}
                      <span className="text-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity text-sm">
                        Изменить →
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <button
              onClick={() => { setEditingLesson(null); setShowForm(true); }}
              className="w-full sm:w-auto bg-indigo-600 text-white px-5 py-2.5 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm font-medium"
            >
              + Добавить занятие
            </button>
          </div>
        )}

        {/* Форма добавления/редактирования */}
        {showForm && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-2xl p-6 w-full max-w-md space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
            >
              <div className="flex justify-between items-center">
                <h3 className="text-xl font-semibold text-slate-800">
                  {editingLesson ? 'Редактировать занятие' : 'Новое занятие'}
                </h3>
                <button
                  type="button"
                  onClick={() => { setShowForm(false); setEditingLesson(null); }}
                  className="text-slate-400 hover:text-slate-600 text-2xl leading-none"
                >
                  ×
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Имя ученика</label>
                  <input
                    required
                    placeholder="Например, Маша"
                    value={formData.student_name}
                    onChange={(e) => setFormData({ ...formData, student_name: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Время начала</label>
                  <input
                    type="time"
                    value={formData.start_time}
                    onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Заметка</label>
                  <textarea
                    placeholder="Тема урока, домашнее задание..."
                    value={formData.note}
                    onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none"
                    rows={2}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Ссылка на платформу</label>
                  <input
                    type="url"
                    placeholder="https://zoom.us/..."
                    value={formData.platform_link}
                    onChange={(e) => setFormData({ ...formData, platform_link: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Ссылка на доску</label>
                  <input
                    type="url"
                    placeholder="https://miro.com/..."
                    value={formData.board_link}
                    onChange={(e) => setFormData({ ...formData, board_link: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Стоимость занятия (₽)</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="1500"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: Number(e.target.value) })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  />
                </div>

                <label className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg cursor-pointer hover:bg-slate-100 transition-colors">
                  <input
                    type="checkbox"
                    checked={formData.is_paid}
                    onChange={(e) => setFormData({ ...formData, is_paid: e.target.checked })}
                    className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500"
                  />
                  <span className="font-medium text-slate-700">Занятие оплачено</span>
                </label>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 min-w-[120px] bg-indigo-600 text-white py-2.5 rounded-lg hover:bg-indigo-700 transition-colors font-medium shadow-sm"
                >
                  {editingLesson ? 'Сохранить' : 'Создать'}
                </button>
                {editingLesson && (
                  <button
                    type="button"
                    onClick={() => setShowMoveModal(true)}
                    className="flex-1 min-w-[120px] bg-amber-500 text-white py-2.5 rounded-lg hover:bg-amber-600 transition-colors font-medium shadow-sm"
                  >
                    Перенести
                  </button>
                )}
                {editingLesson && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="flex-1 min-w-[120px] bg-red-500 text-white py-2.5 rounded-lg hover:bg-red-600 transition-colors font-medium shadow-sm"
                  >
                    Удалить
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { setShowForm(false); setEditingLesson(null); }}
                  className="flex-1 min-w-[120px] bg-slate-200 text-slate-700 py-2.5 rounded-lg hover:bg-slate-300 transition-colors font-medium"
                >
                  Отмена
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Модалка переноса */}
        {showMoveModal && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-semibold text-slate-800">Перенести занятие</h3>
                <button
                  onClick={() => { setShowMoveModal(false); setMoveTargetDate(null); }}
                  className="text-slate-400 hover:text-slate-600 text-2xl leading-none"
                >
                  ×
                </button>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4 text-sm text-amber-800">
                <strong>{editingLesson?.student_name}</strong> в {editingLesson?.start_time?.slice(0, 5)}
                <br />
                будет перенесён на новую дату
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-slate-700 mb-1">Новая дата</label>
                <input
                  type="date"
                  value={moveTargetDate ? moment(moveTargetDate).format('YYYY-MM-DD') : ''}
                  onChange={(e) => setMoveTargetDate(new Date(e.target.value))}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-amber-500 focus:border-transparent outline-none"
                />
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleMove}
                  className="flex-1 bg-amber-500 text-white py-2.5 rounded-lg hover:bg-amber-600 transition-colors font-medium shadow-sm"
                >
                  Перенести
                </button>
                <button
                  onClick={() => { setShowMoveModal(false); setMoveTargetDate(null); }}
                  className="flex-1 bg-slate-200 text-slate-700 py-2.5 rounded-lg hover:bg-slate-300 transition-colors font-medium"
                >
                  Отмена
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Калькулятор */}
        {showCalculator && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-semibold text-slate-800 flex items-center gap-2">
                  <span></span> Калькулятор оплат
                </h3>
                <button
                  onClick={() => { setShowCalculator(false); setCalcResult(null); }}
                  className="text-slate-400 hover:text-slate-600 text-2xl leading-none"
                >
                  ×
                </button>
              </div>

              <div className="space-y-3 mb-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">С даты</label>
                  <input
                    type="date"
                    value={calcPeriod.start}
                    onChange={(e) => setCalcPeriod({ ...calcPeriod, start: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">По дату</label>
                  <input
                    type="date"
                    value={calcPeriod.end}
                    onChange={(e) => setCalcPeriod({ ...calcPeriod, end: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none"
                  />
                </div>
              </div>

              <button
                onClick={handleCalculate}
                className="w-full bg-emerald-600 text-white py-2.5 rounded-lg hover:bg-emerald-700 transition-colors font-medium shadow-sm mb-4"
              >
                Посчитать
              </button>

              {calcResult && (
                <div className="bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-200 p-4 rounded-xl">
                  <p className="text-slate-600 mb-1">
                    Оплаченных занятий: <strong className="text-slate-800">{calcResult.count}</strong>
                  </p>
                  <p className="text-3xl font-bold text-emerald-600">
                    {calcResult.total.toLocaleString('ru-RU')} ₽
                  </p>
                </div>
              )}

              <button
                onClick={() => { setShowCalculator(false); setCalcResult(null); }}
                className="w-full bg-slate-200 text-slate-700 py-2.5 rounded-lg hover:bg-slate-300 transition-colors font-medium mt-4"
              >
                Закрыть
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;