const themeToggle = document.getElementById('pageThemeToggle');
const toast = document.getElementById('toast');
const AUTH_TOKEN_KEY = 'interntrack_token';
const REPORT_STORAGE_KEY = 'interntrack_report';
const NOTES_STORAGE_KEY = 'interntrack_notes';
const DOCS_STORAGE_KEY = 'interntrack_documents';
const FEATURES_STORAGE_KEY = 'interntrack_features';
const ROLE_STORAGE_KEY = 'interntrack_role';
let currentStep = 1;
const maxStep = 4;

function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => toast.classList.remove('show'), 3200);
}

function loadTheme() {
  const stored = window.localStorage.getItem('interntrack-theme');
  const dark = stored === 'dark';
  document.body.classList.toggle('dark', dark);
  if (themeToggle) themeToggle.textContent = dark ? '☀️' : '🌙';
}

function toggleTheme() {
  const isDark = !document.body.classList.contains('dark');
  document.body.classList.toggle('dark', isDark);
  window.localStorage.setItem('interntrack-theme', isDark ? 'dark' : 'light');
  if (themeToggle) themeToggle.textContent = isDark ? '☀️' : '🌙';
}

function getAuthToken() {
  const token = window.localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) return token;
  const cookieString = document.cookie || '';
  return cookieString.split(';').map((item) => item.trim()).find((item) => item.startsWith('interntrack_token='))?.split('=')[1] || '';
}

function isAuthenticated() {
  return Boolean(getAuthToken());
}

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('interntrack-user') || '{}');
  } catch (error) {
    return {};
  }
}

function setUserContext() {
  const user = getStoredUser();
  const name = user.fullName || user.email || 'Intern';
  const heroUserName = document.getElementById('heroUserName');
  const heroProgress = document.getElementById('heroProgress');
  const internRole = document.getElementById('internRole');
  const companyName = document.getElementById('companyName');
  const internDuration = document.getElementById('internDuration');
  if (heroUserName) heroUserName.textContent = name.split(' ')[0];
  if (heroProgress) heroProgress.textContent = user.progress || '72';
  if (internRole) internRole.textContent = user.role || 'Product Intern';
  if (companyName) companyName.textContent = user.company || 'FinTech Co.';
  if (internDuration) internDuration.textContent = user.duration || '12 weeks';
}

function initPageInteractions() {
  if (themeToggle) themeToggle.addEventListener('click', toggleTheme);
  if (document.body.classList.contains('dashboard-page')) initDashboardPage();
  if (document.body.classList.contains('features-page')) initFeaturesPage();
  if (document.body.classList.contains('about-page')) initAboutPage();
  if (document.body.classList.contains('contact-page')) initContactPage();
  if (document.body.classList.contains('auth-page')) initAuthPage();
}

function initDashboardPage() {
  setUserContext();
  animateProgressRing();
  renderWeeklyChart();
  renderReportTable();
  renderDeadlineList();
  loadNotes();
  loadDocuments();
  setupDashboardActions();
  setupReportSearch();
  startTimers();
}

function animateProgressRing() {
  const circle = document.querySelector('.progress-circle');
  if (!circle) return;
  const progress = Number(circle.dataset.progress || 60);
  const angle = (progress / 100) * 360;
  circle.style.background = `conic-gradient(var(--accent) 0deg, var(--accent) ${angle}deg, rgba(255,255,255,0.78) ${angle}deg 360deg)`;
}

function renderWeeklyChart() {
  const chart = document.getElementById('weeklyChart');
  if (!chart) return;
  const points = [50, 62, 75, 68, 82, 90, 72];
  chart.innerHTML = points
    .map((value, index) => `<span><span style="height:${value}%"></span><small>W${index + 1}</small></span>`)
    .join('');
}

function getDefaultReportRows() {
  return [
    { id: 'row-1', week: '1', date: '2026-05-03', task: 'Onboard project', description: 'Set up environment and meet mentor', status: 'Completed', progress: 100, skills: 'Git, Planning', feedback: 'Strong start' },
    { id: 'row-2', week: '2', date: '2026-05-10', task: 'Draft requirements', description: 'Document features and UX flows', status: 'Completed', progress: 100, skills: 'Docs, Research', feedback: 'Very thorough' },
    { id: 'row-3', week: '3', date: '2026-05-17', task: 'Prototype UI', description: 'Build dashboard wireframes', status: 'In Progress', progress: 72, skills: 'Figma, Design', feedback: 'Good pacing' },
    { id: 'row-4', week: '4', date: '2026-05-24', task: 'Integrate API', description: 'Connect frontend to task endpoints', status: 'Pending', progress: 40, skills: 'JavaScript, REST', feedback: 'Focus on validation' },
  ];
}

function getReportData() {
  const stored = localStorage.getItem(REPORT_STORAGE_KEY);
  try {
    const rows = stored ? JSON.parse(stored) : getDefaultReportRows();
    let updated = false;
    rows.forEach((row) => {
      if (!row.id) {
        row.id = `row-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        updated = true;
      }
    });
    if (updated) saveReportData(rows);
    return rows;
  } catch (error) {
    return getDefaultReportRows();
  }
}

function saveReportData(rows) {
  localStorage.setItem(REPORT_STORAGE_KEY, JSON.stringify(rows));
}

function renderReportTable() {
  const body = document.getElementById('reportTableBody');
  if (!body) return;
  const rows = getReportData();
  body.innerHTML = rows
    .map((row) => `
      <tr>
        <td>${row.week}</td>
        <td>${row.date}</td>
        <td>${row.task}</td>
        <td>${row.description}</td>
        <td>${row.status}</td>
        <td>${row.progress}%</td>
        <td>${row.skills}</td>
        <td>${row.feedback}</td>
        <td class="button-inline">
          <button class="action-pill" type="button" data-action="edit" data-id="${row.id}">Edit</button>
          <button class="action-pill" type="button" data-action="delete" data-id="${row.id}">Delete</button>
        </td>
      </tr>
    `)
    .join('');
  body.querySelectorAll('button[data-action]').forEach((button) => {
    button.addEventListener('click', handleReportAction);
  });
}

function handleReportAction(event) {
  const button = event.currentTarget;
  const action = button.dataset.action;
  const rowId = button.dataset.id;
  const rows = getReportData();
  const index = rows.findIndex((item) => item.id === rowId);
  if (index === -1) return;

  if (action === 'delete') {
    const removed = rows.splice(index, 1)[0];
    saveReportData(rows);
    renderReportTable();
    showToast(`${removed.task} removed`);
    return;
  }

  if (action === 'edit') {
    const row = rows[index];
    const updatedStatus = prompt('Update status', row.status) || row.status;
    const updatedProgress = prompt('Update progress %', row.progress) || row.progress;
    const updatedFeedback = prompt('Update mentor feedback', row.feedback) || row.feedback;
    row.status = updatedStatus;
    row.progress = Number(updatedProgress);
    row.feedback = updatedFeedback;
    saveReportData(rows);
    renderReportTable();
    showToast('Report entry saved');
  }
}

function setupReportSearch() {
  const search = document.getElementById('dashboardSearch');
  if (!search) return;
  search.addEventListener('input', () => {
    const query = search.value.toLowerCase();
    const rows = getReportData().filter((item) =>
      Object.values(item).some((value) => String(value).toLowerCase().includes(query))
    );
    const body = document.getElementById('reportTableBody');
    if (body) {
      body.innerHTML = rows
        .map((row) => `
          <tr>
            <td>${row.week}</td>
            <td>${row.date}</td>
            <td>${row.task}</td>
            <td>${row.description}</td>
            <td>${row.status}</td>
            <td>${row.progress}%</td>
            <td>${row.skills}</td>
            <td>${row.feedback}</td>
            <td class="button-inline">
              <button class="action-pill" type="button" data-action="edit" data-id="${row.id}">Edit</button>
              <button class="action-pill" type="button" data-action="delete" data-id="${row.id}">Delete</button>
            </td>
          </tr>
        `)
        .join('');
      body.querySelectorAll('button[data-action]').forEach((button) => {
        button.addEventListener('click', handleReportAction);
      });
    }
  });
}

function renderDeadlineList() {
  const deadlines = [
    { title: 'Project submission', due: '2026-06-03T17:00:00', badge: 'Urgent' },
    { title: 'Mentor meeting', due: '2026-05-29T14:30:00', badge: 'Today' },
    { title: 'Weekly report', due: '2026-05-31T21:00:00', badge: 'Pending' },
  ];
  const list = document.getElementById('deadlineList');
  if (!list) return;
  list.innerHTML = deadlines
    .map((item, index) => `
      <li data-deadline="${item.due}">
        <strong>${item.title}</strong>
        <span>${item.badge}</span>
        <div class="deadline-countdown" id="deadline-${index}">Loading...</div>
      </li>
    `)
    .join('');
}

function updateDeadlines() {
  document.querySelectorAll('[data-deadline]').forEach((item) => {
    const target = new Date(item.dataset.deadline);
    const diff = target - new Date();
    const countdown = item.querySelector('.deadline-countdown');
    if (!countdown) return;
    if (diff <= 0) {
      countdown.textContent = 'Due now';
      return;
    }
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    const mins = Math.floor((diff % 3600000) / 60000);
    countdown.textContent = `${days}d ${hours}h ${mins}m left`;
  });
}

function startTimers() {
  updateDeadlines();
  setInterval(updateDeadlines, 60000);
}

function saveNotes(value) {
  localStorage.setItem(NOTES_STORAGE_KEY, value);
}

function loadNotes() {
  const notes = document.getElementById('quickNotes');
  if (!notes) return;
  notes.value = localStorage.getItem(NOTES_STORAGE_KEY) || '';
  notes.addEventListener('input', () => saveNotes(notes.value));
}

function saveDocuments(files) {
  localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(files));
}

function loadDocuments() {
  const list = document.getElementById('documentList');
  if (!list) return;
  const docs = JSON.parse(localStorage.getItem(DOCS_STORAGE_KEY) || '[]');
  if (!docs.length) {
    list.innerHTML = '<li>No documents uploaded yet.</li>';
    return;
  }
  list.innerHTML = docs.map((doc) => `<li>${doc}</li>`).join('');
}

function setupDashboardActions() {
  document.getElementById('actionAddTask')?.addEventListener('click', () => {
    const rows = getReportData();
    rows.push({ id: `row-${Date.now()}`, week: '5', date: '2026-05-31', task: 'New task', description: 'Create a new deliverable', status: 'Pending', progress: 0, skills: 'Planning', feedback: 'Awaiting review' });
    saveReportData(rows);
    renderReportTable();
    showToast('Quick task added');
  });

  document.getElementById('actionUpdateProgress')?.addEventListener('click', () => {
    const updated = getReportData().map((row) => ({ ...row, progress: Math.min(100, row.progress + 5) }));
    saveReportData(updated);
    renderReportTable();
    showToast('Progress updated');
  });

  document.getElementById('actionUploadReport')?.addEventListener('click', () => {
    const docs = JSON.parse(localStorage.getItem(DOCS_STORAGE_KEY) || '[]');
    docs.push(`Report-${new Date().toLocaleDateString()}.pdf`);
    saveDocuments(docs);
    loadDocuments();
    showToast('Report uploaded');
  });

  document.getElementById('actionWeeklyLog')?.addEventListener('click', () => {
    showToast('Weekly log opened');
  });

  document.getElementById('loadReportData')?.addEventListener('click', () => {
    renderReportTable();
    showToast('Report data refreshed');
  });

  document.getElementById('uploadDocumentBtn')?.addEventListener('click', () => {
    const docs = JSON.parse(localStorage.getItem(DOCS_STORAGE_KEY) || '[]');
    docs.push(`Report-${docs.length + 1}.pdf`);
    saveDocuments(docs);
    loadDocuments();
    showToast('Document uploaded');
  });

  document.getElementById('uploadCertificateBtn')?.addEventListener('click', () => {
    const docs = JSON.parse(localStorage.getItem(DOCS_STORAGE_KEY) || '[]');
    docs.push(`Certificate-${docs.length + 1}.pdf`);
    saveDocuments(docs);
    loadDocuments();
    showToast('Certificate uploaded');
  });
}

function initFeaturesPage() {
  renderFeatureModules();
  populateSuggestionList();
  setupFeatureForm();
  setupFeatureControls();
}

function getStoredRole() {
  return localStorage.getItem(ROLE_STORAGE_KEY) || 'intern';
}

function setStoredRole(role) {
  localStorage.setItem(ROLE_STORAGE_KEY, role);
}

function getDefaultFeatures() {
  return [
    { id: 'task-management', title: 'Task Management', description: 'Create, assign and track internship tasks.', category: 'Productivity', role: 'all', enabled: true },
    { id: 'weekly-reports', title: 'Weekly Reports', description: 'Compile and share weekly internship updates.', category: 'Reporting', role: 'all', enabled: true },
    { id: 'kpi-tracking', title: 'KPI Tracking', description: 'Monitor intern performance with metrics.', category: 'Analytics', role: 'all', enabled: true },
    { id: 'mentor-feedback', title: 'Mentor Feedback', description: 'Capture mentor reviews and action items.', category: 'Collaboration', role: 'all', enabled: true },
    { id: 'attendance', title: 'Attendance Tracking', description: 'Record work logs, hours and presence.', category: 'Operations', role: 'all', enabled: true },
    { id: 'documents', title: 'Documents Upload', description: 'Manage reports, certificates and resumes.', category: 'Resources', role: 'all', enabled: true },
  ];
}

function getFeatureModules() {
  const raw = localStorage.getItem(FEATURES_STORAGE_KEY);
  try {
    return raw ? JSON.parse(raw) : getDefaultFeatures();
  } catch (error) {
    return getDefaultFeatures();
  }
}

function saveFeatureModules(modules) {
  localStorage.setItem(FEATURES_STORAGE_KEY, JSON.stringify(modules));
}

function renderFeatureModules() {
  const modules = getFeatureModules();
  const role = getStoredRole();
  const search = document.getElementById('featureSearch')?.value.toLowerCase() || '';
  const grid = document.getElementById('moduleGrid');
  if (!grid) return;
  grid.innerHTML = modules
    .filter((module) =>
      (module.role === 'all' || module.role === role) &&
      (!search || [module.title, module.description, module.category].some((value) => value.toLowerCase().includes(search)))
    )
    .map((module) => `
      <div class="module-card" draggable="true" data-id="${module.id}">
        <div class="module-head">
          <strong>${module.title}</strong>
          <span class="module-tag">${module.category}</span>
        </div>
        <p>${module.description}</p>
        <div class="module-meta">
          <span>${module.enabled ? 'Enabled' : 'Disabled'}</span>
          <span>${module.role}</span>
        </div>
        <div class="module-actions">
          <button class="btn btn--ghost" type="button" data-action="toggle" data-id="${module.id}">${module.enabled ? 'Disable' : 'Enable'}</button>
          <button class="btn btn--ghost" type="button" data-action="edit" data-id="${module.id}">Edit</button>
          <button class="btn btn--ghost" type="button" data-action="delete" data-id="${module.id}">Delete</button>
        </div>
      </div>
    `)
    .join('');
  grid.querySelectorAll('.module-card').forEach(setupDragHandlers);
  grid.querySelectorAll('button[data-action]').forEach((button) => {
    button.addEventListener('click', handleModuleAction);
  });
}

function setupDragHandlers(card) {
  card.addEventListener('dragstart', (event) => {
    event.dataTransfer.setData('text/plain', card.dataset.id);
    card.classList.add('dragging');
  });
  card.addEventListener('dragend', () => card.classList.remove('dragging'));
  card.addEventListener('dragover', (event) => {
    event.preventDefault();
    const grid = card.parentElement;
    const dragging = grid.querySelector('.dragging');
    if (!dragging || dragging === card) return;
    const rect = card.getBoundingClientRect();
    const next = event.clientY > rect.top + rect.height / 2;
    grid.insertBefore(dragging, next ? card.nextSibling : card);
  });
  card.addEventListener('drop', (event) => {
    event.preventDefault();
    const draggedId = event.dataTransfer.getData('text/plain');
    const modules = getFeatureModules();
    const draggedIndex = modules.findIndex((module) => module.id === draggedId);
    const targetId = card.dataset.id;
    const targetIndex = modules.findIndex((module) => module.id === targetId);
    if (draggedIndex >= 0 && targetIndex >= 0 && draggedIndex !== targetIndex) {
      const [moved] = modules.splice(draggedIndex, 1);
      modules.splice(targetIndex, 0, moved);
      saveFeatureModules(modules);
      renderFeatureModules();
      showToast('Module order updated');
    }
  });
}

function handleModuleAction(event) {
  const action = event.currentTarget.dataset.action;
  const id = event.currentTarget.dataset.id;
  const modules = getFeatureModules();
  const index = modules.findIndex((module) => module.id === id);
  if (index === -1) return;

  if (action === 'toggle') {
    modules[index].enabled = !modules[index].enabled;
    saveFeatureModules(modules);
    renderFeatureModules();
    showToast(`${modules[index].enabled ? 'Enabled' : 'Disabled'} ${modules[index].title}`);
  }

  if (action === 'delete') {
    const removedTitle = modules[index]?.title || 'Module';
    modules.splice(index, 1);
    saveFeatureModules(modules);
    renderFeatureModules();
    addActivityLog(`${removedTitle} removed`);
  }

  if (action === 'edit') {
    const module = modules[index];
    document.getElementById('moduleTitle').value = module.title;
    document.getElementById('moduleDescription').value = module.description;
    document.getElementById('moduleCategory').value = module.category;
    document.getElementById('moduleAccess').value = module.role;
    document.getElementById('featureForm').dataset.editing = module.id;
  }
}

function setupFeatureForm() {
  document.getElementById('newModuleBtn')?.addEventListener('click', () => {
    document.getElementById('moduleTitle').focus();
  });
  document.getElementById('resetFeatureForm')?.addEventListener('click', () => {
    document.getElementById('featureForm').reset();
    delete document.getElementById('featureForm').dataset.editing;
  });
  document.getElementById('featureForm')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const title = document.getElementById('moduleTitle').value.trim();
    const description = document.getElementById('moduleDescription').value.trim();
    const category = document.getElementById('moduleCategory').value.trim() || 'General';
    const role = document.getElementById('moduleAccess').value;
    if (!title || !description) {
      showToast('Please enter module title and description.');
      return;
    }
    const modules = getFeatureModules();
    const editingId = document.getElementById('featureForm').dataset.editing;
    if (editingId) {
      const module = modules.find((item) => item.id === editingId);
      if (module) {
        module.title = title;
        module.description = description;
        module.category = category;
        module.role = role;
        showToast('Module updated');
      }
      delete document.getElementById('featureForm').dataset.editing;
    } else {
      modules.push({ id: `module-${Date.now()}`, title, description, category, role, enabled: true });
      showToast('Module added');
    }
    saveFeatureModules(modules);
    renderFeatureModules();
    document.getElementById('featureForm').reset();
    addActivityLog(`${title} module saved`);
  });
}

function addActivityLog(message) {
  const log = document.getElementById('activityLog');
  if (!log) return;
  const item = document.createElement('li');
  item.className = 'log-item';
  item.innerHTML = `<strong>${message}</strong><span>${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>`;
  log.prepend(item);
  const items = log.querySelectorAll('li');
  if (items.length > 6) items[items.length - 1].remove();
}

function populateSuggestionList() {
  const suggestions = [
    'Add a new KPI dashboard module',
    'Create a mentor feedback workflow',
    'Enable attendance tracking for all interns',
    'Add a documents upload card for certificates',
    'Suggest a learning path for data analysis',
  ];
  const list = document.getElementById('suggestionList');
  if (!list) return;
  list.innerHTML = suggestions
    .map((suggestion) => `<div class="suggestion-card"><strong>AI Suggestion</strong><p>${suggestion}</p></div>`)
    .join('');
}

function setupFeatureControls() {
  const rolePicker = document.getElementById('rolePicker');
  const search = document.getElementById('featureSearch');
  const restore = document.getElementById('restoreDefaults');
  rolePicker.value = getStoredRole();
  rolePicker?.addEventListener('change', () => {
    setStoredRole(rolePicker.value);
    renderFeatureModules();
  });
  search?.addEventListener('input', renderFeatureModules);
  restore?.addEventListener('click', () => {
    localStorage.removeItem(FEATURES_STORAGE_KEY);
    renderFeatureModules();
    showToast('Default modules restored');
  });
}

function initAboutPage() {
  document.querySelectorAll('.faq-item').forEach((item) => {
    item.addEventListener('click', () => {
      item.classList.toggle('active');
    });
  });
  animateCounters();
}

function animateCounters() {
  const counters = [
    { selector: '.stat-card strong', target: 3200, duration: 1600 },
    { selector: '.stat-card:nth-child(2) strong', target: 12800, duration: 1600 },
    { selector: '.stat-card:nth-child(3) strong', target: 24000, duration: 1600 },
    { selector: '.stat-card:nth-child(4) strong', target: 98, duration: 1600 },
  ];
  counters.forEach((counter) => {
    const element = document.querySelector(counter.selector);
    if (!element) return;
    const start = 0;
    const increment = Math.ceil(counter.target / (counter.duration / 50));
    let current = start;
    const interval = setInterval(() => {
      current += increment;
      element.textContent = current >= counter.target ? counter.target : current;
      if (current >= counter.target) clearInterval(interval);
    }, 50);
  });
}

function initContactPage() {
  document.getElementById('contactSupportForm')?.addEventListener('submit', handleContactSubmit);
  document.getElementById('openChat')?.addEventListener('click', () => showToast('Chat launched — support is ready!'));
  document.querySelectorAll('.faq-item').forEach((item) => {
    item.addEventListener('click', () => item.classList.toggle('active'));
  });
}

function handleContactSubmit(event) {
  event.preventDefault();
  const name = document.getElementById('contactName');
  const email = document.getElementById('contactEmail');
  const subject = document.getElementById('contactSubject');
  const message = document.getElementById('contactMessage');
  if (!name.value.trim() || !email.value.trim() || !subject.value.trim() || !message.value.trim()) {
    showToast('Please complete all required fields.');
    return;
  }
  if (!validateEmail(email.value)) {
    showToast('Please enter a valid email address.');
    return;
  }
  event.target.reset();
  showToast('Your request has been submitted successfully!');
}

function initAuthPage() {
  attachPasswordToggles();
  initLoginPage();
  initSignupFlow();
}

function attachPasswordToggles() {
  document.querySelectorAll('.toggle-password').forEach((button) => {
    button.addEventListener('click', () => {
      const target = document.getElementById(button.dataset.target);
      if (!target) return;
      target.type = target.type === 'password' ? 'text' : 'password';
      button.textContent = target.type === 'password' ? 'Show' : 'Hide';
    });
  });
}

function initLoginPage() {
  const loginForm = document.getElementById('loginForm');
  if (!loginForm) return;
  loginForm.addEventListener('submit', handleLoginSubmit);
  handleSocialButtons();
}

function handleSocialButtons() {
  document.querySelectorAll('.btn--social').forEach((button) => {
    button.addEventListener('click', () => showToast('Social login coming soon.'));
  });
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  const email = document.getElementById('loginEmail');
  const password = document.getElementById('loginPassword');
  if (!email.value || !validateEmail(email.value) || password.value.length < 8) {
    showToast('Enter a valid email and password.');
    return;
  }
  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.value.trim(), password: password.value.trim() }),
    });
    const data = await response.json();
    if (!response.ok || !data.ok) {
      showToast(data.error || 'Login failed');
      return;
    }
    localStorage.setItem(AUTH_TOKEN_KEY, data.token);
    document.cookie = `interntrack_token=${data.token};path=/;samesite=Lax`;
    localStorage.setItem('interntrack-user', JSON.stringify(data.data));
    showToast('Welcome back! Redirecting...');
    setTimeout(() => { window.location.href = 'index.html'; }, 900);
  } catch (error) {
    showToast('Unable to login right now.');
  }
}

function initSignupFlow() {
  const signupForm = document.getElementById('signupForm');
  if (!signupForm) return;
  const nextStep = document.getElementById('nextStep');
  const prevStep = document.getElementById('prevStep');
  nextStep?.addEventListener('click', handleSignupNext);
  prevStep?.addEventListener('click', () => handleStepChange('prev'));
  document.getElementById('gotoLogin')?.addEventListener('click', () => (window.location.href = 'login.html'));
  document.querySelectorAll('.tag-btn').forEach((button) => {
    button.addEventListener('click', () => button.classList.toggle('active'));
  });
  document.getElementById('signupPassword')?.addEventListener('input', updateStrengthMeter);
}

function validateEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function handleStepChange(direction) {
  if (direction === 'next') {
    const valid = validateCurrentStep();
    if (!valid) { showToast('Please complete the current step.'); return; }
    currentStep = Math.min(maxStep, currentStep + 1);
  }
  if (direction === 'prev') currentStep = Math.max(1, currentStep - 1);
  document.querySelectorAll('.form-step').forEach((step) => {
    step.classList.toggle('form-step--active', Number(step.dataset.step) === currentStep);
  });
  document.getElementById('nextStep').textContent = currentStep === maxStep ? 'Create Account' : 'Next';
}

function validateCurrentStep() {
  const required = document.querySelectorAll(`.form-step[data-step="${currentStep}"] input[required], .form-step[data-step="${currentStep}"] textarea[required]`);
  let valid = true;
  required.forEach((field) => {
    const errorElement = field.closest('.input-group')?.querySelector('.field-error');
    if (!field.value.trim()) {
      valid = false;
      if (errorElement) errorElement.textContent = 'Required';
    } else {
      if (errorElement) errorElement.textContent = '';
    }
  });
  return valid;
}

async function handleSignupNext() {
  if (currentStep < maxStep) {
    handleStepChange('next');
    return;
  }
  const payload = collectSignupData();
  if (!payload.signupEmail || !validateEmail(payload.signupEmail) || payload.signupPassword.length < 8) {
    showToast('Complete the signup form correctly.');
    return;
  }
  try {
    const response = await fetch('/api/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok || !data.ok) {
      showToast(data.error || 'Signup failed');
      return;
    }
    localStorage.setItem(AUTH_TOKEN_KEY, data.token);
    document.cookie = `interntrack_token=${data.token};path=/;samesite=Lax`;
    localStorage.setItem('interntrack-user', JSON.stringify(data.data));
    showToast('Account created. Redirecting...');
    setTimeout(() => { window.location.href = 'index.html'; }, 900);
  } catch (error) {
    showToast('Unable to sign up right now.');
  }
}

function collectSignupData() {
  const getValue = (id) => document.getElementById(id)?.value || '';
  return {
    fullName: getValue('fullName'),
    signupEmail: getValue('signupEmail'),
    phoneNumber: getValue('phoneNumber'),
    signupPassword: getValue('signupPassword'),
    confirmPassword: getValue('confirmPassword'),
    collegeName: getValue('collegeName'),
    degreeName: getValue('degreeName'),
    departmentName: getValue('departmentName'),
    yearOfStudy: getValue('yearOfStudy'),
    companyName: getValue('companyName'),
    roleName: getValue('roleName'),
    duration: getValue('duration'),
    mentorName: getValue('mentorName'),
    skills: Array.from(document.querySelectorAll('.tag-btn.active')).map((btn) => btn.dataset.skill),
    notifyEmail: document.getElementById('notifyEmail')?.checked || false,
    notifySms: document.getElementById('notifySms')?.checked || false,
  };
}

function updateStrengthMeter() {
  const password = document.getElementById('signupPassword');
  const bar = document.getElementById('passwordStrength');
  if (!password || !bar) return;
  let score = 0;
  if (password.value.length >= 8) score += 1;
  if (/[A-Z]/.test(password.value)) score += 1;
  if (/[0-9]/.test(password.value)) score += 1;
  if (/[^A-Za-z0-9]/.test(password.value)) score += 1;
  bar.style.width = `${(score / 4) * 100}%`;
}

// ============ TASK MANAGEMENT SECTION ============
const TASKS_STORAGE_KEY = 'interntrack_tasks';

function getDefaultTasks() {
  return [
    { id: `task-${Date.now()}-1`, title: 'Onboard project', description: 'Set up environment and meet mentor', priority: 'high', status: 'completed', category: 'Setup', dueDate: '2026-05-10', createdAt: new Date().toISOString() },
    { id: `task-${Date.now()}-2`, title: 'Draft requirements', description: 'Document features and UX flows', priority: 'medium', status: 'completed', category: 'Documentation', dueDate: '2026-05-15', createdAt: new Date().toISOString() },
    { id: `task-${Date.now()}-3`, title: 'Prototype UI', description: 'Build dashboard wireframes', priority: 'high', status: 'in-progress', category: 'Design', dueDate: '2026-05-31', createdAt: new Date().toISOString() },
  ];
}

function getTasks() {
  const stored = localStorage.getItem(TASKS_STORAGE_KEY);
  try {
    return stored ? JSON.parse(stored) : getDefaultTasks();
  } catch (error) {
    return getDefaultTasks();
  }
}

function saveTasks(tasks) {
  localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
}

function initTasksPage() {
  setupTaskForm();
  renderTasks();
  setupFilters();
  updateTaskStats();
}

function setupTaskForm() {
  const form = document.getElementById('addTaskForm');
  const resetBtn = document.getElementById('resetTaskForm');
  const refreshBtn = document.getElementById('refreshTasks');
  
  if (!form) return;
  
  form.addEventListener('submit', handleAddTask);
  resetBtn?.addEventListener('click', () => form.reset());
  refreshBtn?.addEventListener('click', () => {
    renderTasks();
    updateTaskStats();
    showToast('Tasks refreshed');
  });
}

function handleAddTask(event) {
  event.preventDefault();
  
  const title = document.getElementById('taskTitle')?.value?.trim();
  const desc = document.getElementById('taskDesc')?.value?.trim();
  const priority = document.getElementById('taskPriority')?.value || 'medium';
  const dueDate = document.getElementById('taskDueDate')?.value;
  const category = document.getElementById('taskCategory')?.value?.trim();
  const form = document.getElementById('addTaskForm');
  const editingId = form.dataset.editingId;
  
  if (!title || !desc) {
    showToast('Please enter task title and description');
    return;
  }
  
  let tasks = getTasks();
  
  if (editingId) {
    // Update existing task
    const taskIndex = tasks.findIndex(t => t.id === editingId);
    if (taskIndex !== -1) {
      tasks[taskIndex] = {
        ...tasks[taskIndex],
        title,
        description: desc,
        priority,
        category: category || 'General',
        dueDate: dueDate || '',
      };
      showToast(`✅ Task "${title}" updated successfully!`);
      delete form.dataset.editingId;
      form.querySelector('button[type="submit"]').textContent = '+ Add Task';
    }
  } else {
    // Create new task
    const newTask = {
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title,
      description: desc,
      priority,
      status: 'pending',
      category: category || 'General',
      dueDate: dueDate || '',
      createdAt: new Date().toISOString(),
    };
    tasks.unshift(newTask);
    showToast(`✅ Task "${title}" added successfully!`);
  }
  
  saveTasks(tasks);
  form.reset();
  renderTasks();
  updateTaskStats();
}

function renderTasks() {
  const container = document.getElementById('tasksList');
  if (!container) return;
  
  let tasks = getTasks();
  
  // Apply filters
  const searchQuery = document.getElementById('taskSearch')?.value?.toLowerCase() || '';
  const statusFilter = document.getElementById('statusFilter')?.value || '';
  const priorityFilter = document.getElementById('priorityFilter')?.value || '';
  
  tasks = tasks.filter(task => {
    const matchSearch = !searchQuery || task.title.toLowerCase().includes(searchQuery) || task.category.toLowerCase().includes(searchQuery);
    const matchStatus = !statusFilter || task.status === statusFilter;
    const matchPriority = !priorityFilter || task.priority === priorityFilter;
    return matchSearch && matchStatus && matchPriority;
  });
  
  if (tasks.length === 0) {
    container.innerHTML = '<p class="empty-state">No tasks found. Add one to get started! 🚀</p>';
    return;
  }
  
  const priorityEmoji = { critical: '🔥', high: '🔴', medium: '🟡', low: '🟢' };
  const statusEmoji = { pending: '⏳', 'in-progress': '⚙️', completed: '✅' };
  
  container.innerHTML = tasks.map(task => `
    <div class="task-card glass-card" data-task-id="${task.id}">
      <div class="task-content">
        <div class="task-header">
          <h3 class="task-title">${escapeHtml(task.title)}</h3>
          <span class="task-priority priority-${task.priority}">${priorityEmoji[task.priority]} ${task.priority}</span>
          <span class="task-status status-${task.status}">${statusEmoji[task.status]} ${task.status}</span>
        </div>
        <p class="task-description">${escapeHtml(task.description)}</p>
        <div class="task-meta">
          ${task.category ? `<span>📂 ${escapeHtml(task.category)}</span>` : ''}
          ${task.dueDate ? `<span>📅 ${new Date(task.dueDate).toLocaleDateString()}</span>` : ''}
          <span>⏱️ ${new Date(task.createdAt).toLocaleDateString()}</span>
        </div>
      </div>
      <div class="task-actions">
        <button class="task-btn complete" onclick="toggleTaskStatus('${task.id}')">
          ${task.status === 'completed' ? '↩️ Undo' : '✓ Complete'}
        </button>
        <button class="task-btn" onclick="editTask('${task.id}')">✏️ Edit</button>
        <button class="task-btn delete" onclick="deleteTask('${task.id}')">🗑️ Remove</button>
      </div>
    </div>
  `).join('');
  
  document.getElementById('taskCount').textContent = tasks.length;
}

function setupFilters() {
  const searchInput = document.getElementById('taskSearch');
  const statusFilter = document.getElementById('statusFilter');
  const priorityFilter = document.getElementById('priorityFilter');
  
  [searchInput, statusFilter, priorityFilter].forEach(el => {
    el?.addEventListener('change', () => {
      renderTasks();
      updateTaskStats();
    });
    el?.addEventListener('input', () => {
      renderTasks();
      updateTaskStats();
    });
  });
}

function updateTaskStats() {
  const tasks = getTasks();
  const total = tasks.length;
  const completed = tasks.filter(t => t.status === 'completed').length;
  const inProgress = tasks.filter(t => t.status === 'in-progress').length;
  const pending = tasks.filter(t => t.status === 'pending').length;
  
  document.getElementById('statTotal').textContent = total;
  document.getElementById('statCompleted').textContent = completed;
  document.getElementById('statInProgress').textContent = inProgress;
  document.getElementById('statPending').textContent = pending;
}

function toggleTaskStatus(taskId) {
  const tasks = getTasks();
  const task = tasks.find(t => t.id === taskId);
  if (!task) return;
  
  const statusCycle = { pending: 'in-progress', 'in-progress': 'completed', completed: 'pending' };
  task.status = statusCycle[task.status] || 'pending';
  saveTasks(tasks);
  renderTasks();
  updateTaskStats();
  showToast(`Task status updated to ${task.status}`);
}

function editTask(taskId) {
  const tasks = getTasks();
  const task = tasks.find(t => t.id === taskId);
  if (!task) return;
  
  const form = document.getElementById('addTaskForm');
  if (form) {
    document.getElementById('taskTitle').value = task.title;
    document.getElementById('taskDesc').value = task.description;
    document.getElementById('taskPriority').value = task.priority;
    document.getElementById('taskDueDate').value = task.dueDate;
    document.getElementById('taskCategory').value = task.category;
    
    form.dataset.editingId = taskId;
    form.querySelector('button[type="submit"]').textContent = '💾 Update Task';
    document.getElementById('taskTitle').focus();
    showToast('Edit mode: Make changes and click Update');
  }
}

function deleteTask(taskId) {
  if (confirm('Are you sure you want to delete this task?')) {
    let tasks = getTasks();
    tasks = tasks.filter(t => t.id !== taskId);
    saveTasks(tasks);
    renderTasks();
    updateTaskStats();
    showToast('✅ Task deleted successfully');
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

window.addEventListener('DOMContentLoaded', () => {
  loadTheme();
  initPageInteractions();
  
  // Initialize tasks page if on tasks.html
  if (document.body.classList.contains('app-page') && document.getElementById('addTaskForm')) {
    initTasksPage();
  }
});

// Expose task functions globally for onclick handlers
window.toggleTaskStatus = toggleTaskStatus;
window.editTask = editTask;
window.deleteTask = deleteTask;
