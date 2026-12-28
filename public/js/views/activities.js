// @ts-check

import { getAll } from '../db.js';
import { createRunCard } from '../components/runCard.js';
import { openRunDetail } from './runDetail.js';
import { compareStart } from '../utils/startTime.js';

const panel = /** @type {HTMLElement} */ (document.getElementById('tab-activities'));

export async function renderActivities() {
  const exercises = await getAll('exercises');

  exercises.sort(compareStart);

  panel.innerHTML = '';

  if (exercises.length === 0) {
    panel.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🏃</div>
        <h3>Nog geen activiteiten</h3>
        <p>Druk op de sync knop om je hardloopdata uit Stronger op te halen.</p>
      </div>
    `;
    return;
  }

  const header = document.createElement('div');
  header.className = 'section-header';
  header.innerHTML = `
    <h2>Activities</h2>
    <span class="count">${exercises.length} runs</span>
  `;
  panel.appendChild(header);

  const list = document.createElement('div');
  list.className = 'card-list';

  for (const exercise of exercises) {
    list.appendChild(createRunCard(exercise, {
      onClick: (ex) => openRunDetail(ex.id),
    }));
  }

  panel.appendChild(list);
}
