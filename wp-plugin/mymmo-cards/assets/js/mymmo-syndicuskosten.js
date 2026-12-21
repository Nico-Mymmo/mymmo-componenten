/**
 * De syndicuskosten-vergelijker op de pagina: drie stappen, dan het resultaat.
 *
 * De server zette de drie stappen en de prijzen (data-attributen op het blok,
 * zie class-syndicuskosten.php); dit script toont een stap per keer, rekent,
 * vult de tegels van het resultaat en toont de uitkomst die past. Er staat hier
 * geen enkele prijs.
 *
 * Wat Syndicoach per jaar kost (de offerte, 2026-12): het beheer per maand
 * voor het hele gebouw, plus de licentie van OpenVME per appartement per maand,
 * die de VME ook bij Syndicoach betaalt. De opstart is eenmalig en staat apart.
 *
 * De keuze:
 *   - "Ik weet het niet"                          -> onbekend
 *   - meer appartementen dan Syndicoach beheert   -> groot
 *   - het beheer uit handen geven                 -> syndicoach
 *   - jaarkost hoger dan wat Syndicoach per jaar kost -> syndicoach
 *   - anders                                      -> openvme
 *
 * Bedragen in centen, zodat er geen 266,999999 op het scherm komt.
 * Geen beweging: een stap en het resultaat staan er meteen.
 */

(function () {
  'use strict';

  /** Een bedrag in hele euro, met een punt voor de duizendtallen: €1.600. */
  function euro(cent) {
    var tekst = String(Math.round(cent / 100));
    return '€' + tekst.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function getal(waarde, terugval) {
    var g = parseFloat(waarde);
    return isNaN(g) ? terugval : g;
  }

  /**
   * Een bedrag zoals een Belg het typt: 1600, 1.600, 1600,50, € 1 600.
   * Geeft null als er geen bedrag in staat.
   */
  function leesBedrag(ruw) {
    var s = String(ruw || '').replace(/[€\s]/g, '');
    if (s === '') {
      return null;
    }
    if (s.indexOf(',') !== -1) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      s = s.replace(/\./g, '');
    }
    if (!/^\d+(\.\d+)?$/.test(s)) {
      return null;
    }
    var g = parseFloat(s);
    return isNaN(g) || g < 0 ? null : Math.round(g * 100);
  }

  function start(blok) {
    if (blok.getAttribute('data-mymmo-sk-klaar')) {
      return;
    }
    blok.setAttribute('data-mymmo-sk-klaar', '1');

    function d(naam, terugval) {
      return getal(blok.getAttribute('data-' + naam), terugval);
    }
    function c(naam, terugval) {
      return Math.round(d(naam, terugval) * 100);
    }

    var p = {
      min: d('min', 2),
      max: d('max', 25),
      scMaand: c('sc-maand', 133),
      scOpstart: c('sc-opstart', 960),
      scLicentie: blok.getAttribute('data-sc-licentie') !== '0',
      ovKavel: c('openvme-kavel', 4),
      ovVast: c('openvme-vast', 9),
      kleinTot: d('klein-tot', 6),
      kleinMin: c('klein-min', 150),
      kleinMax: c('klein-max', 300),
      middenTot: d('midden-tot', 15),
      middenMin: c('midden-min', 18),
      middenMax: c('midden-max', 28),
      grootMin: c('groot-min', 13),
      grootMax: c('groot-max', 24)
    };

    // Het aantal loopt tot max + 1: dat is "meer dan max".
    var aantal = Math.max(p.min, Math.min(p.max, d('kavels', 6)));
    var wil = '';
    var per = 'gebouw';
    var stapNu = 1;

    function een(sel) {
      return blok.querySelector(sel);
    }

    var vorm = een('[data-sk="vragen"]');
    var resultaat = een('[data-sk="resultaat"]');
    var stappen = blok.querySelectorAll('.mymmo-sk-stap[data-stap]');
    var aantalVeld = een('[data-sk="aantal"]');
    var bedragVeld = een('[data-sk="bedrag"]');
    var fout = een('[data-sk="fout"]');
    var stapNr = een('[data-sk="stapnr"]');
    var strepen = blok.querySelectorAll('.mymmo-sk-streep');
    var blokken = blok.querySelectorAll('[data-stapblok]');
    var opties = blok.querySelectorAll('[data-wil]');
    var schakels = blok.querySelectorAll('[data-per]');
    var uitkomsten = blok.querySelectorAll('[data-uitkomst]');

    if (!vorm || !resultaat || !bedragVeld) {
      return;
    }

    /* ── De stappen ──────────────────────────────────────────────────────── */

    /** Toon stap n (1 tot 3), en zet de focus op de vraag. */
    function naar(n, focus) {
      stapNu = n;
      for (var i = 0; i < blokken.length; i++) {
        blokken[i].hidden = parseInt(blokken[i].getAttribute('data-stapblok'), 10) !== n;
      }
      for (var j = 0; j < strepen.length; j++) {
        strepen[j].classList.toggle('is-af', j < n);
      }
      if (stapNr) {
        stapNr.textContent = 'Stap ' + n + ' van 3';
      }
      if (focus) {
        var vraag = een('[data-stapblok="' + n + '"] .mymmo-sk-vraagtitel');
        if (n === 3) {
          bedragVeld.focus();
        } else if (vraag) {
          vraag.focus();
        }
      }
    }

    function toonAantal() {
      var meer = aantal > p.max;
      aantalVeld.textContent = meer ? 'meer dan ' + p.max : String(aantal);
      for (var i = 0; i < stappen.length; i++) {
        var stap = parseInt(stappen[i].getAttribute('data-stap'), 10);
        stappen[i].disabled = stap < 0 ? aantal <= p.min : meer;
      }
    }

    function zetPer(waarde) {
      per = waarde;
      for (var i = 0; i < schakels.length; i++) {
        schakels[i].setAttribute('aria-pressed', schakels[i].getAttribute('data-per') === per ? 'true' : 'false');
      }
      bedragVeld.setAttribute('placeholder', per === 'appartement' ? 'bijvoorbeeld 400' : 'bijvoorbeeld 2.400');
    }

    /* ── De rekensom ─────────────────────────────────────────────────────── */

    /** De marktband per appartement per jaar, in centen. */
    function band(n) {
      if (n <= p.kleinTot) {
        return [Math.round(p.kleinMin * 12 / n), Math.round(p.kleinMax * 12 / n)];
      }
      if (n <= p.middenTot) {
        return [p.middenMin * 12, p.middenMax * 12];
      }
      return [p.grootMin * 12, p.grootMax * 12];
    }

    function syndicoach(n) {
      return p.scMaand * 12 + (p.scLicentie ? n * p.ovKavel * 12 : 0);
    }

    function openvme(n) {
      return n * p.ovKavel * 12 + p.ovVast * 12;
    }

    function marktZin(n, perApp) {
      var b = band(n);
      var zin = 'Professionele syndici vragen voor ' + (n > p.max ? 'meer dan ' + p.max : n) + ' appartementen gewoonlijk '
        + euro(b[0]) + ' tot ' + euro(b[1]) + ' per appartement per jaar.';
      if (perApp === null) {
        return zin;
      }
      if (perApp > b[1]) {
        return zin + ' Jullie betalen meer.';
      }
      if (perApp < b[0]) {
        return zin + ' Jullie betalen minder.';
      }
      return zin + ' Jullie zitten daartussen.';
    }

    /* ── Het resultaat schrijven ─────────────────────────────────────────── */

    function zet(naam, tekst) {
      var veld = een('[data-sk="' + naam + '"]');
      if (veld) {
        veld.textContent = tekst || '';
      }
    }

    function rij(naam, tekst) {
      zet(naam, tekst);
      var r = een('[data-sk-rij="' + naam + '"]');
      if (r) {
        r.hidden = !tekst;
      }
    }

    /**
     * Een tegel: het bedrag per jaar, een zin eronder, en een badge als dit de
     * beste keuze is. Zonder bedrag verdwijnt de tegel.
     */
    function tegel(naam, bedrag, tekst, winnaar) {
      var t = een('[data-tegel="' + naam + '"]');
      if (!t) {
        return;
      }
      t.hidden = bedrag === false;
      t.classList.toggle('is-winnaar', !!winnaar);
      zet(naam + '-bedrag', bedrag === false ? '' : bedrag);
      zet(naam + '-tekst', tekst);
      var badge = een('[data-sk="' + naam + '-badge"]');
      if (badge) {
        badge.textContent = winnaar ? 'Past het best' : '';
        badge.hidden = !winnaar;
      }
    }

    function perJaar(cent) {
      return euro(cent) + ' per jaar';
    }

    /** Toon de uitkomst van deze soort, verberg de andere. */
    function kies(soort) {
      for (var i = 0; i < uitkomsten.length; i++) {
        uitkomsten[i].hidden = uitkomsten[i].getAttribute('data-uitkomst') !== soort;
      }
    }

    /** De uitkomst naar een formulier op de pagina, en naar de statistieken. */
    function deel(soort, zin) {
      var velden = document.querySelectorAll('.mymmo-syndicuskosten-veld input, .mymmo-syndicuskosten-veld textarea, input[name="mymmo-syndicuskosten"], textarea[name="mymmo-syndicuskosten"]');
      for (var i = 0; i < velden.length; i++) {
        velden[i].value = zin;
      }
      if (window.dataLayer && typeof window.dataLayer.push === 'function') {
        window.dataLayer.push({ event: 'mymmo_syndicuskosten', mymmo_uitkomst: soort });
      }
      if (typeof window.CustomEvent === 'function') {
        document.dispatchEvent(new window.CustomEvent('mymmo:syndicuskosten', { detail: { uitkomst: soort, samenvatting: zin } }));
      }
    }

    function toonResultaat(soort, samenvatting) {
      kies(soort);
      deel(soort, samenvatting);
      vorm.hidden = true;
      resultaat.hidden = false;
      // focus() brengt het resultaat in beeld, zonder beweging.
      resultaat.focus();
    }

    function vergelijk(onbekend) {
      var n = aantal;
      var groot = n > p.max;
      var bedrag = onbekend ? null : leesBedrag(bedragVeld.value);

      if (!onbekend && bedrag === null) {
        fout.hidden = false;
        bedragVeld.setAttribute('aria-invalid', 'true');
        bedragVeld.focus();
        return;
      }
      fout.hidden = true;
      bedragVeld.removeAttribute('aria-invalid');

      var jaar = null;
      var perApp = null;
      if (bedrag !== null) {
        if (groot) {
          jaar = per === 'appartement' ? null : bedrag;
          perApp = per === 'appartement' ? bedrag : null;
        } else {
          jaar = per === 'appartement' ? bedrag * n : bedrag;
          perApp = Math.round(jaar / n);
        }
      }

      var sc = syndicoach(Math.min(n, p.max));
      var ov = openvme(n);
      var nAls = groot ? 'meer dan ' + p.max : String(n);
      var scTekst = euro(Math.round(sc / n)) + ' per appartement. Het beheer kost ' + euro(p.scMaand) + ' per maand voor het hele gebouw'
        + (p.scLicentie ? ', plus de licentie van OpenVME: ' + euro(p.ovKavel) + ' per appartement per maand.' : '.');
      var ovTekst = (groot ? '' : euro(Math.round(ov / n)) + ' per appartement. ')
        + euro(p.ovKavel) + ' per appartement per maand, plus ' + euro(p.ovVast) + ' per maand voor het gebouw. Jullie beheren zelf.';
      var opstart = 'Syndicoach vraagt bij de start eenmalig ' + euro(p.scOpstart) + ' voor het hele gebouw. Dat zit niet in de prijs per jaar.';

      if (onbekend) {
        zet('kop', 'Je weet niet wat jullie nu betalen. Dat zoeken wij voor je uit.');
        tegel('nu', 'Onbekend', 'Staat in jullie contract of in de laatste jaarafrekening.', false);
        tegel('syndicoach', groot ? false : perJaar(sc), scTekst, false);
        tegel('openvme', perJaar(ov), ovTekst, false);
        rij('opstart', groot ? '' : opstart);
        rij('markt', marktZin(n, null));
        toonResultaat('onbekend', 'Bedrag onbekend, ' + nAls + ' appartementen');
        return;
      }

      if (groot) {
        zet('kop', 'Syndicoach beheert gebouwen tot ' + p.max + ' appartementen. Zelf beheren met OpenVME kan wel.');
        tegel('nu', perApp !== null ? euro(perApp) : perJaar(jaar), perApp !== null ? 'per appartement per jaar' : 'voor het hele gebouw', false);
        tegel('syndicoach', false, '', false);
        tegel('openvme', euro(p.ovKavel * 12), 'per appartement per jaar, plus ' + perJaar(p.ovVast * 12) + ' voor het gebouw. Jullie beheren zelf.', true);
        rij('opstart', '');
        rij('markt', marktZin(n, perApp));
        toonResultaat('groot', 'Meer dan ' + p.max + ' appartementen, betaalt '
          + (perApp !== null ? euro(perApp) + ' per appartement' : euro(jaar) + ' voor het gebouw') + ' per jaar');
        return;
      }

      var soort = (wil === 'overnemen' || jaar > sc) ? 'syndicoach' : 'openvme';
      var nieuw = soort === 'syndicoach' ? sc : ov;
      var verschil = jaar - nieuw;
      var met = soort === 'syndicoach' ? 'Met Syndicoach' : 'Als jullie zelf beheren met OpenVME,';
      var naam = soort === 'syndicoach' ? 'Syndicoach' : 'Zelf beheren met OpenVME';

      if (verschil >= 100) {
        zet('kop', met + ' betalen jullie ' + euro(verschil) + ' per jaar minder dan nu.');
      } else if (jaar === 0) {
        zet('kop', 'Jullie betalen nu niets aan een syndicus. ' + naam + ' kost ' + perJaar(nieuw) + '.');
      } else if (verschil > -100) {
        zet('kop', met + ' betalen jullie evenveel als nu.');
      } else {
        zet('kop', naam + ' kost ' + euro(-verschil) + ' per jaar meer dan nu.'
          + (soort === 'syndicoach' ? ' Daarvoor neemt een erkende syndicus het beheer over.' : ''));
      }

      tegel('nu', perJaar(jaar), jaar === 0 ? 'Geen syndicus die jullie betalen.' : euro(perApp) + ' per appartement, voor ' + n + ' appartementen.', false);
      tegel('syndicoach', perJaar(sc), scTekst, soort === 'syndicoach');
      tegel('openvme', perJaar(ov), ovTekst, soort === 'openvme');
      rij('opstart', opstart);
      rij('markt', marktZin(n, jaar === 0 ? null : perApp));

      toonResultaat(soort, n + ' appartementen, betaalt nu ' + euro(jaar) + ' per jaar (' + euro(perApp) + ' per appartement), '
        + (wil === 'overnemen' ? 'wil het beheer uit handen geven' : 'wil zelf beheren') + ', uitkomst: '
        + (soort === 'syndicoach' ? 'Syndicoach (' + perJaar(sc) + ')' : 'OpenVME (' + perJaar(ov) + ')'));
    }

    /* ── Knoppen ─────────────────────────────────────────────────────────── */

    for (var i = 0; i < stappen.length; i++) {
      stappen[i].addEventListener('click', function (e) {
        var stap = parseInt(e.currentTarget.getAttribute('data-stap'), 10) || 0;
        aantal = Math.min(p.max + 1, Math.max(p.min, aantal + stap));
        toonAantal();
        // Een knop die net uitgeschakeld werd, verliest de focus: zet ze op
        // de andere, zoals bij de kostencalculator.
        if (e.currentTarget.disabled) {
          for (var j = 0; j < stappen.length; j++) {
            if (!stappen[j].disabled) {
              stappen[j].focus();
              break;
            }
          }
        }
      });
    }

    var naarKnoppen = blok.querySelectorAll('[data-naar]');
    for (var k = 0; k < naarKnoppen.length; k++) {
      naarKnoppen[k].addEventListener('click', function (e) {
        naar(parseInt(e.currentTarget.getAttribute('data-naar'), 10) || 1, true);
      });
    }

    // Stap 2: een klik is de keuze, en gaat meteen door naar stap 3.
    for (var m = 0; m < opties.length; m++) {
      opties[m].addEventListener('click', function (e) {
        wil = e.currentTarget.getAttribute('data-wil');
        for (var q = 0; q < opties.length; q++) {
          opties[q].setAttribute('aria-pressed', opties[q] === e.currentTarget ? 'true' : 'false');
        }
        naar(3, true);
      });
    }

    for (var s = 0; s < schakels.length; s++) {
      schakels[s].addEventListener('click', function (e) {
        zetPer(e.currentTarget.getAttribute('data-per'));
      });
    }

    vorm.addEventListener('submit', function (e) {
      e.preventDefault();
      // Enter in een vroegere stap: naar de volgende stap, niet vergelijken.
      if (stapNu < 3) {
        return;
      }
      vergelijk(false);
    });

    var weetNiet = een('[data-sk="onbekend"]');
    if (weetNiet) {
      weetNiet.addEventListener('click', function () {
        vergelijk(true);
      });
    }

    var opnieuw = een('[data-sk="opnieuw"]');
    if (opnieuw) {
      opnieuw.addEventListener('click', function () {
        resultaat.hidden = true;
        vorm.hidden = false;
        kies('');
        naar(1, true);
      });
    }

    toonAantal();
    zetPer('gebouw');
    naar(1, false);
  }

  function alles() {
    var blokken = document.querySelectorAll('[data-mymmo-sk]');
    for (var i = 0; i < blokken.length; i++) {
      start(blokken[i]);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', alles);
  } else {
    alles();
  }
})();
