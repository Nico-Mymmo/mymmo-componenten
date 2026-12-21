/**
 * De syndicuskosten-vergelijker op de pagina.
 *
 * De server zette de vragen en de prijzen (data-attributen op het blok, zie
 * class-syndicuskosten.php); dit script rekent, schrijft het resultaat en toont
 * de uitkomst die past. Er staat hier geen enkele prijs.
 *
 * De keuze (David, 2026-12-21):
 *   - "Ik weet het niet"                       -> onbekend
 *   - meer appartementen dan Syndicoach beheert -> groot
 *   - het beheer uit handen geven               -> syndicoach
 *   - jaarkost hoger dan de prijs van Syndicoach -> syndicoach
 *   - anders                                    -> openvme
 *
 * Bedragen in centen, zodat er geen 266,999999 op het scherm komt.
 * Geen beweging: het resultaat staat er meteen.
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

    var p = {
      min: d('min', 2),
      max: d('max', 25),
      syndicoach: Math.round(d('syndicoach', 1600) * 100),
      ovKavel: Math.round(d('openvme-kavel', 4) * 100),
      ovVast: Math.round(d('openvme-vast', 9) * 100),
      kleinTot: d('klein-tot', 6),
      kleinMin: Math.round(d('klein-min', 150) * 100),
      kleinMax: Math.round(d('klein-max', 300) * 100),
      middenTot: d('midden-tot', 15),
      middenMin: Math.round(d('midden-min', 18) * 100),
      middenMax: Math.round(d('midden-max', 28) * 100),
      grootMin: Math.round(d('groot-min', 13) * 100),
      grootMax: Math.round(d('groot-max', 24) * 100)
    };

    // Het aantal loopt tot max + 1: dat is "meer dan max".
    var aantal = Math.max(p.min, Math.min(p.max, d('kavels', 6)));

    var vorm = blok.querySelector('[data-sk="vragen"]');
    var stappen = blok.querySelectorAll('.mymmo-sk-stap[data-stap]');
    var aantalVeld = blok.querySelector('[data-sk="aantal"]');
    var bedragVeld = blok.querySelector('[data-sk="bedrag"]');
    var perVeld = blok.querySelector('[data-sk="per"]');
    var fout = blok.querySelector('[data-sk="fout"]');
    var resultaat = blok.querySelector('.mymmo-sk-resultaat');
    var wacht = blok.querySelector('[data-sk="wacht"]');
    var uitkomsten = blok.querySelectorAll('[data-uitkomst]');

    if (!vorm || !bedragVeld) {
      return;
    }

    function zet(naam, tekst) {
      var rij = blok.querySelector('[data-sk-rij="' + naam + '"]');
      var veld = blok.querySelector('[data-sk="' + naam + '"]');
      if (veld) {
        veld.textContent = tekst || '';
      }
      if (rij) {
        rij.hidden = !tekst;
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

    function wil() {
      var gekozen = vorm.querySelector('.mymmo-sk-radio:checked');
      return gekozen ? gekozen.value : 'zelf';
    }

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

    function verschil(nu, nieuw) {
      var v = nu - nieuw;
      if (Math.abs(v) < 100) {
        return 'Dat is evenveel als je nu betaalt.';
      }
      return 'Dat is ' + euro(Math.abs(v)) + ' per jaar ' + (v > 0 ? 'minder' : 'meer') + ' dan nu.';
    }

    function marktZin(n, perApp) {
      var b = band(n);
      var zin = 'Professionele syndici vragen voor ' + (n > p.max ? 'meer dan ' + p.max : n) + ' appartementen gewoonlijk '
        + euro(b[0]) + ' tot ' + euro(b[1]) + ' per appartement per jaar.';
      if (perApp === null) {
        return zin;
      }
      if (perApp > b[1]) {
        return zin + ' Jij betaalt meer.';
      }
      if (perApp < b[0]) {
        return zin + ' Jij betaalt minder.';
      }
      return zin + ' Jij zit daartussen.';
    }

    function openvme(n) {
      return n * p.ovKavel * 12 + p.ovVast * 12;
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
      var gegevens = { uitkomst: soort, samenvatting: zin };
      if (window.dataLayer && typeof window.dataLayer.push === 'function') {
        window.dataLayer.push({ event: 'mymmo_syndicuskosten', mymmo_uitkomst: soort });
      }
      if (typeof window.CustomEvent === 'function') {
        document.dispatchEvent(new window.CustomEvent('mymmo:syndicuskosten', { detail: gegevens }));
      }
    }

    function klaar(soort, samenvatting) {
      if (wacht) {
        wacht.hidden = true;
      }
      var bron = blok.querySelector('[data-sk-rij="bron"]');
      if (bron) {
        bron.hidden = false;
      }
      kies(soort);
      deel(soort, samenvatting);
      // Op een smal scherm staat het resultaat onder de vragen: breng het in
      // beeld. focus() springt meteen, zonder beweging.
      if (resultaat && window.matchMedia && window.matchMedia('(max-width: 781px)').matches) {
        resultaat.focus();
      }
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
        var perAppartement = perVeld && perVeld.value === 'appartement';
        if (groot) {
          jaar = perAppartement ? null : bedrag;
          perApp = perAppartement ? bedrag : null;
        } else {
          jaar = perAppartement ? bedrag * n : bedrag;
          perApp = Math.round(jaar / n);
        }
      }

      if (onbekend) {
        zet('hoofd', 'Je weet niet wat je betaalt. Dat zoeken wij uit.');
        zet('nu', '');
        zet('voorstel', '');
        zet('markt', groot ? '' : marktZin(n, null));
        klaar('onbekend', 'Bedrag onbekend, ' + (groot ? 'meer dan ' + p.max : n) + ' appartementen');
        return;
      }

      if (groot) {
        zet('hoofd', perApp !== null ? euro(perApp) + ' per appartement per jaar' : euro(jaar) + ' per jaar voor het gebouw');
        zet('nu', '');
        zet('voorstel', 'Met zelfbeheer op OpenVME betaal je ' + euro(p.ovKavel * 12) + ' per appartement per jaar, plus ' + euro(p.ovVast * 12) + ' voor het gebouw.');
        zet('markt', marktZin(n, perApp));
        klaar('groot', 'Meer dan ' + p.max + ' appartementen, betaalt ' + (perApp !== null ? euro(perApp) + ' per appartement' : euro(jaar) + ' voor het gebouw') + ' per jaar');
        return;
      }

      var soort = (wil() === 'overnemen' || jaar > p.syndicoach) ? 'syndicoach' : 'openvme';
      var nieuw = soort === 'syndicoach' ? p.syndicoach : openvme(n);

      // Een gebouw zonder betaalde syndicus (een mede-eigenaar doet het, of
      // niemand): geen "€0 per appartement", wel wat het zou kosten.
      if (jaar === 0) {
        zet('hoofd', 'Je betaalt nu niets aan een syndicus.');
        zet('nu', '');
      } else {
        zet('hoofd', euro(perApp) + ' per appartement per jaar');
        zet('nu', 'Je betaalt nu ' + euro(jaar) + ' per jaar voor het hele gebouw, met ' + n + ' appartementen.');
      }
      zet('voorstel', (soort === 'syndicoach' ? 'Met Syndicoach betaal je ' : 'Met zelfbeheer op OpenVME betaal je ')
        + euro(nieuw) + ' per jaar, of ' + euro(Math.round(nieuw / n)) + ' per appartement. ' + verschil(jaar, nieuw));
      zet('markt', marktZin(n, jaar === 0 ? null : perApp));

      klaar(soort, n + ' appartementen, betaalt nu ' + euro(jaar) + ' per jaar (' + euro(perApp) + ' per appartement), '
        + (wil() === 'overnemen' ? 'wil het beheer uit handen geven' : 'wil zelf beheren') + ', uitkomst: '
        + (soort === 'syndicoach' ? 'Syndicoach' : 'OpenVME'));
    }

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

    vorm.addEventListener('submit', function (e) {
      e.preventDefault();
      vergelijk(false);
    });

    var weetNiet = blok.querySelector('[data-sk="onbekend"]');
    if (weetNiet) {
      weetNiet.addEventListener('click', function () {
        vergelijk(true);
      });
    }

    toonAantal();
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
