const form = document.querySelector('#schedule-form');
const titleInput = document.querySelector('#schedule-title');
const tagInputs = Array.from(form.querySelectorAll('input[name="tag"]'));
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
const deadlineMonth = document.querySelector('#deadline-month');
const deadlineDays = document.querySelector('#deadline-days');
const deadlineDate = document.querySelector('#deadline-date');
const deadlineEmpty = document.querySelector('#deadline-empty');
const deadlineList = document.querySelector('#deadline-list');
const dateFormat = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'long' });
let dueDate = null;
let shownMonth = new Date();
let applyEdit = null;
const storageKey = 'study-planner.schedules';
const schedules = loadSchedules();
const scheduleRows = new Map();
const filterButtons = document.querySelectorAll('[data-deadline-filter]');
const todayDueCount = document.querySelector('#today-due-count');
const weekDueCount = document.querySelector('#week-due-count');
const filterBar = document.querySelector('#deadline-filter-bar');
const filterLabel = document.querySelector('#deadline-filter-label');
const scheduleSearch = document.querySelector('#schedule-search');
const scheduleStatus = document.querySelector('#schedule-status');
const scheduleProgress = document.querySelector('#schedule-progress');
const progressPercent = document.querySelector('#progress-percent');
const progressCaption = document.querySelector('#progress-caption');
let activeDeadlineFilter = null;
let selectedDeadlineDate = new Date();

function dateKey(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0')).join('-');
}

function updateDeadlineSummary() {
  const today = new Date();
  const todayKey = dateKey(today);
  // 이번 주는 월요일부터 일요일까지로 계산합니다.
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (today.getDay() + 6) % 7);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  const weekStart = dateKey(monday);
  const weekEnd = dateKey(sunday);
  let todayCount = 0;
  let weekCount = 0;
  let visibleCount = 0;
  const search = scheduleSearch.value.trim().toLocaleLowerCase('ko');
  const status = scheduleStatus.value;

  for (const [schedule, row] of scheduleRows) {
    const isToday = schedule.deadline === todayKey;
    const isThisWeek = schedule.deadline >= weekStart && schedule.deadline <= weekEnd;
    if (isToday) todayCount += 1;
    if (isThisWeek) weekCount += 1;
    // 검색어, 완료 상태, 마감일 조건을 모두 만족하는 일정만 표시합니다.
    row.hidden = (activeDeadlineFilter === 'today' && !isToday) ||
      (activeDeadlineFilter === 'week' && !isThisWeek) ||
      (status === 'done' && !schedule.completed) || (status === 'pending' && schedule.completed) ||
      !schedule.title.toLocaleLowerCase('ko').includes(search);
    if (!row.hidden) visibleCount += 1;
  }

  todayDueCount.textContent = `${todayCount}건`;
  weekDueCount.textContent = `${weekCount}건`;
  emptyMessage.hidden = visibleCount > 0;
  const isFiltered = Boolean(activeDeadlineFilter || search || status !== 'all');
  emptyMessage.textContent = isFiltered ? '조건에 맞는 일정이 없어요.' : '아직 추가한 일정이 없어요.';
  filterBar.hidden = !isFiltered;
  const filterName = { today: '오늘 마감', week: '이번 주 마감' }[activeDeadlineFilter] ?? '검색 및 상태 필터';
  filterLabel.textContent = `${filterName} · ${visibleCount}개`;
  for (const button of filterButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.deadlineFilter === activeDeadlineFilter));
  }
}

scheduleSearch.addEventListener('input', updateDeadlineSummary);
scheduleStatus.addEventListener('change', updateDeadlineSummary);

for (const button of filterButtons) {
  button.addEventListener('click', () => {
    activeDeadlineFilter = button.dataset.deadlineFilter;
    updateDeadlineSummary();
  });
}

document.querySelector('#clear-deadline-filter').addEventListener('click', () => {
  const activeButton = Array.from(filterButtons).find((button) => button.dataset.deadlineFilter === activeDeadlineFilter);
  activeDeadlineFilter = null;
  scheduleSearch.value = '';
  scheduleStatus.value = 'all';
  updateDeadlineSummary();
  (activeButton ?? scheduleSearch).focus();
});

function renderDeadlineCalendar() {
  const year = selectedDeadlineDate.getFullYear();
  const month = selectedDeadlineDate.getMonth();
  const selectedKey = dateKey(selectedDeadlineDate);
  const todayKey = dateKey(new Date());
  const firstWeekday = new Date(year, month, 1).getDay();
  const lastDay = new Date(year, month + 1, 0).getDate();
  const byDeadline = new Map();

  // 마감일이 같은 일정들을 모아 날짜별 개수를 표시합니다.
  for (const schedule of schedules) {
    if (!schedule.deadline) continue;
    if (!byDeadline.has(schedule.deadline)) byDeadline.set(schedule.deadline, []);
    byDeadline.get(schedule.deadline).push(schedule);
  }

  deadlineMonth.textContent = `${year}년 ${month + 1}월`;
  deadlineDays.replaceChildren();
  for (let day = 1; day <= lastDay; day += 1) {
    const date = new Date(year, month, day);
    const key = dateKey(date);
    const count = byDeadline.get(key)?.length ?? 0;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = count ? 'calendar-day has-deadline' : 'calendar-day';
    button.setAttribute('aria-label', `${dateFormat.format(date)}, 마감 일정 ${count}개`);
    button.setAttribute('aria-pressed', String(key === selectedKey));
    if (key === todayKey) button.setAttribute('aria-current', 'date');
    if (day === 1) button.style.gridColumnStart = firstWeekday + 1;
    const number = document.createElement('span');
    number.textContent = day;
    const marker = document.createElement('span');
    marker.className = 'deadline-day-count';
    marker.textContent = count ? `${count}건` : '';
    button.append(number, marker);
    button.addEventListener('click', () => {
      selectedDeadlineDate = date;
      renderDeadlineCalendar();
      deadlineDays.querySelector('[aria-pressed="true"]')?.focus();
    });
    deadlineDays.append(button);
  }

  const dueSchedules = byDeadline.get(selectedKey) ?? [];
  deadlineDate.textContent = `${dateFormat.format(selectedDeadlineDate)} 마감`;
  deadlineEmpty.hidden = dueSchedules.length > 0;
  deadlineList.replaceChildren();
  for (const schedule of dueSchedules) {
    const entry = document.createElement('li');
    entry.className = 'deadline-entry';
    const title = document.createElement('span');
    title.textContent = schedule.title;
    const status = document.createElement('span');
    status.className = 'deadline-status';
    if (schedule.completed) {
      status.textContent = '완료';
    } else if (selectedKey <= todayKey) {
      status.textContent = selectedKey === todayKey ? '오늘 마감' : '기한 지남';
      status.className += ' is-urgent';
    } else {
      status.textContent = '미완료';
    }
    entry.append(title, status);
    deadlineList.append(entry);
  }
}

function moveDeadlineMonth(offset) {
  selectedDeadlineDate = new Date(selectedDeadlineDate.getFullYear(), selectedDeadlineDate.getMonth() + offset, 1);
  renderDeadlineCalendar();
}

document.querySelector('#deadline-previous').addEventListener('click', () => moveDeadlineMonth(-1));
document.querySelector('#deadline-next').addEventListener('click', () => moveDeadlineMonth(1));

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
  for (const input of tagInputs) {
    input.checked = Array.isArray(schedule?.tags) && schedule.tags.includes(input.value);
  }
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
  const completed = schedules.length - remaining;
  const percent = schedules.length ? Math.round(completed / schedules.length * 100) : 0;
  scheduleProgress.value = percent;
  progressPercent.textContent = `${percent}%`;
  progressCaption.textContent = `${schedules.length}개 중 ${completed}개 완료`;
  remainingCount.textContent = `남은 일정 ${remaining}개`;
  updateDeadlineSummary();
  renderDeadlineCalendar();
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
    deadline: dueDate ? dateKey(dueDate) : null,
    tags: tagInputs.filter((input) => input.checked).map((input) => input.value),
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
  const tagList = document.createElement('span');
  tagList.className = 'schedule-tags';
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
    const visibleRows = Array.from(scheduleList.children).filter((row) => !row.hidden);
    const index = visibleRows.indexOf(item);
    const nextButton = visibleRows[index + 1]?.querySelector('.delete-button');
    const previousButton = visibleRows[index - 1]?.querySelector('.delete-button');
    item.remove();
    scheduleRows.delete(schedule);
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
    tagList.remove();
    const date = readDeadline(schedule.deadline);
    if (date) {
      deadline.dateTime = schedule.deadline;
      deadline.textContent = `마감일 ${dateFormat.format(date)}`;
      details.append(deadline);
    }

    // 저장된 태그가 없는 예전 일정도 그대로 표시합니다.
    tagList.replaceChildren();
    for (const input of tagInputs) {
      if (!Array.isArray(schedule.tags) || !schedule.tags.includes(input.value)) continue;
      const tag = document.createElement('span');
      tag.className = 'schedule-tag';
      tag.textContent = `#${input.value}`;
      tagList.append(tag);
    }
    if (tagList.children.length > 0) details.append(tagList);
  }

  updateDetails();
  const actions = document.createElement('div');
  actions.className = 'schedule-actions';
  actions.append(editButton, deleteButton);
  item.append(label, actions);
  scheduleList.append(item);
  scheduleRows.set(schedule, item);
}

schedules.forEach(addScheduleRow);
updateSummary();
