const form = document.querySelector('#schedule-form');
const titleInput = document.querySelector('#schedule-title');
const scheduleList = document.querySelector('#schedule-list');
const emptyMessage = document.querySelector('#empty-message');
const remainingCount = document.querySelector('#remaining-count');

function updateSummary() {
  // 체크하지 않은 일정만 남은 개수에 넣습니다.
  const remaining = scheduleList.querySelectorAll('input:not(:checked)').length;
  remainingCount.textContent = `남은 일정 ${remaining}개`;
  emptyMessage.hidden = scheduleList.children.length > 0;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();

  const item = document.createElement('li');
  item.className = 'schedule-item';

  const label = document.createElement('label');
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.setAttribute('aria-label', `${titleInput.value} 완료 표시`);
  checkbox.addEventListener('change', updateSummary);

  // 입력한 제목을 일반 텍스트로 표시합니다.
  const title = document.createElement('span');
  title.className = 'schedule-title';
  title.textContent = titleInput.value;
  label.append(checkbox, title);

  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.className = 'delete-button';
  deleteButton.textContent = '삭제';
  deleteButton.setAttribute('aria-label', `${titleInput.value} 삭제`);
  deleteButton.addEventListener('click', () => {
    // 누른 버튼이 속한 일정 한 줄만 지웁니다.
    const nextButton = item.nextElementSibling?.querySelector('button');
    const previousButton = item.previousElementSibling?.querySelector('button');
    item.remove();
    updateSummary();
    (nextButton || previousButton || titleInput).focus();
  });

  item.append(label, deleteButton);
  scheduleList.append(item);
  updateSummary();
  form.reset();
  titleInput.focus();
});
