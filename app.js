const form = document.querySelector('#schedule-form');
const titleInput = document.querySelector('#schedule-title');
const titleError = document.querySelector('#title-error');
const scheduleList = document.querySelector('#schedule-list');
const emptyMessage = document.querySelector('#empty-message');
const remainingCount = document.querySelector('#remaining-count');
const storageMessage = document.querySelector('#storage-message');
const openSchedule = document.querySelector('#open-schedule');
const scheduleDialog = document.querySelector('#schedule-dialog');
const dialogTitle = document.querySelector('#schedule-dialog-title');
const submitSchedule = document.querySelector('#submit-schedule');
const openCalendar = document.querySelector('#open-calendar');
const calendarDialog = document.querySelector('#calendar-dialog');
const calendarMonth = document.querySelector('#calendar-month');
const calendarDays = document.querySelector('#calendar-days');
const dateFormat = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long' });
let dueDate = null;
let shownMonth = new Date();
let applyEdit = null;
const storageKey = 'study-planner.schedules';
const schedules = loadSchedules();

function loadSchedules() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(saved)) throw new Error('일정 목록 형식 오류');
    return saved.filter((schedule) => typeof schedule?.title === 'string');
  } catch {
    storageMessage.textContent = '저장된 일정을 불러오지 못했어요.';
    storageMessage.hidden = false;
    return [];
  }
}

function saveSchedules() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(schedules));
    storageMessage.hidden = true;
  } catch {
    storageMessage.textContent = '일정을 저장하지 못했어요. 새로고침하면 변경 사항이 사라질 수 있어요.';
    storageMessage.hidden = false;
  }
}

function setDueDate(date) {
  dueDate = date;
  openCalendar.textContent = date ? dateFormat.format(date) : '마감일 선택';
}

function renderCalendar() {
  const year = shownMonth.getFullYear();
  const month = shownMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date().toDateString();

  calendarMonth.textContent = `${year}년 ${month + 1}월`;
  calendarDays.replaceChildren();

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'calendar-day';
    button.textContent = day;
    button.setAttribute('aria-label', dateFormat.format(date));
    button.setAttribute('aria-pressed', String(date.getTime() === dueDate?.getTime()));
    if (date.toDateString() === today) button.setAttribute('aria-current', 'date');

    // 달의 첫날을 해당 요일 칸에서 시작합니다.
    if (day === 1) button.style.gridColumnStart = firstDay + 1;
    button.addEventListener('click', () => {
      setDueDate(date);
      calendarDialog.close();
    });
    calendarDays.append(button);
  }
}

function changeMonth(offset) {
  shownMonth = new Date(shownMonth.getFullYear(), shownMonth.getMonth() + offset, 1);
  renderCalendar();
}

function readDeadline(deadline) {
  const date = new Date(`${deadline}T00:00:00`);
  return deadline && Number.isFinite(date.getTime()) ? date : null;
}

// 같은 입력 창에 수정할 일정이 있으면 기존 값을 채웁니다.
function showScheduleForm(schedule, saveEdit) {
  applyEdit = saveEdit;
  form.reset();
  titleError.hidden = true;
  titleInput.removeAttribute('aria-invalid');
  dialogTitle.textContent = schedule ? '일정 수정' : '일정 추가';
  submitSchedule.textContent = schedule ? '저장' : '추가';
  titleInput.value = schedule?.title ?? '';
  setDueDate(readDeadline(schedule?.deadline));
  scheduleDialog.showModal();
}

openSchedule.addEventListener('click', () => showScheduleForm(null, null));

openCalendar.addEventListener('click', () => {
  shownMonth = dueDate || new Date();
  renderCalendar();
  calendarDialog.showModal();
  calendarDays.querySelector('[aria-pressed="true"], [aria-current="date"]')?.focus();
});

document.querySelector('#previous-month').addEventListener('click', () => changeMonth(-1));
document.querySelector('#next-month').addEventListener('click', () => changeMonth(1));
document.querySelector('#cancel-calendar').addEventListener('click', () => calendarDialog.close());
document.querySelector('#cancel-schedule').addEventListener('click', () => scheduleDialog.close());
document.querySelector('#clear-date').addEventListener('click', () => {
  setDueDate(null);
  calendarDialog.close();
});

function updateSummary() {
  // 체크하지 않은 일정만 남은 개수에 넣습니다.
  const remaining = scheduleList.querySelectorAll('input:not(:checked)').length;
  remainingCount.textContent = `남은 일정 ${remaining}개`;
  emptyMessage.hidden = scheduleList.children.length > 0;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();

  // 빈칸이나 공백만 입력하면 목록에 추가하지 않습니다.
  if (titleInput.value.trim() === '') {
    titleError.hidden = false;
    titleInput.setAttribute('aria-invalid', 'true');
    titleInput.focus();
    return;
  }

  titleError.hidden = true;
  titleInput.removeAttribute('aria-invalid');

  // 마감일은 시간대와 관계없는 연-월-일 문자열로 저장합니다.
  const schedule = {
    title: titleInput.value,
    deadline: dueDate ? [dueDate.getFullYear(), dueDate.getMonth() + 1, dueDate.getDate()]
      .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0')).join('-') : null,
  };
  if (applyEdit) {
    applyEdit(schedule);
  } else {
    schedule.completed = false;
    schedules.push(schedule);
    addScheduleRow(schedule);
  }
  updateSummary();
  saveSchedules();
  scheduleDialog.close();
});

// 새 일정과 저장된 일정 모두 같은 방식으로 목록에 표시합니다.
function addScheduleRow(schedule) {
  const item = document.createElement('li');
  item.className = 'schedule-item';

  const label = document.createElement('label');
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = schedule.completed === true;
  checkbox.addEventListener('change', () => {
    schedule.completed = checkbox.checked;
    updateSummary();
    saveSchedules();
  });

  // 입력한 제목을 일반 텍스트로 표시합니다.
  const title = document.createElement('span');
  title.className = 'schedule-title';
  const details = document.createElement('span');
  details.className = 'schedule-details';
  details.append(title);

  label.append(checkbox, details);

  const deadline = document.createElement('time');
  const editButton = document.createElement('button');
  editButton.type = 'button';
  editButton.className = 'outline-button';
  editButton.textContent = '수정';
  editButton.addEventListener('click', () => {
    showScheduleForm(schedule, (changes) => {
      Object.assign(schedule, changes);
      updateDetails();
    });
  });

  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.className = 'delete-button';
  deleteButton.textContent = '삭제';
  deleteButton.addEventListener('click', () => {
    // 누른 버튼이 속한 일정 한 줄만 지웁니다.
    const nextButton = item.nextElementSibling?.querySelector('.delete-button');
    const previousButton = item.previousElementSibling?.querySelector('.delete-button');
    item.remove();
    schedules.splice(schedules.indexOf(schedule), 1);
    updateSummary();
    saveSchedules();
    (nextButton || previousButton || openSchedule).focus();
  });

  function updateDetails() {
    title.textContent = schedule.title;
    checkbox.setAttribute('aria-label', `${schedule.title} 완료 표시`);
    editButton.setAttribute('aria-label', `${schedule.title} 수정`);
    deleteButton.setAttribute('aria-label', `${schedule.title} 삭제`);
    deadline.remove();
    const date = readDeadline(schedule.deadline);
    if (date) {
      deadline.dateTime = schedule.deadline;
      deadline.textContent = `마감일 ${dateFormat.format(date)}`;
      details.append(deadline);
    }
  }

  updateDetails();
  const actions = document.createElement('div');
  actions.className = 'schedule-actions';
  actions.append(editButton, deleteButton);
  item.append(label, actions);
  scheduleList.append(item);
}

schedules.forEach(addScheduleRow);
updateSummary();
