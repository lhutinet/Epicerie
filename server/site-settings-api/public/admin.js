'use strict';

const elements = Object.fromEntries(
  [
    'globalStatus', 'setupPanel', 'setupForm', 'setupCode', 'setupPassword',
    'setupPasswordConfirm', 'loginPanel', 'loginForm', 'loginPassword', 'showRecoveryButton',
    'recoveryPanel', 'recoveryForm', 'recoveryCode', 'recoveryPassword',
    'recoveryPasswordConfirm', 'cancelRecoveryButton', 'adminPanel', 'logoutButton',
    'announcementForm', 'announcementEnabled', 'announcementType', 'announcementTitle',
    'announcementMessage', 'announcementStartEnabled', 'announcementStart',
    'announcementEndEnabled', 'announcementEnd', 'slotsFieldset',
    'morningFrom', 'morningTo', 'morningEnabled', 'afternoonFrom', 'afternoonTo',
    'afternoonEnabled', 'announcementPreview',
    'announcementList', 'newAnnouncementButton', 'announcementEditorTitle', 'saveAnnouncementButton',
    'removeAnnouncementButton', 'presetForm', 'presetName', 'presetsList',
    'passwordForm', 'currentPassword', 'newPassword',
    'newPasswordConfirm', 'sessionsList', 'recoveryCodeDialog', 'newRecoveryCode',
  ].map((id) => [id, document.getElementById(id)]),
);

let editingAnnouncementId = null;

function cookie(name) {
  const prefix = `${name}=`;
  const part = document.cookie.split(';').map((value) => value.trim()).find((value) => value.startsWith(prefix));
  return part ? decodeURIComponent(part.slice(prefix.length)) : '';
}

function csrfToken() {
  return cookie('__Host-epicerie-csrf') || cookie('epicerie-csrf');
}

function setStatus(message = '', kind = '') {
  elements.globalStatus.textContent = message;
  elements.globalStatus.className = `status${kind ? ` ${kind}` : ''}`;
}

async function request(url, options = {}) {
  const headers = { Accept: 'application/json', ...(options.headers || {}) };
  if (options.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  if (!['GET', 'HEAD'].includes(options.method || 'GET')) headers['X-CSRF-Token'] = csrfToken();
  const response = await fetch(url, { credentials: 'same-origin', ...options, headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error || `Erreur HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return body;
}

function showLogin() {
	elements.setupPanel.hidden = true;
  elements.loginPanel.hidden = false;
  elements.recoveryPanel.hidden = true;
  elements.adminPanel.hidden = true;
  elements.logoutButton.hidden = true;
}

function showAdmin() {
	elements.setupPanel.hidden = true;
  elements.loginPanel.hidden = true;
  elements.recoveryPanel.hidden = true;
  elements.adminPanel.hidden = false;
  elements.logoutButton.hidden = false;
}

function showSetup() {
	elements.setupPanel.hidden = false;
	elements.loginPanel.hidden = true;
	elements.recoveryPanel.hidden = true;
	elements.adminPanel.hidden = true;
	elements.logoutButton.hidden = true;
}

function localDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return shifted.toISOString().slice(0, 16);
}

function isoDateTime(value) {
  return value ? new Date(value).toISOString() : null;
}

function slot(from, to, enabled) {
  return from || to ? { from, to, enabled } : null;
}

function formAnnouncement() {
  return {
    enabled: elements.announcementEnabled.checked,
    type: elements.announcementType.value,
    title: elements.announcementTitle.value,
    message: elements.announcementMessage.value,
    startAt: elements.announcementStartEnabled.checked
      ? isoDateTime(elements.announcementStart.value)
      : null,
    endAt: elements.announcementEndEnabled.checked
      ? isoDateTime(elements.announcementEnd.value)
      : null,
    closed: elements.announcementType.value === 'closed',
    slots: [
      slot(elements.morningFrom.value, elements.morningTo.value, elements.morningEnabled.checked),
      slot(elements.afternoonFrom.value, elements.afternoonTo.value, elements.afternoonEnabled.checked),
    ].filter(Boolean),
  };
}

function fillAnnouncement(announcement) {
  const value = announcement || {
    enabled: false,
    type: 'information',
    title: 'Information',
    message: '',
    slots: [
      { from: '08:30', to: '12:30' },
      { from: '15:30', to: '19:30' },
    ],
  };
  elements.announcementEnabled.checked = Boolean(value.enabled);
  elements.announcementType.value = value.type || 'information';
  elements.announcementTitle.value = value.title || '';
  elements.announcementMessage.value = value.message || '';
  elements.announcementStartEnabled.checked = Boolean(value.startAt);
  elements.announcementStart.value = localDateTime(value.startAt);
  elements.announcementEndEnabled.checked = Boolean(value.endAt);
  elements.announcementEnd.value = localDateTime(value.endAt);
  elements.morningFrom.value = value.slots?.[0]?.from || '';
  elements.morningTo.value = value.slots?.[0]?.to || '';
  elements.morningEnabled.checked = value.slots?.[0]?.enabled !== false;
  elements.afternoonFrom.value = value.slots?.[1]?.from || '';
  elements.afternoonTo.value = value.slots?.[1]?.to || '';
  elements.afternoonEnabled.checked = value.slots?.[1]?.enabled !== false;
  updatePreview();
}

function updatePreview() {
  elements.announcementStart.disabled = !elements.announcementStartEnabled.checked;
  elements.announcementEnd.disabled = !elements.announcementEndEnabled.checked;
  elements.announcementStart.required = elements.announcementStartEnabled.checked;
  elements.announcementEnd.required = elements.announcementEndEnabled.checked;
  const value = formAnnouncement();
  elements.slotsFieldset.hidden = value.type === 'closed';
  const slots = value.type === 'closed'
    ? 'FERMÉ'
    : value.slots
      .filter((item) => item.enabled !== false)
      .map((item) => `${item.from || '…'} – ${item.to || '…'}`)
      .join(' · ');
  elements.announcementPreview.innerHTML = '';
  const title = document.createElement('strong');
  title.textContent = value.title || 'Titre de l’annonce';
  const message = document.createElement('span');
  message.textContent = value.message || 'Votre indication apparaîtra ici.';
  elements.announcementPreview.append(title, message);
  if (slots) {
    const schedule = document.createElement('span');
    schedule.className = 'preview-slots';
    schedule.textContent = slots;
    elements.announcementPreview.append(schedule);
  }
}

function dateLabel(value) {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}

function editAnnouncement(announcement, focus = false) {
  if (focus && elements.saveAnnouncementButton.disabled) return;
  editingAnnouncementId = announcement?.id || null;
  elements.announcementEditorTitle.textContent = editingAnnouncementId ? 'Modifier l’annonce' : 'Nouvelle annonce';
  elements.removeAnnouncementButton.hidden = !editingAnnouncementId;
  fillAnnouncement(announcement);
  if (focus) elements.announcementTitle.focus();
}

function announcementPath(id) {
  if (id === 'legacy') return '/admin/announcement';
  return id ? `/admin/announcements/${encodeURIComponent(id)}` : '/admin/announcements';
}

function announcementStatus(announcement, now = Date.now()) {
  if (!announcement.enabled) return 'Brouillon';
  if (announcement.startAt && Date.parse(announcement.startAt) > now) return 'Programmée';
  if (announcement.endAt && Date.parse(announcement.endAt) < now) return 'Terminée';
  return 'En cours';
}

function renderAnnouncementList(announcements) {
  elements.announcementList.replaceChildren();
  const sorted = [...announcements].sort((a, b) => (Date.parse(a.startAt) || 0) - (Date.parse(b.startAt) || 0));
  for (const announcement of sorted) {
    const row = document.createElement('div');
    row.className = 'preset';
    const description = document.createElement('p');
    const title = document.createElement('strong');
    title.textContent = announcement.title;
    const details = document.createElement('small');
    const start = announcement.startAt ? dateLabel(announcement.startAt) : 'Début immédiat';
    const end = announcement.endAt ? dateLabel(announcement.endAt) : 'Sans date de fin';
    details.textContent = `${announcementStatus(announcement)} · ${start} → ${end}`;
    description.append(title, details);
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Modifier';
    button.addEventListener('click', () => editAnnouncement(announcement, true));
    row.append(description, button);
    elements.announcementList.append(row);
  }
  if (sorted.length === 0) elements.announcementList.textContent = 'Aucune annonce enregistrée.';
}

async function refreshAnnouncementList() {
  const state = await request('/admin/state');
  renderAnnouncementList(state.announcements);
}

async function loadSessions() {
  const data = await request('/admin/sessions');
  elements.sessionsList.innerHTML = '';
  for (const session of data.sessions) {
    const row = document.createElement('div');
    row.className = 'session';
    const description = document.createElement('p');
    description.textContent = `${session.current ? 'Cet appareil · ' : ''}${session.userAgent || 'Appareil inconnu'}`;
    const details = document.createElement('small');
    details.textContent = `Dernière activité : ${dateLabel(session.lastSeenAt)} · expiration : ${dateLabel(session.expiresAt)}`;
    const button = document.createElement('button');
    button.className = 'danger';
    button.type = 'button';
    button.textContent = session.current ? 'Déconnecter' : 'Révoquer';
    button.addEventListener('click', async () => {
      if (!confirm('Supprimer cette connexion ?')) return;
      await request(`/admin/sessions/${encodeURIComponent(session.id)}`, { method: 'DELETE' });
      if (session.current) showLogin();
      else await loadSessions();
    });
    row.append(description, details, button);
    elements.sessionsList.append(row);
  }
}

const presetTypeLabels = {
  information: 'Information',
  holiday: 'Jour férié',
  special_hours: 'Horaires exceptionnels',
  closed: 'Fermeture',
};

async function loadPresets() {
  const data = await request('/admin/presets');
  elements.presetsList.replaceChildren();
  for (const preset of data.presets) {
    const row = document.createElement('div');
    row.className = 'preset';
    const description = document.createElement('p');
    const name = document.createElement('strong');
    name.textContent = preset.name;
    const type = document.createElement('small');
    type.textContent = presetTypeLabels[preset.payload.type] || 'Modèle';
    description.append(name, type);
    const loadButton = document.createElement('button');
    loadButton.type = 'button';
    loadButton.textContent = 'Reprendre';
    loadButton.addEventListener('click', () => {
      editAnnouncement({ ...preset.payload, enabled: false }, true);
      setStatus(`Le modèle « ${preset.name} » est chargé. Vérifiez les dates puis publiez.`, 'success');
    });
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'danger';
    deleteButton.textContent = 'Supprimer';
    deleteButton.addEventListener('click', async () => {
      if (!confirm(`Supprimer le modèle « ${preset.name} » ?`)) return;
      await request(`/admin/presets/${encodeURIComponent(preset.id)}`, { method: 'DELETE' });
      await loadPresets();
    });
    row.append(description, loadButton, deleteButton);
    elements.presetsList.append(row);
  }
  if (!data.presets.length) elements.presetsList.textContent = 'Aucun modèle enregistré.';
}

async function loadAdmin() {
  try {
    const state = await request('/admin/state');
    showAdmin();
    renderAnnouncementList(state.announcements);
    editAnnouncement(state.announcement);
    await Promise.all([loadSessions(), loadPresets()]);
  } catch (error) {
    if (error.status === 401) showLogin();
    else setStatus(error.message, 'error');
  }
}

elements.loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  setStatus('Connexion…');
  try {
    await request('/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password: elements.loginPassword.value }),
    });
    elements.loginForm.reset();
    setStatus('Connexion réussie.', 'success');
    await loadAdmin();
  } catch (error) {
    setStatus(error.message, 'error');
  }
});

elements.setupForm.addEventListener('submit', async (event) => {
	event.preventDefault();
	if (elements.setupPassword.value !== elements.setupPasswordConfirm.value) {
		setStatus('Les deux mots de passe sont différents.', 'error');
		return;
	}
	try {
		const data = await request('/admin/setup', {
			method: 'POST',
			body: JSON.stringify({
				setupCode: elements.setupCode.value.trim(),
				password: elements.setupPassword.value,
			}),
		});
		elements.setupForm.reset();
		elements.newRecoveryCode.textContent = data.recoveryCode;
		elements.recoveryCodeDialog.showModal();
		setStatus('Accès administrateur créé.', 'success');
		await loadAdmin();
	} catch (error) {
		setStatus(error.message, 'error');
	}
});

elements.showRecoveryButton.addEventListener('click', () => {
  elements.loginPanel.hidden = true;
  elements.recoveryPanel.hidden = false;
  setStatus();
});

elements.cancelRecoveryButton.addEventListener('click', showLogin);

elements.recoveryForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (elements.recoveryPassword.value !== elements.recoveryPasswordConfirm.value) {
    setStatus('Les deux mots de passe sont différents.', 'error');
    return;
  }
  try {
    const data = await request('/admin/recover', {
      method: 'POST',
      body: JSON.stringify({
        recoveryCode: elements.recoveryCode.value,
        password: elements.recoveryPassword.value,
      }),
    });
    elements.recoveryForm.reset();
    elements.newRecoveryCode.textContent = data.recoveryCode;
    elements.recoveryCodeDialog.showModal();
    setStatus('Mot de passe réinitialisé.', 'success');
    await loadAdmin();
  } catch (error) {
    setStatus(error.message, 'error');
  }
});

elements.announcementForm.addEventListener('input', updatePreview);
elements.newAnnouncementButton.addEventListener('click', () => {
  editAnnouncement(null, true);
  setStatus();
});
elements.announcementForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (elements.saveAnnouncementButton.disabled) return;
  elements.saveAnnouncementButton.disabled = true;
  setStatus('Enregistrement…');
  const id = editingAnnouncementId;
  try {
    const data = await request(announcementPath(id), {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(formAnnouncement()),
    });
    editAnnouncement({ ...data.announcement, id: data.announcement.id || id });
    await refreshAnnouncementList();
    setStatus(`Annonce enregistrée · ${announcementStatus(data.announcement)}.`, 'success');
  } catch (error) {
    setStatus(error.message, 'error');
  } finally {
    elements.saveAnnouncementButton.disabled = false;
  }
});

elements.removeAnnouncementButton.addEventListener('click', async () => {
  if (!editingAnnouncementId || elements.saveAnnouncementButton.disabled) return;
  if (!confirm('Retirer complètement l’annonce du site ?')) return;
  try {
    await request(announcementPath(editingAnnouncementId), { method: 'DELETE' });
    editAnnouncement(null);
    await refreshAnnouncementList();
    setStatus('L’annonce a été retirée.', 'success');
  } catch (error) {
    setStatus(error.message, 'error');
  }
});

elements.presetForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    await request('/admin/presets', {
      method: 'POST',
      body: JSON.stringify({ name: elements.presetName.value, announcement: formAnnouncement() }),
    });
    elements.presetForm.reset();
    await loadPresets();
    setStatus('Le modèle a été mémorisé.', 'success');
  } catch (error) {
    setStatus(error.message, 'error');
  }
});

elements.passwordForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (elements.newPassword.value !== elements.newPasswordConfirm.value) {
    setStatus('Les deux nouveaux mots de passe sont différents.', 'error');
    return;
  }
  try {
    const data = await request('/admin/password', {
      method: 'POST',
      body: JSON.stringify({
        currentPassword: elements.currentPassword.value,
        newPassword: elements.newPassword.value,
      }),
    });
    elements.passwordForm.reset();
    elements.newRecoveryCode.textContent = data.recoveryCode;
    elements.recoveryCodeDialog.showModal();
    setStatus('Mot de passe modifié. Les autres appareils ont été déconnectés.', 'success');
    await loadSessions();
  } catch (error) {
    setStatus(error.message, 'error');
  }
});

elements.logoutButton.addEventListener('click', async () => {
  try {
    await request('/admin/logout', { method: 'POST' });
  } finally {
    showLogin();
    setStatus('Vous êtes déconnecté.', 'success');
  }
});

async function initialize() {
	try {
		const health = await request('/health');
		if (!health.configured) {
			showSetup();
			return;
		}
		await loadAdmin();
	} catch (error) {
		setStatus(error.message, 'error');
		showLogin();
	}
}

initialize();
