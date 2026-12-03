/* Gemeinsame Grundlage der Werkzeuge von MechatronikerDev
   (Störungsauswertung, Freischaltprotokoll, Schichtübergabe, Ersatzteillager)

   Zwei Modi wie beim Wartungsplaner:
   • Server: gemeinsames Konto, alle im Team sehen dieselben Einträge (/api/m/<modul>)
   • Demo:   ohne Anmeldung mit Beispieldaten, gespeichert nur in diesem Browser */
'use strict';

const WZ = (() => {
  const LOKAL = location.port === '8766';
  const API = LOKAL ? 'http://localhost:8093/wartung-api' : '/api';
  const TOKEN_KEY = 'md-token';
  const IN_SHELL = (() => { try { return window.top !== window && window.top.location.host === location.host; } catch (e) { return false; } })();

  // ---------- Helfer ----------
  const $ = q => document.querySelector(q);
  const $$ = q => [...document.querySelectorAll(q)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* egal */ } };
  const lsDel = k => { try { localStorage.removeItem(k); } catch (e) { /* egal */ } };
  const ssGet = k => { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
  const ssSet = (k, v) => { try { v ? sessionStorage.setItem(k, v) : sessionStorage.removeItem(k); } catch (e) { /* egal */ } };
  const pad = n => String(n).padStart(2, '0');
  const lokal = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const jetzt = () => lokal(new Date());
  const heute = () => jetzt().slice(0, 10);
  const vor = (tage, stunde = 8, minute = 0) => { const d = new Date(); d.setDate(d.getDate() - tage); d.setHours(stunde, minute, 0, 0); return lokal(d); };
  const datum = t => { if (!t) return ''; const [j, m, tag] = String(t).slice(0, 10).split('-'); return `${tag}.${m}.${j}`; };
  const zeit = t => t ? datum(t) + (String(t).length > 10 ? ', ' + String(t).slice(11, 16) + ' Uhr' : '') : '';
  const zahl = (z, stellen = 1) => Number(z).toLocaleString('de-DE', { maximumFractionDigits: stellen, minimumFractionDigits: 0 });
  const dauerText = min => {
    if (!Number.isFinite(min)) return '–';
    if (min < 60) return `${Math.round(min)} min`;
    if (min < 60 * 48) return `${zahl(min / 60)} h`;
    return `${zahl(min / 1440)} Tage`;
  };
  const minutenZwischen = (a, b) => (new Date(b) - new Date(a)) / 60000;
  function toast(text, fehler) {
    let el = $('#toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = text; el.classList.toggle('fehler-toast', !!fehler); el.classList.add('zeigen');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('zeigen'), 4200);
  }
  const OBEN = pfad => { try { (window.top || window).location.href = '/' + pfad; } catch (e) { location.href = '/' + pfad; } };

  async function api(methode, pfad, body) {
    const t = lsGet(TOKEN_KEY);
    const r = await fetch(API + pfad, { method: methode, headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && t && pfad !== '/ich') { setTimeout(() => werkzeug && werkzeug.start(), 0); throw new Error(j.fehler || 'Bitte neu anmelden'); }
    if (!r.ok) throw new Error(j.fehler || 'Fehler ' + r.status);
    return j;
  }

  let werkzeug = null;

  /* Werkzeug anlegen.
     opt.modul        Name beim Server (stoerung, freischalt, schicht, lager)
     opt.recht        Recht zum Schreiben
     opt.demo()       liefert { eintraege, anlagen, ... } mit Beispieldaten
     opt.demoAktion(eintrag, name, body, ablage)  Sonderaktionen im Demo-Modus (Buchung, Übernahme)
     opt.route()      zeichnet die Ansicht passend zu location.hash
     opt.untertitel   Text unter der Überschrift ohne Anmeldung */
  function erstelle(opt) {
    const DEMO_KEY = `md-${opt.modul}-demo-v1`;
    const DEMO_AUS = `md-${opt.modul}-demo-aus`;
    const w = {
      modus: null, ich: null,
      daten: { eintraege: [], anlagen: [] },
      darf(recht) { return this.modus === 'demo' || !!(this.ich && (this.ich.rechte || []).includes(recht || opt.recht)); },
      name() { return this.modus === 'server' ? this.ich.name : 'Demo-Nutzer'; },
      eintrag(id) { return this.daten.eintraege.find(e => e.id === Number(id)); },

      async laden() {
        if (this.modus === 'server') { this.daten = await api('GET', '/m/' + opt.modul); return; }
        let d = null;
        try { d = JSON.parse(lsGet(DEMO_KEY)); } catch (e) { d = null; }
        this.daten = d && d.eintraege ? d : opt.demo();
      },
      demoSpeichern() { lsSet(DEMO_KEY, JSON.stringify(this.daten)); },

      async neu(daten) {
        if (this.modus === 'server') return (await api('POST', '/m/' + opt.modul, { daten })).id;
        const id = this.daten.eintraege.reduce((m, e) => Math.max(m, e.id), 0) + 1;
        const t = jetzt();
        this.daten.eintraege.unshift({ id, daten, von: this.name(), erstellt: t, geaendert: t, geaendert_von: this.name() });
        this.demoSpeichern(); return id;
      },
      async aendern(id, daten) {
        if (this.modus === 'server') return api('POST', `/m/${opt.modul}/${id}`, { daten });
        const e = this.eintrag(id);
        if (opt.demoPruefen) opt.demoPruefen(daten, e.daten);
        e.daten = daten; e.geaendert = jetzt(); e.geaendert_von = this.name(); this.demoSpeichern();
      },
      async loeschen(id) {
        if (this.modus === 'server') return api('POST', `/m/${opt.modul}/${id}/loeschen`, {});
        this.daten.eintraege = this.daten.eintraege.filter(e => e.id !== Number(id)); this.demoSpeichern();
      },
      async aktion(id, name, body) {
        if (this.modus === 'server') return api('POST', `/m/${opt.modul}/${id}/${name}`, body);
        const r = opt.demoAktion(this.eintrag(id), name, body, this); this.demoSpeichern(); return r;
      },

      // Aktion ausführen, neu laden, Ansicht aktualisieren
      async ausfuehren(fn, meldung, hash) {
        try {
          const r = await fn();
          await this.laden();
          if (meldung) toast(typeof meldung === 'function' ? meldung(r) : meldung);
          const ziel = typeof hash === 'function' ? hash(r) : hash;
          if (ziel !== undefined && ziel !== null && location.hash !== ziel) location.hash = ziel; else opt.route();
          return r;
        } catch (e) { toast(e.message === 'Failed to fetch' ? 'Server nicht erreichbar' : e.message, true); return undefined; }
      },

      kopf() {
        $('#nav').hidden = !this.modus;
        $$('[data-recht]').forEach(el => { el.hidden = !this.darf(el.dataset.recht); });
        const hinweis = $('#demoHinweis');
        hinweis.hidden = this.modus !== 'demo';
        $('#untertitel').textContent = this.modus === 'server'
          ? `${this.ich.firma || 'Mein Betrieb'} · ${this.ich.name}${this.ich.position ? ' (' + this.ich.position + ')' : ''}${this.darf() ? '' : ' · nur Lesen'}`
          : opt.untertitel;
      },

      async start() {
        this.modus = null; this.ich = null;
        if (lsGet(TOKEN_KEY)) { try { this.ich = await api('GET', '/ich'); this.modus = 'server'; } catch (e) { /* Token ungültig */ } }
        if (!this.modus && !ssGet(DEMO_AUS)) this.modus = 'demo';
        if (this.modus) { try { await this.laden(); } catch (e) { toast(e.message === 'Failed to fetch' ? 'Server nicht erreichbar' : e.message, true); } }
        this.kopf();
        opt.route();
      },

      // Startseite, wenn die Demo beendet wurde und niemand angemeldet ist
      startseite(html) {
        $('#inhalt').innerHTML = `<div class="start"><div>${html}
          <div class="zeile"><button class="btn btn-primaer" id="demoNeu">Demo ansehen (ohne Anmeldung)</button></div></div>
          <div class="karte"><div class="karte-kopf"><h3>Mit Konto im Team</h3></div><div class="karte-inhalt">
            <p>Mit einem kostenlosen Konto sehen alle im Team dieselben Daten. Ein Konto gilt für alle Werkzeuge auf MechatronikerDev.</p>
            <div class="zeile"><button class="btn btn-primaer" id="mdReg">Registrieren</button><button class="btn btn-linie" id="mdAnm">Anmelden</button></div>
          </div></div></div>`;
        $('#demoNeu').onclick = () => { ssSet(DEMO_AUS, ''); this.start(); };
        $('#mdReg').onclick = () => OBEN('#/registrieren');
        $('#mdAnm').onclick = () => OBEN('#/anmelden');
      }
    };
    werkzeug = w;

    // Demo-Leiste
    const leiste = document.createElement('div');
    leiste.id = 'demoHinweis'; leiste.className = 'demo-hinweis'; leiste.hidden = true;
    leiste.innerHTML = `<div class="rahmen">Demo mit Beispieldaten: Alles lässt sich ausprobieren, gespeichert wird nur in diesem Browser.
      <button type="button" class="link" id="demoReset">Zurücksetzen</button> ·
      <button type="button" class="link" id="demoEnde">Demo beenden</button> ·
      <a class="link" href="/#/registrieren" target="_top">Für eigene Daten registrieren</a></div>`;
    $('.kopf').after(leiste);
    $('#demoReset').onclick = () => { lsDel(DEMO_KEY); w.ausfuehren(async () => {}, 'Demo zurückgesetzt', ''); };
    $('#demoEnde').onclick = () => { ssSet(DEMO_AUS, '1'); w.start(); };

    window.addEventListener('hashchange', () => opt.route());
    window.addEventListener('storage', e => { if (e.key === TOKEN_KEY) w.start(); });
    if (IN_SHELL) document.documentElement.classList.add('in-shell');
    return w;
  }

  // Nav-Eintrag passend zum Hash markieren
  function navAktiv(view) { $$('#nav [data-view]').forEach(a => a.classList.toggle('aktiv', a.dataset.view === view)); }

  // Auswahlliste mit Anlagen aus dem Wartungsplaner (freie Eingabe bleibt möglich)
  function anlagenListe(id, anlagen) {
    return `<datalist id="${id}">${(anlagen || []).map(a => `<option value="${esc(a.name)}">${esc(a.id)} · ${esc(a.ort || '')}</option>`).join('')}</datalist>`;
  }

  return { $, $$, esc, lsGet, lsSet, ssGet, ssSet, jetzt, heute, vor, datum, zeit, zahl, dauerText, minutenZwischen, toast, api, OBEN, erstelle, navAktiv, anlagenListe };
})();
