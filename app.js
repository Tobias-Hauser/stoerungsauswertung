// Störungsauswertung: Störungen erfassen und MTBF, MTTR, Verfügbarkeit, Pareto und OEE auswerten
'use strict';
const { $, $$, esc, lsGet, lsSet, jetzt, vor, datum, zeit, zahl, dauerText, minutenZwischen, toast, navAktiv, anlagenListe } = WZ;

const KATEGORIEN = [
  ['elektrisch', 'Elektrik', 'Motor, Schütz, Sicherung, Kabel, Frequenzumrichter'],
  ['mechanisch', 'Mechanik', 'Lager, Kette, Riemen, Getriebe, Verschleiß'],
  ['fluid', 'Pneumatik / Hydraulik', 'Ventil, Zylinder, Leckage, Druckabfall'],
  ['steuerung', 'Steuerung / SPS', 'Programmfehler, Baugruppe, Bus, Parameter'],
  ['sensorik', 'Sensorik', 'Initiator, Lichtschranke, Geber verschmutzt oder defekt'],
  ['bedienung', 'Bedienung', 'Fehlbedienung, falsche Einstellung'],
  ['material', 'Material / Zulieferung', 'Materialmangel, schlechte Teile, Stau'],
  ['sonstiges', 'Sonstiges', '']
];
const KAT_NAME = Object.fromEntries(KATEGORIEN.map(k => [k[0], k[1]]));
const ZEITRAEUME = [[30, 'Letzte 30 Tage'], [90, 'Letzte 90 Tage'], [365, 'Letzte 12 Monate'], [0, 'Gesamter Zeitraum']];
const EINST_KEY = 'md-stoerung-einstellung';

// Betriebszeit der Anlagen: Stunden pro Tag und Arbeitstage pro Woche
function einstellung() {
  let e = null; try { e = JSON.parse(lsGet(EINST_KEY)); } catch (x) { e = null; }
  return { stunden: 16, tage: 5, zeitraum: 90, anlage: '', ...(e || {}) };
}
const einstSpeichern = e => lsSet(EINST_KEY, JSON.stringify(e));

// ---------- Demo ----------
function demoDaten() {
  const anlagen = [
    { id: 'A-001', name: 'Motor 1', ort: 'Halle 1' }, { id: 'A-002', name: 'Frequenzumrichter 2', ort: 'Schaltschrank 2' },
    { id: 'A-003', name: 'Pumpe 1', ort: 'Halle 1' }, { id: 'A-004', name: 'Kompressor 1', ort: 'Technikraum' },
    { id: 'A-005', name: 'Förderband 1', ort: 'Halle 2' }
  ];
  // [Tage zurück, Stunde, Dauer min, Anlage, Kategorie, Beschreibung, Ursache, Maßnahme]
  const roh = [
    [2, 6, 45, 'Förderband 1', 'sensorik', 'Band stoppt, Lichtschranke Ende meldet dauerhaft belegt', 'Reflektor verschmutzt', 'Reflektor gereinigt, Ausrichtung geprüft'],
    [4, 13, 95, 'Frequenzumrichter 2', 'elektrisch', 'Fehler F0001 Überstrom, Antrieb schaltet ab', 'Rampe zu kurz bei schwerer Last', 'Hochlauframpe von 2 s auf 4 s verlängert'],
    [7, 9, 30, 'Förderband 1', 'mechanisch', 'Band läuft schief und schleift an der Seite', 'Bandspannung ungleich', 'Band nachgespannt und ausgerichtet'],
    [9, 22, 180, 'Kompressor 1', 'fluid', 'Druck fällt unter 6 bar, Kompressor läuft dauernd', 'Leckage am Kugelhahn Verteiler', 'Kugelhahn getauscht'],
    [12, 7, 20, 'Förderband 1', 'sensorik', 'Lichtschranke Ende meldet belegt', 'Reflektor verschmutzt', 'Gereinigt'],
    [15, 14, 240, 'Motor 1', 'mechanisch', 'Lautes Lagergeräusch, Temperatur 85 °C', 'Lager B-Seite verschlissen', 'Lager 6205 getauscht'],
    [18, 10, 15, 'Pumpe 1', 'bedienung', 'Pumpe läuft nicht an', 'Hand-Auto-Schalter auf Hand', 'Schalter auf Automatik, Bediener eingewiesen'],
    [21, 5, 60, 'Förderband 1', 'material', 'Stau an der Übergabe', 'Verpackung übersteht', 'Stau beseitigt, Lieferant informiert'],
    [24, 16, 35, 'Förderband 1', 'sensorik', 'Initiator Position 2 schaltet nicht', 'Schaltabstand zu groß', 'Initiator nachgestellt'],
    [27, 11, 120, 'Frequenzumrichter 2', 'steuerung', 'Keine Kommunikation mit SPS', 'Profinet-Stecker lose', 'Stecker getauscht und gesichert'],
    [31, 8, 25, 'Pumpe 1', 'fluid', 'Leckage an der Gleitringdichtung', 'Dichtung verschlissen', 'Dichtung erneuert'],
    [35, 19, 50, 'Förderband 1', 'sensorik', 'Lichtschranke Ende meldet belegt', 'Reflektor verschmutzt', 'Gereinigt, Reinigung in Wartungsplan aufgenommen'],
    [39, 6, 300, 'Kompressor 1', 'elektrisch', 'Motorschutzschalter löst aus', 'Phase L2 fehlt, Klemme verbrannt', 'Klemme und Ader erneuert'],
    [44, 13, 40, 'Motor 1', 'elektrisch', 'Motor startet nicht', 'Schütz K1 klebt', 'Schütz getauscht'],
    [48, 9, 30, 'Förderband 1', 'mechanisch', 'Antriebskette springt über', 'Kette gelängt', 'Kette gekürzt und gespannt'],
    [53, 15, 75, 'Frequenzumrichter 2', 'elektrisch', 'Übertemperatur Kühlkörper', 'Lüfter verdreckt', 'Lüfter und Kühlkörper gereinigt'],
    [58, 7, 20, 'Pumpe 1', 'bedienung', 'Trockenlaufschutz ausgelöst', 'Schieber geschlossen', 'Schieber geöffnet'],
    [63, 10, 45, 'Förderband 1', 'material', 'Stau an der Übergabe', 'Teile verkantet', 'Führungsblech angepasst'],
    [70, 21, 90, 'Kompressor 1', 'mechanisch', 'Starke Vibration', 'Befestigung locker', 'Schwingungsdämpfer erneuert und Schrauben angezogen'],
    [76, 8, 35, 'Förderband 1', 'sensorik', 'Lichtschranke Ende meldet belegt', 'Reflektor verschmutzt', 'Gereinigt'],
    [82, 12, 150, 'Motor 1', 'steuerung', 'Motor läuft nur in eine Richtung', 'Ausgang Q2.1 defekt', 'Auf Reserveausgang umverdrahtet, Programm angepasst'],
    [88, 14, 25, 'Pumpe 1', 'sensorik', 'Drucksensor zeigt 0 bar', 'Stecker korrodiert', 'Stecker erneuert']
  ];
  const eintraege = roh.map((r, i) => {
    const beginn = vor(r[0], r[1], 10 + (i * 7) % 40);
    const ende = new Date(new Date(beginn).getTime() + r[2] * 60000);
    const pad = n => String(n).padStart(2, '0');
    const endeText = `${ende.getFullYear()}-${pad(ende.getMonth() + 1)}-${pad(ende.getDate())}T${pad(ende.getHours())}:${pad(ende.getMinutes())}`;
    return { id: roh.length - i, von: i % 3 ? 'M. Becker' : 'T. Hauser', erstellt: beginn, geaendert: beginn, geaendert_von: 'Demo',
      daten: { anlage: r[3], kategorie: r[4], beschreibung: r[5], ursache: r[6], massnahme: r[7], beginn, ende: endeText } };
  });
  // eine Störung läuft gerade noch
  eintraege.unshift({ id: roh.length + 1, von: 'M. Becker', erstellt: vor(0, new Date().getHours(), 0), geaendert: '', geaendert_von: '',
    daten: { anlage: 'Pumpe 1', kategorie: 'elektrisch', beschreibung: 'Pumpe läuft nicht an, Motorschutz ausgelöst', ursache: '', massnahme: '', beginn: vor(0, Math.max(0, new Date().getHours() - 1), 0), ende: '' } });
  return { eintraege, anlagen };
}

const W = WZ.erstelle({
  modul: 'stoerung', recht: 'stoerung', demo: demoDaten, route,
  untertitel: 'Störungen erfassen, MTBF, MTTR und Verfügbarkeit automatisch auswerten'
});

// ---------- Auswertung ----------
function imZeitraum(liste, e) {
  const bis = new Date();
  const von = e.zeitraum ? new Date(bis.getTime() - e.zeitraum * 86400000) : new Date(Math.min(...liste.map(x => new Date(x.daten.beginn)), bis.getTime() - 86400000));
  return { von, bis, liste: liste.filter(x => new Date(x.daten.beginn) >= von && (!e.anlage || x.daten.anlage === e.anlage)) };
}
// MTBF in Betriebsstunden (nicht Kalendertagen)
const stundenText = min => Number.isFinite(min) ? `${zahl(min / 60, min < 600 ? 1 : 0)} h` : '–';
// Stillstand einer Störung in Minuten (laufende Störungen bis jetzt)
const stillstand = s => Math.max(0, minutenZwischen(s.daten.beginn, s.daten.ende || jetzt()));

function kennzahlen(liste, betriebMin) {
  const n = liste.length;
  const still = liste.reduce((a, s) => a + stillstand(s), 0);
  const mttr = n ? still / n : NaN;
  const mtbf = n ? Math.max(0, betriebMin - still) / n : NaN;
  const verf = betriebMin > 0 ? Math.max(0, (betriebMin - still) / betriebMin) : NaN;
  return { n, still, mttr, mtbf, verf };
}
function betriebsMinuten(von, bis, e) {
  const tage = (bis - von) / 86400000;
  return tage * (e.tage / 7) * e.stunden * 60;
}

function gruppieren(liste, schluessel) {
  const m = new Map();
  for (const s of liste) {
    const k = schluessel(s);
    const g = m.get(k) || { name: k, n: 0, still: 0 };
    g.n++; g.still += stillstand(s); m.set(k, g);
  }
  return [...m.values()];
}

// Pareto-Diagramm als SVG: Säulen absteigend, kumulierte Linie, 80-%-Grenze
function pareto(gruppen, wert, einheit) {
  const daten = gruppen.slice().sort((a, b) => wert(b) - wert(a)).slice(0, 8);
  const summe = daten.reduce((a, g) => a + wert(g), 0) || 1;
  const B = 640, H = 260, L = 44, R = 40, O = 14, U = 70;
  const breite = (B - L - R) / Math.max(1, daten.length), max = Math.max(...daten.map(wert), 1);
  let kum = 0;
  const punkte = daten.map((g, i) => { kum += wert(g); return [L + breite * (i + .5), O + (H - O - U) * (1 - kum / summe)]; });
  const kurz = t => t.length > 14 ? t.slice(0, 13) + '…' : t;
  return `<svg class="pareto-svg" viewBox="0 0 ${B} ${H}" role="img" aria-label="Pareto-Diagramm">
    <line class="achse" x1="${L}" y1="${H - U}" x2="${B - R}" y2="${H - U}"/>
    <line class="grenze" x1="${L}" x2="${B - R}" y1="${O + (H - O - U) * .2}" y2="${O + (H - O - U) * .2}"/>
    <text x="${B - R + 4}" y="${O + (H - O - U) * .2 + 3}">80 %</text>
    <text x="${B - R + 4}" y="${O + 3}">100 %</text>
    ${daten.map((g, i) => { const h = (H - O - U) * wert(g) / max; const x = L + breite * i + breite * .15;
      return `<rect class="saeule" x="${x}" y="${H - U - h}" width="${breite * .7}" height="${h}"><title>${esc(g.name)}: ${esc(einheit(wert(g)))}</title></rect>
        <text x="${x + breite * .35}" y="${H - U - h - 4}" text-anchor="middle">${esc(einheit(wert(g)))}</text>
        <text transform="translate(${x + breite * .35},${H - U + 12}) rotate(30)">${esc(kurz(g.name))}</text>`; }).join('')}
    <polyline class="linie" points="${punkte.map(p => p.join(',')).join(' ')}"/>
    ${punkte.map(p => `<circle class="punkt" cx="${p[0]}" cy="${p[1]}" r="3"/>`).join('')}
  </svg>`;
}

function ansichtAuswertung() {
  navAktiv('auswertung');
  const e = einstellung();
  const alle = W.daten.eintraege;
  const anlagenNamen = [...new Set(alle.map(s => s.daten.anlage))].sort();
  if (e.anlage && !anlagenNamen.includes(e.anlage)) { e.anlage = ''; einstSpeichern(e); }
  const { von, bis, liste } = imZeitraum(alle, e);
  const anlagenImZeitraum = e.anlage ? 1 : Math.max(1, new Set(liste.map(s => s.daten.anlage)).size);
  const betrieb = betriebsMinuten(von, bis, e);
  const k = kennzahlen(liste, betrieb * anlagenImZeitraum);
  const nachAnlage = gruppieren(liste, s => s.daten.anlage).map(g => ({ ...g, ...kennzahlen(liste.filter(s => s.daten.anlage === g.name), betrieb) }));
  const nachUrsache = gruppieren(liste, s => KAT_NAME[s.daten.kategorie] || 'Sonstiges');
  const offen = alle.filter(s => !s.daten.ende);

  // Aussage zur größten Ursache
  const top = nachUrsache.slice().sort((a, b) => b.still - a.still);
  const anteil = top.length ? top[0].still / (k.still || 1) : 0;
  const haeufig = [...gruppieren(liste, s => s.daten.anlage + ' · ' + (s.daten.ursache || s.daten.beschreibung))].filter(g => g.n >= 3).sort((a, b) => b.n - a.n)[0];

  $('#inhalt').innerHTML = `
    <div class="leiste-aktionen">
      <div class="filter">
        <select id="fZeit" aria-label="Zeitraum">${ZEITRAEUME.map(z => `<option value="${z[0]}" ${z[0] === e.zeitraum ? 'selected' : ''}>${z[1]}</option>`).join('')}</select>
        <select id="fAnlage" aria-label="Anlage"><option value="">Alle Anlagen</option>${anlagenNamen.map(n => `<option ${n === e.anlage ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      </div>
      <button class="btn btn-linie" id="csv">CSV exportieren</button>
    </div>
    ${offen.length ? `<div class="hinweis-box rot abschnitt" style="margin:0 0 18px">${offen.length} Störung${offen.length > 1 ? 'en laufen' : ' läuft'} gerade: ${offen.map(s => `<b>${esc(s.daten.anlage)}</b> seit ${dauerText(stillstand(s))}`).join(', ')}. <a class="link" href="#liste">Zur Liste</a></div>` : ''}
    <div class="kpis">
      <div class="kpi signal"><b>${k.n}</b><span>Störungen</span><small>${dauerText(k.still)} Stillstand</small></div>
      <div class="kpi"><b>${dauerText(k.mttr)}</b><span>MTTR</span><small>mittlere Reparaturdauer</small></div>
      <div class="kpi"><b>${stundenText(k.mtbf)}</b><span>MTBF</span><small>Betriebsstunden zwischen Ausfällen</small></div>
      <div class="kpi ${k.verf >= .95 ? 'ok' : k.verf >= .9 ? 'bald' : 'gesperrt'}"><b>${Number.isFinite(k.verf) ? zahl(k.verf * 100) + ' %' : '–'}</b><span>Verfügbarkeit</span><small>bei ${e.stunden} h × ${e.tage} Tagen pro Woche</small></div>
    </div>
    ${top.length ? `<div class="hinweis-box ${anteil >= .4 ? 'warn' : ''}" style="margin-bottom:18px"><b>${esc(top[0].name)}</b> verursacht ${zahl(anteil * 100, 0)} % der Stillstandszeit.${haeufig ? ` Wiederholt aufgetreten: <b>${esc(haeufig.name)}</b> (${haeufig.n}-mal). Hier lohnt eine Ursachenanalyse oder ein fester Wartungspunkt.` : ''}</div>` : ''}
    <div class="raster-2">
      <div class="karte"><div class="karte-kopf"><h3>Pareto nach Ursache</h3><span class="meta">Stillstand</span></div>
        <div class="karte-inhalt">${nachUrsache.length ? pareto(nachUrsache, g => g.still, v => dauerText(v)) : '<p class="leer-hinweis">Keine Störungen im Zeitraum</p>'}</div></div>
      <div class="karte"><div class="karte-kopf"><h3>Pareto nach Anlage</h3><span class="meta">Anzahl</span></div>
        <div class="karte-inhalt">${nachAnlage.length ? pareto(nachAnlage, g => g.n, v => String(v)) : '<p class="leer-hinweis">Keine Störungen im Zeitraum</p>'}</div></div>
    </div>
    <div class="karte abschnitt"><div class="karte-kopf"><h3>Kennzahlen je Anlage</h3><span class="meta">${von.toLocaleDateString('de-DE')} bis ${bis.toLocaleDateString('de-DE')}</span></div>
      <div class="tabelle-huelle"><table class="tabelle">
        <thead><tr><th>Anlage</th><th>Störungen</th><th>Stillstand</th><th>MTTR</th><th>MTBF</th><th>Verfügbarkeit</th></tr></thead>
        <tbody>${nachAnlage.sort((a, b) => b.still - a.still).map(g => `<tr class="klickbar" data-anlage="${esc(g.name)}"><td><b>${esc(g.name)}</b></td><td class="zahl">${g.n}</td><td class="zahl">${dauerText(g.still)}</td><td class="zahl">${dauerText(g.mttr)}</td><td class="zahl">${stundenText(g.mtbf)}</td>
          <td class="zahl bewertung ${g.verf >= .95 ? 'gut' : g.verf < .9 ? 'schlecht' : ''}">${zahl(g.verf * 100)} %</td></tr>`).join('') || '<tr><td colspan="6" class="leer-hinweis">Keine Störungen im Zeitraum</td></tr>'}</tbody>
      </table></div></div>
    <details class="karte abschnitt"><summary class="karte-kopf" style="cursor:pointer"><h3>Betriebszeit einstellen</h3><span class="meta">${e.stunden} h pro Tag, ${e.tage} Tage pro Woche</span></summary>
      <div class="karte-inhalt"><form class="formular" id="fBetrieb"><div class="zwei">
        <label>Betriebsstunden pro Tag<input name="stunden" type="number" min="1" max="24" step="0.5" value="${e.stunden}"></label>
        <label>Arbeitstage pro Woche<input name="tage" type="number" min="1" max="7" step="1" value="${e.tage}"></label></div>
        <p class="meta">Daraus wird die geplante Betriebszeit je Anlage berechnet. Beispiel: Zweischichtbetrieb von Montag bis Freitag = 16 h × 5 Tage.</p>
        <div><button class="btn btn-primaer">Übernehmen</button></div></form></div></details>`;

  $('#fZeit').onchange = ev => { einstSpeichern({ ...einstellung(), zeitraum: Number(ev.target.value) }); route(); };
  $('#fAnlage').onchange = ev => { einstSpeichern({ ...einstellung(), anlage: ev.target.value }); route(); };
  $$('[data-anlage]').forEach(tr => tr.onclick = () => { einstSpeichern({ ...einstellung(), anlage: tr.dataset.anlage }); route(); });
  $('#fBetrieb').onsubmit = ev => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    const st = Math.min(24, Math.max(1, Number(f.get('stunden')) || 16)), tg = Math.min(7, Math.max(1, Math.round(Number(f.get('tage')) || 5)));
    einstSpeichern({ ...einstellung(), stunden: st, tage: tg }); toast('Betriebszeit übernommen'); route();
  };
  $('#csv').onclick = () => csvExport(liste);
}

function csvExport(liste) {
  const zelle = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const zeilen = [['Nr', 'Anlage', 'Kategorie', 'Beginn', 'Ende', 'Stillstand (min)', 'Beschreibung', 'Ursache', 'Maßnahme', 'Gemeldet von']]
    .concat(liste.map(s => [s.id, s.daten.anlage, KAT_NAME[s.daten.kategorie] || '', s.daten.beginn.replace('T', ' '), (s.daten.ende || '').replace('T', ' '),
      Math.round(stillstand(s)), s.daten.beschreibung, s.daten.ursache, s.daten.massnahme, s.von]));
  const blob = new Blob(['﻿' + zeilen.map(z => z.map(zelle).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `stoerungen-${WZ.heute()}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- Liste ----------
function ansichtListe() {
  navAktiv('liste');
  const q = (sessionStorage.getItem('md-stoerung-suche') || '').toLowerCase();
  const liste = W.daten.eintraege.slice().sort((a, b) => (a.daten.ende ? 1 : 0) - (b.daten.ende ? 1 : 0) || b.daten.beginn.localeCompare(a.daten.beginn))
    .filter(s => !q || [s.daten.anlage, s.daten.beschreibung, s.daten.ursache, s.daten.massnahme, KAT_NAME[s.daten.kategorie]].join(' ').toLowerCase().includes(q));
  $('#inhalt').innerHTML = `
    <div class="leiste-aktionen"><div class="filter"><input id="suche" type="search" placeholder="Anlage, Ursache oder Maßnahme suchen …" value="${esc(q)}"></div>
      ${W.darf() ? '<a class="btn btn-primaer" href="#neu">+ Störung erfassen</a>' : ''}</div>
    <div class="karte"><div class="tabelle-huelle"><table class="tabelle mobil-karten">
      <thead><tr><th>Beginn</th><th>Anlage</th><th>Ursache</th><th>Dauer</th><th>Status</th></tr></thead>
      <tbody>${liste.map(s => `<tr class="klickbar" data-id="${s.id}">
        <td class="zahl">${zeit(s.daten.beginn)}</td>
        <td><b>${esc(s.daten.anlage)}</b><span class="meta">${esc(s.daten.beschreibung)}</span></td>
        <td>${esc(KAT_NAME[s.daten.kategorie] || '')}<span class="meta">${esc(s.daten.ursache || '')}</span></td>
        <td class="zahl">${dauerText(stillstand(s))}</td>
        <td>${s.daten.ende ? '<span class="status ok">Behoben</span>' : '<span class="status rot">Läuft</span>'}</td></tr>`).join('') || '<tr><td colspan="5" class="leer-hinweis">Keine Störungen gefunden</td></tr>'}</tbody>
    </table></div></div>`;
  $('#suche').oninput = ev => { sessionStorage.setItem('md-stoerung-suche', ev.target.value); const p = ev.target.selectionStart; ansichtListe(); const s = $('#suche'); s.focus(); s.setSelectionRange(p, p); };
  $$('[data-id]').forEach(tr => tr.onclick = () => { location.hash = 'stoerung=' + tr.dataset.id; });
}

// ---------- Formular (neu und bearbeiten) ----------
function ansichtFormular(id) {
  navAktiv(id ? '' : 'neu');
  if (!W.darf()) { $('#inhalt').innerHTML = '<p class="meta">Zum Erfassen fehlt dir das Recht „Störungen melden“.</p>'; return; }
  const s = id ? W.eintrag(id) : null;
  if (id && !s) { $('#inhalt').innerHTML = '<p>Störung nicht gefunden.</p>'; return; }
  const d = s ? s.daten : { anlage: '', kategorie: '', beschreibung: '', ursache: '', massnahme: '', beginn: jetzt(), ende: '' };
  $('#inhalt').innerHTML = `
    <p><a class="link" href="${s ? '#stoerung=' + s.id : '#liste'}">← Zurück</a></p>
    <div class="karte"><div class="karte-kopf"><h2>${s ? 'Störung bearbeiten' : 'Störung erfassen'}</h2></div>
    <form class="karte-inhalt formular" id="fS">
      <div class="zwei">
        <label>Anlage<input name="anlage" list="anlagenListe" required maxlength="120" value="${esc(d.anlage)}" placeholder="z. B. Förderband 1"></label>
        <label>Ursachengruppe<select name="kategorie" required><option value="">Bitte wählen</option>${KATEGORIEN.map(k => `<option value="${k[0]}" ${k[0] === d.kategorie ? 'selected' : ''}>${k[1]}${k[2] ? ' (' + k[2] + ')' : ''}</option>`).join('')}</select></label>
      </div>
      ${anlagenListe('anlagenListe', W.daten.anlagen)}
      <label>Was ist passiert?<textarea name="beschreibung" required maxlength="1000" placeholder="z. B. Band stoppt, Lichtschranke meldet dauerhaft belegt">${esc(d.beschreibung)}</textarea></label>
      <div class="zwei">
        <label>Beginn des Stillstands<input name="beginn" type="datetime-local" required value="${esc(d.beginn)}"></label>
        <label>Ende (leer lassen, solange die Anlage steht)<input name="ende" type="datetime-local" value="${esc(d.ende || '')}"></label>
      </div>
      <div class="zwei">
        <label>Ursache<input name="ursache" maxlength="300" value="${esc(d.ursache)}" placeholder="z. B. Reflektor verschmutzt"></label>
        <label>Maßnahme<input name="massnahme" maxlength="300" value="${esc(d.massnahme)}" placeholder="z. B. Reflektor gereinigt"></label>
      </div>
      <p class="fehler" id="fFehler" hidden></p>
      <div class="zeile"><button class="btn btn-primaer" type="submit">${s ? 'Speichern' : 'Störung speichern'}</button>
        ${!s ? '<button class="btn btn-linie" type="button" id="jetztEnde">Schon behoben, Ende = jetzt</button>' : ''}</div>
    </form></div>`;
  const form = $('#fS');
  if ($('#jetztEnde')) $('#jetztEnde').onclick = () => { form.ende.value = jetzt(); };
  form.onsubmit = ev => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(form));
    if (f.ende && f.ende < f.beginn) { $('#fFehler').textContent = 'Das Ende liegt vor dem Beginn.'; $('#fFehler').hidden = false; return; }
    const daten = { anlage: f.anlage.trim(), kategorie: f.kategorie, beschreibung: f.beschreibung.trim(), ursache: f.ursache.trim(), massnahme: f.massnahme.trim(), beginn: f.beginn, ende: f.ende || '' };
    W.ausfuehren(() => s ? W.aendern(s.id, daten) : W.neu(daten), s ? 'Gespeichert' : 'Störung erfasst', s ? '#stoerung=' + s.id : '#liste');
  };
}

function ansichtDetail(id) {
  navAktiv('liste');
  const s = W.eintrag(id);
  if (!s) { $('#inhalt').innerHTML = '<p>Störung nicht gefunden.</p><a class="link" href="#liste">← Zur Liste</a>'; return; }
  const d = s.daten;
  $('#inhalt').innerHTML = `
    <p><a class="link" href="#liste">← Zur Liste</a></p>
    <div class="karte"><div class="karte-kopf"><h2>${esc(d.anlage)}</h2>${d.ende ? '<span class="status ok">Behoben</span>' : '<span class="status rot">Läuft</span>'}</div>
      <div class="karte-inhalt"><dl class="daten">
        <div><dt>Störung</dt><dd>${esc(d.beschreibung)}</dd></div>
        <div><dt>Ursachengruppe</dt><dd>${esc(KAT_NAME[d.kategorie] || '')}</dd></div>
        <div><dt>Ursache</dt><dd>${esc(d.ursache || '–')}</dd></div>
        <div><dt>Maßnahme</dt><dd>${esc(d.massnahme || '–')}</dd></div>
        <div><dt>Beginn</dt><dd>${zeit(d.beginn)}</dd></div>
        <div><dt>Ende</dt><dd>${d.ende ? zeit(d.ende) : 'Anlage steht noch'}</dd></div>
        <div><dt>Stillstand</dt><dd>${dauerText(stillstand(s))}</dd></div>
        <div><dt>Erfasst von</dt><dd>${esc(s.von)}, ${zeit(s.erstellt)}</dd></div>
      </dl>
      ${W.darf() ? `<div class="zeile abschnitt">
        ${!d.ende ? '<button class="btn btn-primaer" id="beenden">Störung beheben</button>' : ''}
        <a class="btn btn-linie" href="#bearbeiten=${s.id}">Bearbeiten</a>
        ${W.darf('loeschen') ? '<button class="btn btn-linie" id="loeschen">Löschen</button>' : ''}</div>` : ''}
      <div id="formBereich"></div></div></div>`;
  if ($('#beenden')) $('#beenden').onclick = () => {
    $('#formBereich').innerHTML = `<form class="formular abschnitt" id="fB">
      <div class="zwei"><label>Ursache<input name="ursache" maxlength="300" value="${esc(d.ursache)}" required></label>
      <label>Maßnahme<input name="massnahme" maxlength="300" value="${esc(d.massnahme)}" required></label></div>
      <label>Ende<input name="ende" type="datetime-local" value="${jetzt()}" required></label>
      <div><button class="btn btn-primaer">Als behoben speichern</button></div></form>`;
    $('#fB').onsubmit = ev => {
      ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
      if (f.ende < d.beginn) { toast('Das Ende liegt vor dem Beginn', true); return; }
      W.ausfuehren(() => W.aendern(s.id, { ...d, ursache: f.ursache.trim(), massnahme: f.massnahme.trim(), ende: f.ende }), 'Störung behoben');
    };
  };
  if ($('#loeschen')) $('#loeschen').onclick = () => {
    $('#formBereich').innerHTML = `<div class="hinweis-box rot abschnitt">Diese Störung wirklich löschen? Sie fehlt danach in der Auswertung.
      <div class="zeile" style="margin-top:10px"><button class="btn btn-rot" id="ja">Ja, löschen</button><button class="btn btn-linie" id="nein">Abbrechen</button></div></div>`;
    $('#nein').onclick = () => { $('#formBereich').innerHTML = ''; };
    $('#ja').onclick = () => W.ausfuehren(() => W.loeschen(s.id), 'Gelöscht', '#liste');
  };
}

// ---------- OEE ----------
function ansichtOee() {
  navAktiv('oee');
  const anlagen = [...new Set(W.daten.eintraege.map(s => s.daten.anlage))].sort();
  $('#inhalt').innerHTML = `
    <div class="raster-2">
      <div class="karte"><div class="karte-kopf"><h2>OEE berechnen</h2><span class="meta">eine Schicht oder ein Tag</span></div>
        <form class="karte-inhalt formular" id="fO">
          <div class="zwei">
            <label>Geplante Produktionszeit (min)<input name="plan" type="number" min="1" step="1" value="480"><span class="hilfe">Schicht ohne geplante Pausen</span></label>
            <label>Stillstand durch Störungen (min)<input name="still" type="number" min="0" step="1" value="45"></label>
          </div>
          <div class="zeile"><select id="oeeAnlage" aria-label="Anlage"><option value="">Stillstand aus erfassten Störungen übernehmen …</option>${anlagen.map(a => `<option>${esc(a)}</option>`).join('')}</select>
            <input id="oeeTag" type="date" value="${WZ.heute()}" aria-label="Tag" style="min-height:44px;padding:9px 12px;border:1px solid var(--linie);background:var(--flaeche);color:var(--tinte);font:1rem var(--schrift)"></div>
          <div class="zwei">
            <label>Ideale Taktzeit (s pro Stück)<input name="takt" type="number" min="0.1" step="0.1" value="12"></label>
            <label>Produzierte Stückzahl<input name="stueck" type="number" min="0" step="1" value="1950"></label>
          </div>
          <label>Davon Gutteile<input name="gut" type="number" min="0" step="1" value="1890"></label>
        </form></div>
      <div id="oeeErgebnis"></div>
    </div>`;
  const form = $('#fO');
  const rechnen = () => {
    const f = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, Number(v)]));
    const laufzeit = Math.max(0, f.plan - f.still);
    const V = f.plan > 0 ? laufzeit / f.plan : 0;
    const L = laufzeit > 0 ? Math.min(1.2, (f.stueck * f.takt / 60) / laufzeit) : 0;
    const Q = f.stueck > 0 ? Math.min(1, f.gut / f.stueck) : 0;
    const oee = V * Math.min(L, 1) * Q;
    const fehler = [];
    if (f.gut > f.stueck) fehler.push('Es gibt mehr Gutteile als produzierte Teile.');
    if (L > 1) fehler.push('Die Leistung liegt über 100 %. Die ideale Taktzeit ist wahrscheinlich zu lang angegeben.');
    const verlust = [['Verfügbarkeit', f.plan * (1 - V)], ['Leistung', laufzeit * (1 - Math.min(L, 1))], ['Qualität', laufzeit * Math.min(L, 1) * (1 - Q)]];
    const groesster = verlust.slice().sort((a, b) => b[1] - a[1])[0];
    const bal = (name, w, info) => `<div class="balken-zeile"><span class="name">${name}</span><div class="balken-spur"><div class="balken-wert ${w >= .85 ? '' : 'grau'}" style="width:${Math.min(100, w * 100)}%"></div></div><span class="zahl">${zahl(w * 100)} %</span></div><p class="meta" style="margin:-4px 0 6px">${info}</p>`;
    $('#oeeErgebnis').innerHTML = `
      <div class="karte"><div class="karte-kopf"><h3>Ergebnis</h3><span class="status ${oee >= .85 ? 'ok' : oee >= .6 ? 'warn' : 'rot'}">${oee >= .85 ? 'Weltklasse' : oee >= .6 ? 'Üblich' : 'Viel Potenzial'}</span></div>
        <div class="karte-inhalt">
          <div class="kpis" style="grid-template-columns:1fr"><div class="kpi ${oee >= .85 ? 'ok' : oee >= .6 ? 'bald' : 'gesperrt'}"><b>${zahl(oee * 100)} %</b><span>OEE</span><small>Gesamtanlageneffektivität = V × L × Q</small></div></div>
          <div class="balken">
            ${bal('Verfügbarkeit', V, `${zahl(laufzeit, 0)} von ${zahl(f.plan, 0)} min gelaufen`)}
            ${bal('Leistung', Math.min(L, 1), `${zahl(f.stueck * f.takt / 60, 0)} min ideale Fertigungszeit für ${zahl(f.stueck, 0)} Stück`)}
            ${bal('Qualität', Q, `${zahl(f.stueck - f.gut, 0)} Ausschuss- oder Nacharbeitsteile`)}
          </div>
          ${fehler.map(t => `<p class="fehler">${t}</p>`).join('')}
          <div class="hinweis-box abschnitt">Größter Verlust: <b>${groesster[0]}</b> mit rund ${zahl(groesster[1], 0)} min. Richtwerte: OEE ab 85 % gilt als Weltklasse, 60 % ist in vielen Betrieben üblich.</div>
        </div></div>`;
  };
  form.oninput = rechnen;
  const uebernehmen = () => {
    const a = $('#oeeAnlage').value, tag = $('#oeeTag').value;
    if (!a || !tag) return;
    const start = new Date(tag + 'T00:00'), ende = new Date(start.getTime() + 86400000);
    let min = 0;
    for (const s of W.daten.eintraege.filter(x => x.daten.anlage === a)) {
      const b = Math.max(start, new Date(s.daten.beginn)), en = Math.min(ende, new Date(s.daten.ende || jetzt()));
      if (en > b) min += (en - b) / 60000;
    }
    form.still.value = Math.round(min);
    toast(`${Math.round(min)} min Stillstand von ${a} am ${datum(tag)} übernommen`);
    rechnen();
  };
  $('#oeeAnlage').onchange = uebernehmen; $('#oeeTag').onchange = uebernehmen;
  rechnen();
}

// ---------- Routing ----------
function route() {
  if (!W.modus) {
    navAktiv('');
    W.startseite(`<p class="kennung">Modul WZ-06</p><h2>Störungen auswerten statt nur abhaken</h2>
      <p>Jede Störung mit Beginn, Ende und Ursache erfassen. Die Kennzahlen rechnen sich automatisch: Wo steht die Anlage am längsten, was passiert immer wieder, wie verfügbar ist die Linie?</p>
      <ul><li>MTBF, MTTR und Verfügbarkeit je Anlage</li><li>Pareto nach Ursache und Anlage mit 80-%-Linie</li><li>Wiederkehrende Fehler werden erkannt</li><li>OEE-Rechner mit Übernahme der Stillstände</li><li>CSV-Export für Excel</li></ul>`);
    return;
  }
  const h = decodeURIComponent(location.hash.slice(1));
  if (h === 'liste') ansichtListe();
  else if (h === 'neu') ansichtFormular(null);
  else if (h === 'oee') ansichtOee();
  else if (h.startsWith('stoerung=')) ansichtDetail(h.slice(9));
  else if (h.startsWith('bearbeiten=')) ansichtFormular(h.slice(11));
  else ansichtAuswertung();
  window.scrollTo(0, 0);
}
W.start();
