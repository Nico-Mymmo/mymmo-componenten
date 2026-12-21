<?php
/**
 * DE SYNDICUSKOSTEN-VERGELIJKER: betaal je te veel voor je syndicus?
 *
 * Een lead magnet voor syndicoach.be en openvme.be. De bezoeker beantwoordt
 * drie vragen en ziet meteen wat het gebouw per appartement betaalt, naast wat
 * professionele syndici in België gewoonlijk vragen, en wat Syndicoach of
 * zelfbeheer met OpenVME zou kosten:
 *
 *   1. Hoeveel appartementen en handelsruimtes? (min en plus, 2 tot 25, dan
 *      "meer dan 25")
 *   2. Zelf beheren, of het beheer uit handen geven?
 *   3. Wat betaal je de syndicus per jaar? (voor het gebouw of per
 *      appartement), of "Ik weet het niet".
 *
 * DE REGEL (David, 2026-12-21): betaalt het gebouw meer dan de prijs van
 * Syndicoach (1.600 euro per jaar, ongeacht het aantal kavels, tot 25 kavels),
 * dan wint Syndicoach. Anders wint zelfbeheer met OpenVME. Wie het beheer uit
 * handen wil geven, krijgt altijd Syndicoach: de persona-review toonde dat wie
 * ontzorgd wil worden, afhaakt als je hem naar zelfbeheer stuurt. Meer dan 25
 * kavels: Syndicoach beheert dat niet, en de vergelijker zegt dat.
 *
 * DE PRIJZEN EN MARKTBANDEN STAAN IN DE ZIJBALK, zoals bij de kostencalculator:
 * een nieuwe prijs is een wijziging in de editor, geen nieuwe versie.
 *
 * WAT ER NA HET RESULTAAT KOMT, schrijft de redacteur zelf: vier kinderen
 * "Uitkomst" (mymmo/syndicuskosten-uitkomst), een per soort, met gewone blokken
 * (alinea, knoppen). De knop "Stuur mijn rapport" opent een venster van Mymmo
 * Forms (zie class-knop.php). Het script toont enkel de uitkomst die past.
 *
 * DE REKENSOM DOET HET SCRIPT (mymmo-syndicuskosten.js): er is pas iets uit te
 * rekenen als de bezoeker een bedrag invult. De server zet de vragen en een
 * lege plek voor het resultaat.
 *
 * DE UITKOMST GAAT MEE NAAR EEN FORMULIER als dat een veld heeft met de klasse
 * `mymmo-syndicuskosten-veld` (of een veld met de naam `mymmo-syndicuskosten`):
 * het script vult er een zin in met het resultaat. Zo weet sales in Odoo
 * waarover het gesprek gaat. Dat veld in het formulier zetten, is werk voor
 * wie de formulieren beheert.
 */

declare(strict_types=1);

if (!defined('ABSPATH')) {
    exit;
}

final class Mymmo_Cards_Syndicuskosten {

    public const BLOK     = 'mymmo/syndicuskosten';
    public const UITKOMST = 'mymmo/syndicuskosten-uitkomst';

    /** Het bereik van de teller. Boven het maximum van Syndicoach staat "meer dan". */
    public const MIN = 2;

    /**
     * De soorten uitkomst, als gesloten lijst. De sleutel staat ook in
     * mymmo-syndicuskosten.js (de keuze) en gaat via wp_localize_script naar de
     * editor.
     *
     * @return array<string,string>
     */
    public static function soorten(): array {
        return [
            'syndicoach' => 'Syndicoach wint',
            'openvme'    => 'Zelfbeheer met OpenVME wint',
            'onbekend'   => 'Bedrag onbekend',
            'groot'      => 'Meer appartementen dan Syndicoach beheert',
        ];
    }

    /**
     * Het vlak, zoals bij de kostencalculator.
     *
     * @return array<string,string>
     */
    public static function vlakken(): array {
        return [
            'grijs' => 'Grijs (het vlak van de huisstijl)',
            'wit'   => 'Wit',
        ];
    }

    public static function init(): void {
        add_action('init', [self::class, 'register']);
        add_action('enqueue_block_assets', [self::class, 'assets']);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Registratie
    // ─────────────────────────────────────────────────────────────────────────

    public static function register(): void {
        if (!function_exists('register_block_type')) {
            return;
        }

        wp_register_style('mymmo-syndicuskosten', MYMMO_CARDS_URL . 'assets/css/mymmo-syndicuskosten.css', [Mymmo_Cards_Huisstijl::HANDLE], MYMMO_CARDS_VERSION);
        wp_register_style('mymmo-syndicuskosten-editor', MYMMO_CARDS_URL . 'assets/css/mymmo-syndicuskosten-editor.css', ['mymmo-syndicuskosten'], MYMMO_CARDS_VERSION);
        wp_register_script('mymmo-syndicuskosten', MYMMO_CARDS_URL . 'assets/js/mymmo-syndicuskosten.js', [], MYMMO_CARDS_VERSION, true);

        wp_register_script(
            'mymmo-syndicuskosten-editor',
            MYMMO_CARDS_URL . 'assets/js/mymmo-syndicuskosten-editor.js',
            ['wp-blocks', 'wp-element', 'wp-block-editor', 'wp-components'],
            MYMMO_CARDS_VERSION,
            true
        );

        wp_localize_script('mymmo-syndicuskosten-editor', 'MymmoSyndicuskosten', [
            'opvullingen' => self::keuzes(mymmo_cards_opvullingen()),
            'vlakken'     => self::keuzes(self::vlakken()),
            'soorten'     => self::keuzes(self::soorten()),
            'groottes'    => Mymmo_Cards_Stappen::lettergroottes(),
            'min'         => self::MIN,
        ]);

        register_block_type(self::BLOK, [
            'api_version'     => 2,
            'editor_script'   => 'mymmo-syndicuskosten-editor',
            'editor_style'    => 'mymmo-syndicuskosten-editor',
            'style'           => 'mymmo-syndicuskosten',
            'view_script'     => 'mymmo-syndicuskosten',
            'attributes'      => self::attributen(),
            'render_callback' => [self::class, 'render'],
        ]);

        register_block_type(self::UITKOMST, [
            'api_version'     => 2,
            'parent'          => [self::BLOK],
            'attributes'      => [
                'soort' => ['type' => 'string', 'default' => 'syndicoach'],
            ],
            'render_callback' => [self::class, 'render_uitkomst'],
        ]);
    }

    /**
     * De attributen staan hier ÉN in mymmo-syndicuskosten-editor.js (geen
     * bouwstap). De namen hier zijn leidend.
     *
     * @return array<string,array<string,mixed>>
     */
    private static function attributen(): array {
        return [
            'align'           => ['type' => 'string', 'default' => 'wide'],
            'kavels'          => ['type' => 'number', 'default' => 6],
            // Syndicoach: een prijs per jaar voor het hele gebouw, tot zoveel kavels.
            'prijsSyndicoach' => ['type' => 'number', 'default' => 1600],
            'maxSyndicoach'   => ['type' => 'number', 'default' => 25],
            // OpenVME: per kavel per maand, plus een vaste kost per maand (de bankrekeningen).
            'openvmeKavel'    => ['type' => 'number', 'default' => 4],
            'openvmeVast'     => ['type' => 'number', 'default' => 9],
            // De markt (David, 2026-12-21). Klein = per maand voor het hele
            // gebouw; midden en groot = per kavel per maand.
            'kleinTot'        => ['type' => 'number', 'default' => 6],
            'kleinMin'        => ['type' => 'number', 'default' => 150],
            'kleinMax'        => ['type' => 'number', 'default' => 300],
            'middenTot'       => ['type' => 'number', 'default' => 15],
            'middenMin'       => ['type' => 'number', 'default' => 18],
            'middenMax'       => ['type' => 'number', 'default' => 28],
            'grootMin'        => ['type' => 'number', 'default' => 13],
            'grootMax'        => ['type' => 'number', 'default' => 24],
            'bron'            => ['type' => 'string', 'default' => 'Gangbare tarieven van professionele syndici in België.'],
            // Een lettergrootte van het thema (slug) voor het bedrag. Leeg = de grootste.
            'groot'           => ['type' => 'string', 'default' => ''],
            'vlak'            => ['type' => 'string', 'default' => 'grijs'],
            'achtergrond'     => ['type' => 'string', 'default' => ''],
            'opvulling'       => ['type' => 'string', 'default' => 'normaal'],
        ];
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Render
    // ─────────────────────────────────────────────────────────────────────────

    /**
     * @param array<string,mixed> $attrs
     * @param mixed               $block
     */
    public static function render($attrs = [], string $content = '', $block = null): string {
        $attrs = is_array($attrs) ? $attrs : [];

        $max    = (int) self::getal($attrs['maxSyndicoach'] ?? 25, 25, self::MIN, 200);
        $kavels = (int) self::getal($attrs['kavels'] ?? 6, 6, self::MIN, $max);

        $uitkomsten = '';
        if (is_object($block) && isset($block->inner_blocks)) {
            foreach ($block->inner_blocks as $kind) {
                $uitkomsten .= (string) $kind->render();
            }
        }

        $opvulling = mymmo_cards_keuze((string) ($attrs['opvulling'] ?? ''), mymmo_cards_opvullingen(), 'normaal');
        $vlak      = mymmo_cards_keuze((string) ($attrs['vlak'] ?? ''), self::vlakken(), 'grijs');

        $klassen = ['mymmo-sk', 'mymmo-sk--pad-' . $opvulling, 'mymmo-sk--vlak-' . $vlak];
        $uitlijning = (string) ($attrs['align'] ?? '');
        if (in_array($uitlijning, ['full', 'wide'], true)) {
            // Een dynamisch blok zet zijn uitlijnklasse zelf (zie render_stapel()).
            $klassen[] = 'align' . $uitlijning;
        }

        $stijl = [];
        $bg    = mymmo_cards_color((string) ($attrs['achtergrond'] ?? ''));
        if ($bg !== '') {
            $stijl[] = '--mk-sk-bg:' . $bg;
        }

        $id = function_exists('wp_unique_id') ? wp_unique_id('mymmo-sk-') : 'mymmo-sk-' . wp_rand();

        $data = [
            'class'                 => implode(' ', $klassen),
            'style'                 => implode(';', $stijl),
            'data-mymmo-sk'         => '1',
            'data-kavels'           => (string) $kavels,
            'data-min'              => (string) self::MIN,
            'data-max'              => (string) $max,
            'data-syndicoach'       => (string) self::getal($attrs['prijsSyndicoach'] ?? 1600, 1600),
            'data-openvme-kavel'    => (string) self::getal($attrs['openvmeKavel'] ?? 4, 4),
            'data-openvme-vast'     => (string) self::getal($attrs['openvmeVast'] ?? 9, 9),
            'data-klein-tot'        => (string) self::getal($attrs['kleinTot'] ?? 6, 6, self::MIN, 200),
            'data-klein-min'        => (string) self::getal($attrs['kleinMin'] ?? 150, 150),
            'data-klein-max'        => (string) self::getal($attrs['kleinMax'] ?? 300, 300),
            'data-midden-tot'       => (string) self::getal($attrs['middenTot'] ?? 15, 15, self::MIN, 200),
            'data-midden-min'       => (string) self::getal($attrs['middenMin'] ?? 18, 18),
            'data-midden-max'       => (string) self::getal($attrs['middenMax'] ?? 28, 28),
            'data-groot-min'        => (string) self::getal($attrs['grootMin'] ?? 13, 13),
            'data-groot-max'        => (string) self::getal($attrs['grootMax'] ?? 24, 24),
        ];

        $bron = trim((string) ($attrs['bron'] ?? ''));

        $html = '<div ' . self::wikkel($data) . '>'
            . '<div class="mymmo-sk-vak">'
            . self::vragen($id, $kavels, $max)
            . '<div class="mymmo-sk-resultaat" id="' . esc_attr($id) . '-resultaat" tabindex="-1">'
            . '<p class="mymmo-sk-wacht" data-sk="wacht">Beantwoord de drie vragen. Je vergelijking verschijnt hier.</p>'
            . '<div class="mymmo-sk-cijfers" data-sk="cijfers" aria-live="polite" aria-atomic="true">'
            . '<p class="mymmo-sk-hoofd" data-sk-rij="hoofd" hidden><strong class="' . esc_attr(self::groot_klassen($attrs)) . '" data-sk="hoofd"></strong></p>'
            . '<p class="mymmo-sk-zin" data-sk-rij="nu" hidden><span data-sk="nu"></span></p>'
            . '<p class="mymmo-sk-zin" data-sk-rij="voorstel" hidden><strong data-sk="voorstel"></strong></p>'
            . '<p class="mymmo-sk-zin" data-sk-rij="markt" hidden><span data-sk="markt"></span></p>'
            . '</div>'
            . '<div class="mymmo-sk-uitkomsten">' . $uitkomsten . '</div>'
            . ($bron !== '' ? '<p class="mymmo-sk-noot" data-sk-rij="bron" hidden>' . esc_html($bron) . '</p>' : '')
            . '</div>'
            . '</div>';

        return $html . '</div>';
    }

    /** De drie vragen. Zonder JavaScript staan ze er, maar rekent er niets. */
    private static function vragen(string $id, int $kavels, int $max): string {
        return '<form class="mymmo-sk-vragen" data-sk="vragen" novalidate>'
            // 1. Het aantal
            . '<div class="mymmo-sk-vraag mymmo-sk-vraag--rij">'
            . '<span class="mymmo-sk-label" id="' . esc_attr($id) . '-aantal"><strong>Hoeveel appartementen en handelsruimtes telt je gebouw?</strong></span>'
            . '<div class="mymmo-sk-teller" role="group" aria-labelledby="' . esc_attr($id) . '-aantal">'
            . '<button type="button" class="mymmo-sk-stap mymmo-sk-stap--min" data-stap="-1" aria-label="Eén appartement minder"' . ($kavels <= self::MIN ? ' disabled' : '') . '></button>'
            . '<span class="mymmo-sk-aantal" data-sk="aantal" aria-live="polite">' . $kavels . '</span>'
            . '<button type="button" class="mymmo-sk-stap mymmo-sk-stap--plus" data-stap="1" aria-label="Eén appartement meer"></button>'
            . '</div>'
            . '</div>'
            // 2. Zelf of uit handen
            . '<fieldset class="mymmo-sk-vraag mymmo-sk-keuze">'
            . '<legend class="mymmo-sk-label"><strong>Wat wil je?</strong></legend>'
            . '<label class="mymmo-sk-optie"><input class="mymmo-sk-radio" type="radio" name="' . esc_attr($id) . '-wil" value="zelf" checked> <span>Zelf beheren, met hulp als het moeilijk wordt</span></label>'
            . '<label class="mymmo-sk-optie"><input class="mymmo-sk-radio" type="radio" name="' . esc_attr($id) . '-wil" value="overnemen"> <span>Het beheer uit handen geven</span></label>'
            . '</fieldset>'
            // 3. Het bedrag
            . '<div class="mymmo-sk-vraag">'
            . '<label class="mymmo-sk-label" for="' . esc_attr($id) . '-bedrag"><strong>Wat betaal je de syndicus per jaar?</strong></label>'
            . '<div class="mymmo-sk-bedrag">'
            . '<span class="mymmo-sk-veld">'
            . '<span class="mymmo-sk-munt" aria-hidden="true">€</span>'
            . '<input class="mymmo-sk-invoer" type="text" inputmode="decimal" autocomplete="off" id="' . esc_attr($id) . '-bedrag" data-sk="bedrag" aria-describedby="' . esc_attr($id) . '-hulp ' . esc_attr($id) . '-fout">'
            . '</span>'
            . '<select class="mymmo-sk-per" data-sk="per" aria-label="Waarvoor betaal je dat bedrag?">'
            . '<option value="gebouw">voor het hele gebouw</option>'
            . '<option value="appartement">per appartement</option>'
            . '</select>'
            . '</div>'
            . '<p class="mymmo-sk-hulp" id="' . esc_attr($id) . '-hulp">Kijk in je jaarafrekening naar het ereloon of de beheerskosten van de syndicus. Niet je maandelijks voorschot: daar zitten ook verzekering, schoonmaak en energie in.</p>'
            . '<p class="mymmo-sk-fout" id="' . esc_attr($id) . '-fout" data-sk="fout" aria-live="polite" hidden>Vul een bedrag in, of kies Ik weet het niet.</p>'
            . '</div>'
            // De knoppen
            . '<div class="mymmo-sk-knoppen">'
            . '<button type="submit" class="mymmo-sk-knop wp-element-button">Vergelijk mijn gebouw</button>'
            . '<button type="button" class="mymmo-sk-weetniet" data-sk="onbekend">Ik weet het niet</button>'
            . '</div>'
            . '</form>';
    }

    /**
     * Een uitkomst: gewone blokken, verborgen tot het script ze toont.
     *
     * @param array<string,mixed> $attrs
     */
    public static function render_uitkomst($attrs = [], string $content = ''): string {
        $attrs = is_array($attrs) ? $attrs : [];

        if (!mymmo_cards_heeft_inhoud($content)) {
            return '';
        }

        $soort = mymmo_cards_keuze((string) ($attrs['soort'] ?? ''), self::soorten(), 'syndicoach');

        return '<div class="mymmo-sk-uitkomst mymmo-sk-uitkomst--' . esc_attr($soort) . '" data-uitkomst="' . esc_attr($soort) . '" hidden>'
            . $content
            . '</div>';
    }

    /**
     * De klassen van het grote bedrag: een lettergrootte van het thema, zoals
     * het totaal van de kostencalculator.
     *
     * @param array<string,mixed> $attrs
     */
    private static function groot_klassen(array $attrs): string {
        $klassen  = ['mymmo-sk-groot'];
        $groottes = array_column(Mymmo_Cards_Stappen::lettergroottes(), 'slug');
        $grootte  = sanitize_title((string) ($attrs['groot'] ?? ''));
        if (!in_array($grootte, $groottes, true)) {
            $grootte = $groottes === [] ? '' : (string) end($groottes);
        }
        if ($grootte !== '') {
            $klassen[] = 'has-' . $grootte . '-font-size';
        }

        return implode(' ', $klassen);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Gereedschap
    // ─────────────────────────────────────────────────────────────────────────

    /** Een getal uit de zijbalk, binnen grenzen, op de cent. */
    private static function getal($ruw, float $terugval, float $min = 0.0, float $max = 100000.0): float {
        $g = is_numeric($ruw) ? (float) $ruw : $terugval;

        return round(max($min, min($max, $g)), 2);
    }

    /**
     * @param array<string,string> $lijst
     * @return array<int,array{value:string,label:string}>
     */
    private static function keuzes(array $lijst): array {
        $uit = [];
        foreach ($lijst as $sleutel => $label) {
            $uit[] = ['value' => (string) $sleutel, 'label' => $label];
        }

        return $uit;
    }

    /** @param array<string,string> $extra */
    private static function wikkel(array $extra): string {
        if (function_exists('get_block_wrapper_attributes')) {
            return get_block_wrapper_attributes($extra);
        }

        $uit = [];
        foreach ($extra as $naam => $waarde) {
            if ($waarde !== '') {
                $uit[] = $naam . '="' . esc_attr($waarde) . '"';
            }
        }

        return implode(' ', $uit);
    }

    /** De stylesheet ook in de editor -- zie Mymmo_Cards_Blocks::assets(). */
    public static function assets(): void {
        if (!is_admin()) {
            return;
        }

        wp_enqueue_style('mymmo-syndicuskosten');
    }
}
