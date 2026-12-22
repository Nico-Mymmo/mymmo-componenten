<?php
/**
 * DE SYNDICUSKOSTEN-VERGELIJKER: betaal je te veel voor je syndicus?
 *
 * Een lead magnet voor syndicoach.be en openvme.be. De bezoeker beantwoordt
 * drie vragen, EEN PER KEER (David, 2026-12-21: alles tegelijk was te veel):
 *
 *   1. Hoeveel appartementen en handelsruimtes? (min en plus, 2 tot 25, dan
 *      "meer dan 25")
 *   2. Zelf beheren, of alles uit handen geven? (een klik gaat meteen door)
 *   3. Wat betalen jullie de syndicus per jaar? (voor het hele gebouw of per
 *      appartement), of "Ik weet het niet".
 *
 * Daarna verdwijnen de vragen en staat het resultaat in het vak: een kop met
 * het verschil, en drie tegels zoals de offerte (nu, Syndicoach, OpenVME). De
 * tegel die het best past, is omkaderd.
 *
 * DE REGEL: betaalt het gebouw meer dan wat Syndicoach per jaar kost, dan wint
 * Syndicoach. Anders wint zelfbeheer met OpenVME. Wat Syndicoach per jaar
 * kost, komt uit de offerte (2026-12, inclusief btw): het beheer per maand voor
 * het hele gebouw (133 euro), plus de licentie van OpenVME per appartement per
 * maand (4 euro), die de VME ook bij Syndicoach betaalt. De opstart (960 euro,
 * eenmalig) staat apart onder het resultaat. Eerst stond hier een vaste 1.600
 * euro per jaar: dat vergat de licentie en toonde dus te veel besparing.
 * Wie het beheer uit handen wil geven, krijgt altijd Syndicoach: de
 * persona-review toonde dat wie ontzorgd wil worden, afhaakt als je hem naar
 * zelfbeheer stuurt. Meer dan 25 kavels: Syndicoach beheert dat niet, en de
 * vergelijker zegt dat.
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
            'klein'       => self::klein_slug(),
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
            // Syndicoach (de offerte, 2026-12): beheer per maand voor het hele
            // gebouw, een eenmalige opstart, tot zoveel appartementen.
            'syndicoachMaand'  => ['type' => 'number', 'default' => 133],
            'syndicoachOpstart' => ['type' => 'number', 'default' => 960],
            'maxSyndicoach'    => ['type' => 'number', 'default' => 25],
            // De licentie van OpenVME betaalt de VME ook bij Syndicoach.
            'licentieMee'      => ['type' => 'boolean', 'default' => true],
            // OpenVME: per appartement per maand, plus een vaste kost per maand (de bankrekeningen).
            'openvmeKavel'    => ['type' => 'number', 'default' => 4],
            'openvmeVast'     => ['type' => 'number', 'default' => 9],
            // De markt (David, 2026-12-21). Klein = per maand voor het hele
            // gebouw; midden en groot = per appartement per maand.
            'kleinTot'        => ['type' => 'number', 'default' => 6],
            'kleinMin'        => ['type' => 'number', 'default' => 150],
            'kleinMax'        => ['type' => 'number', 'default' => 300],
            'middenTot'       => ['type' => 'number', 'default' => 15],
            'middenMin'       => ['type' => 'number', 'default' => 18],
            'middenMax'       => ['type' => 'number', 'default' => 28],
            'grootMin'        => ['type' => 'number', 'default' => 13],
            'grootMax'        => ['type' => 'number', 'default' => 24],
            'bron'            => ['type' => 'string', 'default' => 'Gangbare tarieven van professionele syndici in België. Alle bedragen inclusief btw.'],
            // Een lettergrootte van het thema (slug) voor de bedragen. Leeg = de grootste.
            'groot'           => ['type' => 'string', 'default' => ''],
            'vlak'            => ['type' => 'string', 'default' => 'grijs'],
            'achtergrond'     => ['type' => 'string', 'default' => ''],
            // De accentkleur (slug uit het palet): het label "Past het best", de
            // omkaderde tegel, de voortgang, de gekozen knop. Leeg = de focuskleur.
            'accent'          => ['type' => 'string', 'default' => ''],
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
        $accent = mymmo_cards_color((string) ($attrs['accent'] ?? ''));
        if ($accent !== '') {
            $stijl[] = '--mk-sk-accent:' . $accent;
            $klassen[] = 'mymmo-sk--accent';
        }

        $id = function_exists('wp_unique_id') ? wp_unique_id('mymmo-sk-') : 'mymmo-sk-' . wp_rand();

        $data = [
            'class'              => implode(' ', $klassen),
            'style'              => implode(';', $stijl),
            'data-mymmo-sk'      => '1',
            'data-kavels'        => (string) $kavels,
            'data-min'           => (string) self::MIN,
            'data-max'           => (string) $max,
            'data-sc-maand'      => (string) self::getal($attrs['syndicoachMaand'] ?? 133, 133),
            'data-sc-opstart'    => (string) self::getal($attrs['syndicoachOpstart'] ?? 960, 960),
            'data-sc-licentie'   => (($attrs['licentieMee'] ?? true) === false) ? '0' : '1',
            'data-openvme-kavel' => (string) self::getal($attrs['openvmeKavel'] ?? 4, 4),
            'data-openvme-vast'  => (string) self::getal($attrs['openvmeVast'] ?? 9, 9),
            'data-klein-tot'     => (string) self::getal($attrs['kleinTot'] ?? 6, 6, self::MIN, 200),
            'data-klein-min'     => (string) self::getal($attrs['kleinMin'] ?? 150, 150),
            'data-klein-max'     => (string) self::getal($attrs['kleinMax'] ?? 300, 300),
            'data-midden-tot'    => (string) self::getal($attrs['middenTot'] ?? 15, 15, self::MIN, 200),
            'data-midden-min'    => (string) self::getal($attrs['middenMin'] ?? 18, 18),
            'data-midden-max'    => (string) self::getal($attrs['middenMax'] ?? 28, 28),
            'data-groot-min'     => (string) self::getal($attrs['grootMin'] ?? 13, 13),
            'data-groot-max'     => (string) self::getal($attrs['grootMax'] ?? 24, 24),
        ];

        $bron   = trim((string) ($attrs['bron'] ?? ''));
        $bedrag = self::groot_klassen($attrs);

        $html = '<div ' . self::wikkel($data) . '>'
            . '<div class="mymmo-sk-vak">'
            . self::vragen($id, $kavels)
            . '<div class="mymmo-sk-resultaat" data-sk="resultaat" tabindex="-1" hidden>'
            . '<div class="mymmo-sk-cijfers" aria-live="polite">'
            . '<p class="mymmo-sk-kop"><strong data-sk="kop"></strong></p>'
            . '<div class="mymmo-sk-tegels">'
            . self::tegel('nu', 'Wat jullie nu betalen', $bedrag)
            . self::tegel('syndicoach', 'Met Syndicoach', $bedrag)
            . self::tegel('openvme', 'Zelf beheren met OpenVME', $bedrag)
            . '</div>'
            . '<ul class="mymmo-sk-zinnen">'
            . '<li class="mymmo-sk-zin" data-sk-rij="opstart" hidden><span data-sk="opstart"></span></li>'
            . '<li class="mymmo-sk-zin" data-sk-rij="markt" hidden><span data-sk="markt"></span></li>'
            . '</ul>'
            . '</div>'
            . '<div class="mymmo-sk-uitkomsten">' . $uitkomsten . '</div>'
            . ($bron !== '' ? '<p class="' . esc_attr(self::klein_klassen()) . '">' . esc_html($bron) . '</p>' : '')
            . '<div class="mymmo-sk-knoppen"><button type="button" class="mymmo-sk-terug" data-sk="opnieuw">Opnieuw vergelijken</button></div>'
            . '</div>'
            . '</div>';

        return $html . '</div>';
    }

    /** Een tegel van het resultaat, zoals de tegels van de offerte. */
    private static function tegel(string $naam, string $label, string $bedragKlassen): string {
        return '<div class="mymmo-sk-tegel" data-tegel="' . esc_attr($naam) . '">'
            . '<p class="mymmo-sk-tegellabel"><span>' . esc_html($label) . '</span>'
            . '<span class="mymmo-sk-badge" data-sk="' . esc_attr($naam) . '-badge" hidden></span></p>'
            . '<p class="mymmo-sk-tegelbedrag"><strong class="' . esc_attr($bedragKlassen) . '" data-sk="' . esc_attr($naam) . '-bedrag"></strong></p>'
            . '<p class="mymmo-sk-tegeltekst" data-sk="' . esc_attr($naam) . '-tekst"></p>'
            . '</div>';
    }

    /**
     * De drie stappen. Er staat er telkens een; het script toont de volgende.
     * Zonder JavaScript staat enkel de eerste stap er, en rekent er niets.
     */
    private static function vragen(string $id, int $kavels): string {
        $streep = '<span class="mymmo-sk-streep"></span>';

        return '<form class="mymmo-sk-vragen" data-sk="vragen" novalidate>'
            . '<div class="mymmo-sk-voortgang">'
            . '<p class="mymmo-sk-stapnr" data-sk="stapnr">Stap 1 van 3</p>'
            . '<div class="mymmo-sk-balk" data-sk="balk" aria-hidden="true">' . $streep . $streep . $streep . '</div>'
            . '</div>'

            // 1. Het aantal
            . '<div class="mymmo-sk-stapblok" data-stapblok="1">'
            . '<p class="mymmo-sk-vraagtitel" id="' . esc_attr($id) . '-v1" tabindex="-1"><strong>Hoeveel appartementen en handelsruimtes telt jullie gebouw?</strong></p>'
            . '<p class="mymmo-sk-hulp">Garages en bergingen tel je niet mee.</p>'
            . '<div class="mymmo-sk-teller" role="group" aria-labelledby="' . esc_attr($id) . '-v1">'
            . '<button type="button" class="mymmo-sk-stap mymmo-sk-stap--min" data-stap="-1" aria-label="Eén appartement minder"' . ($kavels <= self::MIN ? ' disabled' : '') . '></button>'
            . '<span class="mymmo-sk-aantal" data-sk="aantal" aria-live="polite">' . $kavels . '</span>'
            . '<button type="button" class="mymmo-sk-stap mymmo-sk-stap--plus" data-stap="1" aria-label="Eén appartement meer"></button>'
            . '</div>'
            . '<div class="mymmo-sk-knoppen">'
            . '<button type="button" class="mymmo-sk-knop wp-element-button" data-naar="2">Volgende</button>'
            . '</div>'
            . '</div>'

            // 2. Zelf of uit handen: een klik is een keuze en gaat meteen door.
            . '<div class="mymmo-sk-stapblok" data-stapblok="2" hidden>'
            . '<p class="mymmo-sk-vraagtitel" id="' . esc_attr($id) . '-v2" tabindex="-1"><strong>Hoe willen jullie het beheer regelen?</strong></p>'
            . '<div class="mymmo-sk-opties" role="group" aria-labelledby="' . esc_attr($id) . '-v2">'
            . '<button type="button" class="mymmo-sk-optie" data-wil="zelf" aria-pressed="false">'
            . '<strong>Zelf beheren</strong>'
            . '<span>Jullie houden het beheer in eigen handen. Syndicoach helpt bij de lastige taken.</span>'
            . '</button>'
            . '<button type="button" class="mymmo-sk-optie" data-wil="overnemen" aria-pressed="false">'
            . '<strong>Alles uit handen geven</strong>'
            . '<span>Een erkende syndicus neemt het dagelijks beheer over.</span>'
            . '</button>'
            . '</div>'
            . '<div class="mymmo-sk-knoppen">'
            . '<button type="button" class="mymmo-sk-terug" data-naar="1">Vorige</button>'
            . '</div>'
            . '</div>'

            // 3. Het bedrag, of "Ik weet het niet"
            . '<div class="mymmo-sk-stapblok" data-stapblok="3" hidden>'
            . '<p class="mymmo-sk-vraagtitel" id="' . esc_attr($id) . '-v3" tabindex="-1"><label for="' . esc_attr($id) . '-bedrag"><strong>Wat betalen jullie nu per jaar aan de syndicus?</strong></label></p>'
            . '<div class="mymmo-sk-schakel" role="group" aria-label="Voor wie geldt het bedrag?">'
            . '<button type="button" class="mymmo-sk-schakelknop" data-per="gebouw" aria-pressed="true">Voor het hele gebouw</button>'
            . '<button type="button" class="mymmo-sk-schakelknop" data-per="appartement" aria-pressed="false">Per appartement</button>'
            . '</div>'
            . '<span class="mymmo-sk-veld">'
            . '<span class="mymmo-sk-munt" aria-hidden="true">€</span>'
            . '<input class="mymmo-sk-invoer" type="text" inputmode="decimal" autocomplete="off" id="' . esc_attr($id) . '-bedrag" data-sk="bedrag" placeholder="bijvoorbeeld 2.400" aria-describedby="' . esc_attr($id) . '-hulp ' . esc_attr($id) . '-fout">'
            . '</span>'
            . '<p class="mymmo-sk-hulp" id="' . esc_attr($id) . '-hulp">Kijk in je jaarafrekening naar het ereloon of de beheerskosten van de syndicus. Niet je maandelijks voorschot: daar zitten ook verzekering, schoonmaak en energie in.</p>'
            . '<p class="mymmo-sk-fout" id="' . esc_attr($id) . '-fout" data-sk="fout" aria-live="polite" hidden>Vul een bedrag in, of kies Ik weet het niet.</p>'
            . '<div class="mymmo-sk-knoppen">'
            . '<button type="submit" class="mymmo-sk-knop wp-element-button">Toon mijn vergelijking</button>'
            . '<button type="button" class="mymmo-sk-weetniet" data-sk="onbekend">Ik weet het niet</button>'
            . '<button type="button" class="mymmo-sk-terug" data-naar="2">Vorige</button>'
            . '</div>'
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
     * De klassen van de bron onder de knop: de lettergrootte van het thema die
     * het dichtst bij 12px ligt (David, 2026-12-22). Een maat zelf zetten mag
     * niet (geen typografie in een component); kiezen uit de maten van het
     * thema wel. De eerste maat van de lijst bleek op syndicoach.be de
     * grootste te zijn, dus kiezen we op de maat zelf, niet op de volgorde.
     */
    private static function klein_klassen(): string {
        $klein = self::klein_slug();

        return 'mymmo-sk-noot' . ($klein !== '' ? ' has-' . $klein . '-font-size' : '');
    }

    /** De slug van de themamaat die het dichtst bij 12px (0,75rem) ligt. */
    public static function klein_slug(): string {
        if (!function_exists('wp_get_global_settings')) {
            return '';
        }

        $lagen = wp_get_global_settings(['typography', 'fontSizes']);
        $beste = '';
        $afstand = INF;
        foreach (['default', 'theme', 'custom'] as $laag) {
            foreach ((is_array($lagen[$laag] ?? null) ? $lagen[$laag] : []) as $rij) {
                $slug = sanitize_title((string) ($rij['slug'] ?? ''));
                $rem  = self::naar_rem((string) ($rij['size'] ?? ''));
                if ($slug === '' || $rem === null) {
                    continue;
                }
                $d = abs($rem - 0.75);
                if ($d < $afstand) {
                    $afstand = $d;
                    $beste   = $slug;
                }
            }
        }

        return $beste;
    }

    /**
     * De eerste maat in een waarde als "0.875rem", "14px" of
     * "clamp(0.875rem, ..., 1rem)", in rem. Null als er geen in staat.
     */
    private static function naar_rem(string $maat): ?float {
        if (!preg_match('/(\d*\.?\d+)\s*(px|rem|em)/i', $maat, $m)) {
            return null;
        }
        $getal = (float) $m[1];

        return strtolower($m[2]) === 'px' ? $getal / 16 : $getal;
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
