/**
 * De syndicuskosten-vergelijker in de blok-editor.
 *
 * Zonder JSX en zonder bouwstap, zoals de andere editors van deze plugin.
 *
 * Wat je hier ziet, is wat er op de pagina komt: dezelfde klassen als render()
 * in class-syndicuskosten.php. Stap 1 staat er (de andere stappen verschijnen
 * op de pagina na elkaar), en daaronder het resultaat met zijn drie tegels,
 * zonder bedragen: rekenen gebeurt enkel op de pagina. Onder de tegels staan de
 * vier uitkomsten onder elkaar, elk met een labeltje dat zegt wanneer ze
 * verschijnt; op de pagina staat er telkens een.
 *
 * De gesloten lijsten (soorten, opvullingen, vlakken, lettergroottes) komen uit
 * class-syndicuskosten.php via window.MymmoSyndicuskosten -- er staat hier geen
 * tweede kopie van.
 */

(function (blocks, element, blockEditor, components) {
  'use strict';

  if (!blocks || !element || !blockEditor || !components) {
    return;
  }

  var el = element.createElement;
  var K = window.MymmoSyndicuskosten || { opvullingen: [], vlakken: [], soorten: [], groottes: [], min: 2 };

  var InnerBlocks = blockEditor.InnerBlocks;
  var InspectorControls = blockEditor.InspectorControls;
  var useBlockProps = blockEditor.useBlockProps;
  var useInnerBlocksProps = blockEditor.useInnerBlocksProps || blockEditor.__experimentalUseInnerBlocksProps;

  var PanelBody = components.PanelBody;
  var SelectControl = components.SelectControl;
  var TextControl = components.TextControl;
  var ColorPalette = components.ColorPalette;
  var BaseControl = components.BaseControl;
  var ToggleControl = components.ToggleControl;

  var BLOK = 'mymmo/syndicuskosten';
  var UITKOMST = 'mymmo/syndicuskosten-uitkomst';

  // ───────────────────────────────────────────────────────────────────────────
  // Gereedschap (zelfde als in mymmo-kostencalculator-editor.js)
  // ───────────────────────────────────────────────────────────────────────────

  /** Zie binnenProps() in mymmo-cards-editor.js: `children` apart houden. */
  function binnenProps(eigen, opties) {
    if (useInnerBlocksProps) {
      var alles = useInnerBlocksProps(eigen, opties);
      var props = {};
      Object.keys(alles).forEach(function (s) {
        if (s !== 'children') {
          props[s] = alles[s];
        }
      });
      return { props: props, kinderen: alles.children };
    }
    return { props: eigen, kinderen: el(InnerBlocks, opties) };
  }

  function themaPalet() {
    if (blockEditor.useSettings) {
      var w = blockEditor.useSettings('color.palette');
      if (w && w[0]) {
        return w[0];
      }
    }
    if (blockEditor.useSetting) {
      return blockEditor.useSetting('color.palette') || [];
    }
    return [];
  }

  function naarSlug(palet, hex) {
    var g = (palet || []).filter(function (k) {
      return String(k.color).toLowerCase() === String(hex).toLowerCase();
    })[0];
    return g ? g.slug : hex;
  }

  function naarHex(palet, waarde) {
    if (!waarde) {
      return '';
    }
    if (String(waarde).charAt(0) === '#') {
      return waarde;
    }
    var g = (palet || []).filter(function (k) { return k.slug === waarde; })[0];
    return g ? g.color : '';
  }

  function kleurCss(waarde) {
    if (!waarde) {
      return undefined;
    }
    if (String(waarde).charAt(0) === '#') {
      return waarde;
    }
    return 'var(--wp--preset--color--' + String(waarde).toLowerCase() + ')';
  }

  function slugs(lijst) {
    return (lijst || []).map(function (rij) { return rij.slug; });
  }

  function bedrag(waarde) {
    var g = parseFloat(waarde);
    if (isNaN(g)) {
      return 0;
    }
    return Math.round(Math.max(0, Math.min(100000, g)) * 100) / 100;
  }

  function heel(waarde, min, max) {
    var g = parseInt(waarde, 10);
    if (isNaN(g)) {
      g = min;
    }
    return Math.max(min, Math.min(max, g));
  }

  /** Zelfde klassen als groot_klassen() in class-syndicuskosten.php. */
  function grootKlassen(a) {
    var klassen = ['mymmo-sk-groot'];
    var groottes = slugs(K.groottes);
    var grootte = groottes.indexOf(a.groot) !== -1 ? a.groot : groottes[groottes.length - 1];
    if (grootte) {
      klassen.push('has-' + grootte + '-font-size');
    }
    return klassen.join(' ');
  }

  function soortLabel(waarde) {
    var g = (K.soorten || []).filter(function (s) { return s.value === waarde; })[0];
    return g ? g.label : waarde;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // De vier uitkomsten, met een eerste tekst
  // ───────────────────────────────────────────────────────────────────────────

  function knop(tekst) {
    return ['core/buttons', {}, [['core/button', { text: tekst }]]];
  }

  var SJABLOON = [
    [UITKOMST, { soort: 'syndicoach' }, [
      ['core/paragraph', { content: 'Syndicoach neemt het beheer van je gebouw over, voor een vaste prijs per jaar. Wat erin zit, staat in je rapport.' }],
      knop('Stuur mijn rapport')
    ]],
    [UITKOMST, { soort: 'openvme' }, [
      ['core/paragraph', { content: 'Met OpenVME beheren jullie het gebouw zelf. Voor de lastige taken springt Syndicoach bij. Wat je zelf doet en wat het kost, staat in je rapport.' }],
      knop('Stuur mijn rapport')
    ]],
    [UITKOMST, { soort: 'onbekend' }, [
      ['core/paragraph', { content: 'Stuur ons je contract of je laatste jaarafrekening. Wij lezen het na en zeggen wat je betaalt, wat erin zit en wat je kan doen.' }],
      knop('Laat mijn contract nalezen')
    ]],
    [UITKOMST, { soort: 'groot' }, [
      ['core/paragraph', { content: 'Syndicoach beheert gebouwen tot 25 appartementen. Voor een groter gebouw kan je zelf beheren met OpenVME, of je contract laten nalezen.' }],
      knop('Laat mijn contract nalezen')
    ]]
  ];

  // ───────────────────────────────────────────────────────────────────────────
  // De vragen, zoals vragen() in class-syndicuskosten.php
  // ───────────────────────────────────────────────────────────────────────────

  function vragen(kavels) {
    var streep = el('span', { className: 'mymmo-sk-streep' });
    return el(
      'div',
      { className: 'mymmo-sk-vragen' },
      el(
        'div',
        { className: 'mymmo-sk-voortgang' },
        el('p', { className: 'mymmo-sk-stapnr' }, 'Stap 1 van 3'),
        el('div', { className: 'mymmo-sk-balk', 'aria-hidden': 'true' },
          el('span', { className: 'mymmo-sk-streep is-af' }), streep, el('span', { className: 'mymmo-sk-streep' }))
      ),
      el(
        'div',
        { className: 'mymmo-sk-stapblok' },
        el('p', { className: 'mymmo-sk-vraagtitel' }, el('strong', {}, 'Hoeveel appartementen en handelsruimtes telt jullie gebouw?')),
        el('p', { className: 'mymmo-sk-hulp' }, 'Garages en bergingen tel je niet mee.'),
        el(
          'div',
          { className: 'mymmo-sk-teller' },
          el('button', { type: 'button', className: 'mymmo-sk-stap mymmo-sk-stap--min', 'aria-label': 'Eén appartement minder', disabled: kavels <= K.min }),
          el('span', { className: 'mymmo-sk-aantal' }, String(kavels)),
          el('button', { type: 'button', className: 'mymmo-sk-stap mymmo-sk-stap--plus', 'aria-label': 'Eén appartement meer' })
        ),
        el('div', { className: 'mymmo-sk-knoppen' },
          el('span', { className: 'mymmo-sk-knop wp-element-button' }, 'Volgende'))
      )
    );
  }

  function tegel(label, winnaar) {
    return el(
      'div',
      { className: 'mymmo-sk-tegel' + (winnaar ? ' is-winnaar' : '') },
      el('p', { className: 'mymmo-sk-tegellabel' }, el('span', {}, label),
        winnaar ? el('span', { className: 'mymmo-sk-badge' }, 'Past het best') : null),
      el('p', { className: 'mymmo-sk-tegeltekst' }, 'Het bedrag verschijnt na stap 3.')
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // De vergelijker
  // ───────────────────────────────────────────────────────────────────────────

  function getalVeld(a, zet, sleutel, label, help) {
    return el(TextControl, {
      label: label,
      help: help,
      type: 'number',
      min: 0,
      step: 0.01,
      value: a[sleutel],
      onChange: function (w) {
        var nieuw = {};
        nieuw[sleutel] = bedrag(w);
        zet(nieuw);
      },
      __nextHasNoMarginBottom: true
    });
  }

  function aantalVeld(a, zet, sleutel, label, help, max) {
    return el(TextControl, {
      label: label,
      help: help,
      type: 'number',
      min: K.min,
      max: max,
      step: 1,
      value: a[sleutel],
      onChange: function (w) {
        var nieuw = {};
        nieuw[sleutel] = heel(w, K.min, max);
        zet(nieuw);
      },
      __nextHasNoMarginBottom: true
    });
  }

  blocks.registerBlockType(BLOK, {
    apiVersion: 2,
    title: 'Syndicuskosten-vergelijker',
    description: 'Vergelijkt wat een gebouw de syndicus betaalt met de markt, met Syndicoach en met zelfbeheer op OpenVME.',
    category: 'mymmo',
    icon: 'chart-bar',
    keywords: ['syndicus', 'kosten', 'vergelijken', 'vergelijker', 'lead magnet', 'syndicoach', 'openvme', 'compare', 'cost', 'calculator'],
    supports: {
      html: false,
      anchor: true,
      align: ['wide', 'full']
    },
    attributes: {
      align: { type: 'string', default: 'wide' },
      kavels: { type: 'number', default: 6 },
      syndicoachMaand: { type: 'number', default: 133 },
      syndicoachOpstart: { type: 'number', default: 960 },
      maxSyndicoach: { type: 'number', default: 25 },
      licentieMee: { type: 'boolean', default: true },
      openvmeKavel: { type: 'number', default: 4 },
      openvmeVast: { type: 'number', default: 9 },
      kleinTot: { type: 'number', default: 6 },
      kleinMin: { type: 'number', default: 150 },
      kleinMax: { type: 'number', default: 300 },
      middenTot: { type: 'number', default: 15 },
      middenMin: { type: 'number', default: 18 },
      middenMax: { type: 'number', default: 28 },
      grootMin: { type: 'number', default: 13 },
      grootMax: { type: 'number', default: 24 },
      bron: { type: 'string', default: 'Gangbare tarieven van professionele syndici in België. Alle bedragen inclusief btw.' },
      groot: { type: 'string', default: '' },
      vlak: { type: 'string', default: 'grijs' },
      achtergrond: { type: 'string', default: '' },
      accent: { type: 'string', default: '' },
      opvulling: { type: 'string', default: 'normaal' }
    },

    edit: function (props) {
      var a = props.attributes;
      var zet = props.setAttributes;
      var palet = themaPalet();
      var max = heel(a.maxSyndicoach, K.min, 200);
      var kavels = heel(a.kavels, K.min, max);

      var blockProps = useBlockProps({
        className: 'mymmo-sk mymmo-sk--pad-' + (a.opvulling || 'normaal')
          + ' mymmo-sk--vlak-' + (a.vlak === 'wit' ? 'wit' : 'grijs')
          + (a.accent ? ' mymmo-sk--accent' : ''),
        style: { '--mk-sk-bg': kleurCss(a.achtergrond), '--mk-sk-accent': kleurCss(a.accent) }
      });

      var uitkomsten = binnenProps({ className: 'mymmo-sk-uitkomsten mymmo-sk-uitkomsten-editor' }, {
        allowedBlocks: [UITKOMST],
        template: SJABLOON,
        templateLock: 'all'
      });

      var resultaat = el(
        'div',
        { className: 'mymmo-sk-resultaat' },
        el('div', { className: 'mymmo-sk-cijfers' },
          el('div', { className: 'mymmo-sk-tegels' },
            tegel('Wat jullie nu betalen'), tegel('Met Syndicoach', true), tegel('Zelf beheren met OpenVME'))),
        el('div', uitkomsten.props, uitkomsten.kinderen),
        a.bron ? el('p', { className: 'mymmo-sk-noot' + (K.groottes && K.groottes.length ? ' has-' + K.groottes[0].slug + '-font-size' : '') }, a.bron) : null,
        el('div', { className: 'mymmo-sk-knoppen' }, el('span', { className: 'mymmo-sk-terug' }, 'Opnieuw vergelijken'))
      );

      var zijbalk = el(
        InspectorControls,
        {},
        el(
          PanelBody,
          { title: 'Prijzen', initialOpen: true },
          getalVeld(a, zet, 'syndicoachMaand', 'Syndicoach: beheer per maand, hele gebouw (€)', 'Inclusief btw. Betaalt een gebouw meer dan wat Syndicoach per jaar kost, dan wint Syndicoach. Wie het beheer uit handen wil geven, krijgt altijd Syndicoach.'),
          el(ToggleControl, {
            label: 'Licentie OpenVME telt mee bij Syndicoach',
            help: 'Aan: bij Syndicoach betaalt de VME ook de licentie per appartement (de prijs van OpenVME hieronder).',
            checked: a.licentieMee !== false,
            onChange: function (w) { zet({ licentieMee: !!w }); },
            __nextHasNoMarginBottom: true
          }),
          getalVeld(a, zet, 'syndicoachOpstart', 'Syndicoach: opstart, eenmalig (€)', 'Staat apart onder het resultaat, niet in de prijs per jaar.'),
          aantalVeld(a, zet, 'maxSyndicoach', 'Syndicoach: hoogstens zoveel appartementen', 'Daarboven toont de vergelijker de uitkomst voor een groot gebouw.', 200),
          getalVeld(a, zet, 'openvmeKavel', 'OpenVME: prijs per appartement per maand (€)'),
          getalVeld(a, zet, 'openvmeVast', 'OpenVME: vaste kost per maand (€)', 'De bankrekeningen, los van het aantal appartementen.'),
          aantalVeld(a, zet, 'kavels', 'Aantal appartementen bij het openen', 'De bezoeker past het aan met min en plus.', max)
        ),
        el(
          PanelBody,
          { title: 'Marktprijzen', initialOpen: false },
          aantalVeld(a, zet, 'kleinTot', 'Klein gebouw: tot zoveel appartementen', null, 200),
          getalVeld(a, zet, 'kleinMin', 'Klein gebouw: van (€ per maand, hele gebouw)'),
          getalVeld(a, zet, 'kleinMax', 'Klein gebouw: tot (€ per maand, hele gebouw)'),
          aantalVeld(a, zet, 'middenTot', 'Middelgroot gebouw: tot zoveel appartementen', null, 200),
          getalVeld(a, zet, 'middenMin', 'Middelgroot: van (€ per appartement per maand)'),
          getalVeld(a, zet, 'middenMax', 'Middelgroot: tot (€ per appartement per maand)'),
          getalVeld(a, zet, 'grootMin', 'Groot gebouw: van (€ per appartement per maand)'),
          getalVeld(a, zet, 'grootMax', 'Groot gebouw: tot (€ per appartement per maand)'),
          el(TextControl, {
            label: 'Bron onder het resultaat',
            help: 'Een zin over waar de marktprijzen vandaan komen. Leeg = geen zin.',
            value: a.bron,
            onChange: function (w) { zet({ bron: w }); },
            __nextHasNoMarginBottom: true
          })
        ),
        el(
          PanelBody,
          { title: 'Uitzicht', initialOpen: false },
          K.groottes && K.groottes.length
            ? el(SelectControl, {
                label: 'Grootte van het bedrag',
                value: a.groot,
                options: [{ label: 'De grootste van het thema', value: '' }].concat(K.groottes.map(function (rij) {
                  return { label: rij.name, value: rij.slug };
                })),
                onChange: function (w) { zet({ groot: w }); },
                __nextHasNoMarginBottom: true
              })
            : null,
          el(SelectControl, {
            label: 'Achtergrond van de vergelijker',
            value: a.vlak,
            options: K.vlakken,
            onChange: function (w) { zet({ vlak: w, achtergrond: '' }); },
            __nextHasNoMarginBottom: true
          }),
          el(
            BaseControl,
            { label: 'Of een kleur uit het palet', help: 'Een kleur hier gaat voor op grijs of wit. Wissen = terug naar grijs of wit.', __nextHasNoMarginBottom: true },
            el(ColorPalette, {
              colors: palet,
              value: naarHex(palet, a.achtergrond),
              disableCustomColors: true,
              onChange: function (hex) { zet({ achtergrond: hex ? naarSlug(palet, hex) : '' }); }
            })
          ),
          el(
            BaseControl,
            { label: 'Accentkleur', help: 'Het label "Past het best", de omkaderde tegel, de voortgang en de gekozen knop. Kies een lichte kleur: de tekst op het label blijft donker. Leeg = de focuskleur.', __nextHasNoMarginBottom: true },
            el(ColorPalette, {
              colors: palet,
              value: naarHex(palet, a.accent),
              disableCustomColors: true,
              onChange: function (hex) { zet({ accent: hex ? naarSlug(palet, hex) : '' }); }
            })
          ),
          el(SelectControl, {
            label: 'Opvulling',
            value: a.opvulling,
            options: K.opvullingen,
            onChange: function (w) { zet({ opvulling: w }); },
            __nextHasNoMarginBottom: true
          })
        )
      );

      return el(
        'div',
        blockProps,
        zijbalk,
        el('div', { className: 'mymmo-sk-vak' }, vragen(kavels), resultaat)
      );
    },

    save: function () {
      return el(InnerBlocks.Content);
    }
  });

  // ───────────────────────────────────────────────────────────────────────────
  // Een uitkomst
  // ───────────────────────────────────────────────────────────────────────────

  blocks.registerBlockType(UITKOMST, {
    apiVersion: 2,
    title: 'Uitkomst',
    description: 'Wat de bezoeker na de vergelijking leest, voor een soort uitkomst.',
    category: 'mymmo',
    icon: 'yes-alt',
    parent: [BLOK],
    keywords: ['uitkomst', 'resultaat', 'result'],
    supports: {
      html: false
    },
    attributes: {
      soort: { type: 'string', default: 'syndicoach' }
    },

    edit: function (props) {
      var a = props.attributes;
      var zet = props.setAttributes;

      var blockProps = useBlockProps({
        className: 'mymmo-sk-uitkomst mymmo-sk-uitkomst--' + a.soort
      });

      var inhoud = binnenProps({ className: 'mymmo-sk-uitkomst-inhoud' }, {
        allowedBlocks: ['core/heading', 'core/paragraph', 'core/list', 'core/buttons'],
        templateLock: false
      });

      return el(
        'div',
        blockProps,
        el(
          InspectorControls,
          {},
          el(
            PanelBody,
            { title: 'Uitkomst', initialOpen: true },
            el(SelectControl, {
              label: 'Verschijnt bij',
              value: a.soort,
              options: K.soorten,
              onChange: function (w) { zet({ soort: w }); },
              __nextHasNoMarginBottom: true
            })
          )
        ),
        el('span', { className: 'mymmo-sk-soort' }, 'Verschijnt bij: ' + soortLabel(a.soort)),
        el('div', inhoud.props, inhoud.kinderen)
      );
    },

    save: function () {
      return el(InnerBlocks.Content);
    }
  });
})(window.wp && window.wp.blocks, window.wp && window.wp.element, window.wp && window.wp.blockEditor, window.wp && window.wp.components);
