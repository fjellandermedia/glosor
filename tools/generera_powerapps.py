#!/usr/bin/env python3
"""Genererar lärarappen i Power Apps: YAML för skärmarna och App.Formulas.

Kör:  python3 tools/generera_powerapps.py

Skriver:
  powerapps/<n>-<skärm>.yaml            hela skärmen ("Screens: ..."), klistras in i trädvyn
  powerapps/kontroller/<n>-<skärm>.yaml bara kontrollerna, om Studio inte tar emot hela skärmar
  powerapps/App.Formulas.txt            named formulas, engelsk formelsyntax (, och ;)
  powerapps/App.Formulas.sv.txt         samma med svensk syntax (; och ;;)

Flödet i appen:
  scrGrupper   välj en av dina grupper eller skapa en ny
  scrGruppInst namn, skola, språk och vilka lärare som delar gruppen
  scrGrupp     gruppens gloslistor: ny, redigera, kopiera till annan grupp, dölj, ta bort
  scrLista     skapa/redigera en lista. Valfri bok + kapitel visar kapitlets glosbank.

Appen använder moderna kontroller och containrar med automatisk layout, i samma stil som
skärmarna ni själva justerat (sidhuvud med tillbakaknapp och stor rubrik, vita kort).
Alla färger kommer från den namngivna formeln Tema i App.Formulas.
"""
import re
from pathlib import Path

ROT = Path(__file__).resolve().parent.parent
UT = ROT / "powerapps"

# ---------- Kontrolltyper (som Power Apps Studio i er miljö skriver dem) ----------
CONTAINER = "GroupContainer@1.5.0"
TEXT = "ModernText@1.0.0"
KNAPP = "ModernButton@1.0.0"
INMATNING = "ModernTextInput@1.1.3"
KOMBO = "ModernCombobox@1.1.2"
KRYSS = "ModernCheckbox@1.0.2"
GALLERI = "Gallery@2.15.0"
GALLERI_VARIANT = "BrowseLayout_Vertical_TwoTextOneImageVariant_ver5.0"
REKTANGEL = "Rectangle@2.3.0"

# ---------- Färgschemat ----------
# Ändra här (och generera om), eller direkt i App.Formulas i appen.
TEMA = [
    ("Primar", "#2F5BD3", "knappar, sidhuvud, länkar"),
    ("PrimarLjus", "#E7EDFC", "tipsruta, markeringar"),
    ("Bakgrund", "#F4F6FB", "skärmarnas bakgrund"),
    ("Yta", "#FFFFFF", "kort/paneler"),
    ("Linje", "#DDE2EC", "ramar och avdelare"),
    ("Brodtext", "#1C2333", "vanlig text"),
    ("TextDampad", "#5B6578", "hjälptexter"),
    ("TextPaPrimar", "#FFFFFF", "text på sidhuvudet"),
    ("Fel", "#C62828", "varningar"),
    ("GenusF", "#D32F2F", "femininum"),
    ("GenusM", "#1F5FD1", "maskulinum"),
    ("GenusN", "#168A3D", "neutrum"),
]

SPRAKVAL = [
    ("en", "Engelska"),
    ("es", "Spanska"),
    ("fr", "Franska"),
    ("de", "Tyska"),
    ("it", "Italienska"),
    ("pt", "Portugisiska"),
    ("la", "Latin"),
    ("fi", "Finska"),
]

GENUS_ARTIKLAR = [
    ("es", ["el", "los", "un"], ["la", "las", "una"], []),
    ("fr", ["le", "un"], ["la", "une"], []),
    ("de", ["der"], ["die", "eine"], ["das"]),
    ("it", ["il", "lo", "un", "uno"], ["la", "una"], []),
    ("pt", ["o", "um"], ["a", "uma"], []),
]


# ---------- Formel-hjälp ----------


def genusfarg(x, standard="Tema.Brodtext"):
    return f'Switch({x}, "f", Tema.GenusF, "m", Tema.GenusM, "n", Tema.GenusN, {standard})'


def genustext(x):
    return f'Switch({x}, "m", "mask.", "f", "fem.", "n", "neutr.", "genus")'


def nasta_genus(x):
    return f'Switch({x}, "m", "f", "f", "n", "n", "", "m")'


def genusforslag(ord_x):
    return (
        f"Coalesce(LookUp(GenusArtiklar, Sprak = varGrupp.Sprak && "
        f'Artikel = Lower(First(Split(Trim({ord_x}), " ")).Value), Genus), "")'
    )


SPRAKNAMN = "Coalesce(LookUp(Sprakval, Kod = {x}).Namn, {x})"


# ---------- Kontroller ----------


def ctl(namn, typ, props, children=None, variant=None):
    return {"namn": namn, "typ": typ, "variant": variant, "props": props, "children": children or []}


def behallare(namn, riktning, children, **p):
    """Container med automatisk layout. riktning: 'v' (lodrät) eller 'h' (vågrät)."""
    props = {
        "LayoutDirection": "LayoutDirection.Vertical" if riktning == "v" else "LayoutDirection.Horizontal",
        "LayoutAlignItems": "LayoutAlignItems.Stretch",
        "LayoutGap": 8,
        "Fill": "RGBA(0, 0, 0, 0)",
        "DropShadow": "DropShadow.None",
    }
    props.update(p)
    return ctl(namn, CONTAINER, props, [c for c in children if c], variant="AutoLayout")


def kort(namn, children, **p):
    """Vit panel med ram och rundade hörn."""
    props = dict(
        Fill="Tema.Yta",
        BorderColor="Tema.Linje",
        BorderThickness=1,
        RadiusTopLeft=12,
        RadiusTopRight=12,
        RadiusBottomLeft=12,
        RadiusBottomRight=12,
        PaddingTop=16,
        PaddingBottom=16,
        PaddingLeft=16,
        PaddingRight=16,
        LayoutGap=8,
        LayoutOverflowY="LayoutOverflow.Scroll",
    )
    props.update(p)
    return behallare(namn, "v", children, **props)


def rad(namn, children, hojd=40, **p):
    props = dict(Height=hojd, LayoutMinHeight=hojd, LayoutMaxHeight=hojd)
    props.update(p)
    return behallare(namn, "h", children, **props)


def text(namn, txt, hojd=28, storlek=12, fet=False, farg="Tema.Brodtext", **p):
    props = {"Text": txt, "Size": storlek, "Color": farg, "Height": hojd}
    if fet:
        props["FontWeight"] = "FontWeight.Semibold" if fet is True else fet
    props.update(p)
    return ctl(namn, TEXT, props)


def rubrik(namn, txt, **p):
    return text(namn, txt, hojd=30, storlek=14, fet=True, **p)


def etikett(namn, txt, **p):
    return text(namn, txt, hojd=22, storlek=11, fet=True, farg="Tema.TextDampad", **p)


def hjalptext(namn, txt, **p):
    props = dict(AutoHeight="true")
    props.update(p)
    return text(namn, txt, hojd=22, storlek=10, farg="Tema.TextDampad", **props)


def knapp(namn, txt, onselect, sekundar=False, ikon=None, **p):
    props = {
        "Text": txt,
        "OnSelect": onselect,
        "Appearance": "ButtonAppearance.Secondary" if sekundar else "ButtonAppearance.Primary",
        "BasePaletteColor": "Tema.Primar",
        "Height": 40,
    }
    if ikon:
        props["Icon"] = f'"{ikon}"'
        props["IconStyle"] = "IconStyle.Filled"
    props.update(p)
    return ctl(namn, KNAPP, props)


def inmatning(namn, platshallare="", varde='""', **p):
    props = {"Default": varde, "Placeholder": f'"{platshallare}"', "Height": 40}
    props.update(p)
    return ctl(namn, INMATNING, props)


def kombo(namn, items, visa, platshallare="", flera=False, **p):
    props = {
        "Items": items,
        "ItemDisplayText": visa,
        "SelectMultiple": "true" if flera else "false",
        "InputTextPlaceholder": f'"{platshallare}"',
        "Height": 40,
    }
    props.update(p)
    return ctl(namn, KOMBO, props)


def kryss(namn, etikett_, **p):
    props = {"Label": etikett_, "Height": 36}
    props.update(p)
    return ctl(namn, KRYSS, props)


def galleri(namn, items, mallhojd, children, **p):
    props = {
        "Items": items,
        "TemplateSize": mallhojd,
        "TemplatePadding": 0,
        "FillPortions": 1,
        "LayoutMinHeight": 160,
        "Fill": "RGBA(0, 0, 0, 0)",
        "BorderThickness": 0,
        "ShowScrollbar": "true",
    }
    props.update(p)
    return ctl(namn, GALLERI, props, children, variant=GALLERI_VARIANT)


def avdelare(namn):
    return ctl(
        namn,
        REKTANGEL,
        {
            "X": 0,
            "Y": "Parent.TemplateHeight - 1",
            "Width": "Parent.TemplateWidth",
            "Height": 1,
            "Fill": "Tema.Linje",
        },
    )


def pos(x, y, w, h):
    return {"X": x, "Y": y, "Width": w, "Height": h}


def sidhuvud(prefix, titel, tillbaka=None):
    """Blått sidhuvud. tillbaka = (knapptext, OnSelect) ger en tillbakaknapp ovanför rubriken."""
    if not tillbaka:
        return rad(
            f"con{prefix}Huvud",
            [
                text(
                    f"txt{prefix}Titel",
                    titel,
                    hojd=48,
                    storlek=34,
                    fet="FontWeight.Bold",
                    farg="Tema.TextPaPrimar",
                    FillPortions=1,
                    AutoHeight="true",
                ),
            ],
            hojd=72,
            Fill="Tema.Primar",
            LayoutAlignItems="LayoutAlignItems.Center",
            PaddingLeft=24,
            PaddingRight=24,
            LayoutMaxHeight=100,
        )
    knapptext, onselect = tillbaka
    return behallare(
        f"con{prefix}Huvud",
        "v",
        [
            ctl(
                f"btn{prefix}Tillbaka",
                KNAPP,
                {
                    "Text": knapptext,
                    "OnSelect": onselect,
                    "Align": "Align.Left",
                    "Appearance": "ButtonAppearance.Transparent",
                    "BasePaletteColor": "Tema.Primar",
                    "Color": "Tema.TextPaPrimar",
                    "Icon": '"ArrowLeft"',
                    "IconStyle": "IconStyle.Filled",
                    "Height": 25,
                    "Width": 320,
                },
            ),
            text(
                f"txt{prefix}Titel",
                titel,
                hojd=36,
                storlek=30,
                fet="FontWeight.Bold",
                farg="Tema.TextPaPrimar",
                FillPortions=1,
                AutoHeight="true",
                PaddingLeft=12,
                Wrap="false",
            ),
        ],
        Fill="Tema.Primar",
        Height=72,
        LayoutMaxHeight=100,
        LayoutAlignItems="LayoutAlignItems.Start",
        LayoutGap=0,
        PaddingTop=10,
        PaddingBottom=4,
        PaddingLeft=10,
        PaddingRight=24,
    )


def skarm(prefix, titel, innehall, tillbaka=None):
    """Hela skärmen: en container som fyller skärmen, med sidhuvud och innehåll."""
    return behallare(
        f"con{prefix}",
        "v",
        [sidhuvud(prefix, titel, tillbaka), innehall],
        X=0,
        Y=0,
        Width="Parent.Width",
        Height="Parent.Height",
        Fill="Tema.Bakgrund",
        LayoutGap=0,
    )


def kropp(namn, children, riktning="h", **p):
    props = dict(
        FillPortions=1,
        PaddingTop=16,
        PaddingBottom=16,
        PaddingLeft=16,
        PaddingRight=16,
        LayoutGap=16,
    )
    props.update(p)
    return behallare(namn, riktning, children, **props)


def genusknapp(namn, genus_x, onselect, **p):
    props = dict(
        Appearance=f"If(IsBlank({genus_x}), ButtonAppearance.Secondary, ButtonAppearance.Primary)",
        BasePaletteColor=genusfarg(genus_x, "Tema.Primar"),
        Height=30,
        Width=78,
    )
    props.update(p)
    return ctl(namn, KNAPP, dict(Text=genustext(genus_x), OnSelect=onselect, **props))


def kryssknapp(namn, onselect, **p):
    props = dict(Appearance="ButtonAppearance.Subtle", BasePaletteColor="Tema.Primar", Height=30, Width=38, Text='"✕"')
    props.update(p)
    return ctl(namn, KNAPP, dict(OnSelect=onselect, **props))


# =====================================================================
# Skärm 1: scrGrupper – välj grupp
# =====================================================================

LADDA_MINA_GRUPPER = """ClearCollect(
    colMinaGrupper,
    Filter(
        ForAll(
            Filter(glosor_gruppagare, Title = MinEpost) As agare,
            LookUp(glosor_grupper, ID = agare.GruppID)
        ),
        !IsBlank(ID)
    )
)"""


def skarm_grupper():
    G = "ThisItem"
    galleri_ = galleri(
        "galGrupper",
        "Sort(Filter(colMinaGrupper, Aktiv || chkVisaArkiverade.Checked), Title)",
        84,
        [
            text(
                "txtGNamn",
                f"{G}.Title",
                hojd=32,
                storlek=18,
                fet="FontWeight.Bold",
                farg=f"If({G}.Aktiv, Tema.Brodtext, Tema.TextDampad)",
                **pos(16, 12, "Max(200, Parent.TemplateWidth - 200)", 32),
            ),
            text(
                "txtGMeta",
                f'{G}.SkolaNamn & " · " & {SPRAKNAMN.format(x=G + ".Sprak")} & If({G}.Aktiv, "", " · ARKIVERAD")',
                storlek=13,
                farg="Tema.TextDampad",
                **pos(16, 46, "Max(200, Parent.TemplateWidth - 200)", 24),
            ),
            knapp(
                "btnGOppna",
                '"Öppna"',
                "Select(Parent)",
                ikon="ChevronRight",
                **pos("Parent.TemplateWidth - 156", 22, 140, 40),
            ),
            avdelare("rectGLinje"),
        ],
        OnSelect="Set(varGrupp, ThisItem);\nNavigate(scrGrupp, ScreenTransition.None)",
    )
    innehall = kropp(
        "conGrpKropp",
        [
            text("txtGrpHej", '"Hej " & User().FullName & "! Välj den grupp du vill arbeta med, eller skapa en ny."', hojd=40, storlek=16),
            rad(
                "conGrpVerktyg",
                [
                    kryss("chkVisaArkiverade", '"Visa arkiverade grupper"', FillPortions=1),
                    knapp(
                        "btnNyGrupp",
                        '"Ny grupp"',
                        "Set(varRedigeraGrupp, Blank());\nNavigate(scrGruppInst, ScreenTransition.None)",
                        ikon="Add",
                        Width=160,
                    ),
                ],
                LayoutAlignItems="LayoutAlignItems.Center",
            ),
            kort(
                "conGrpLista",
                [
                    rubrik("txtGrpMina", '"Mina grupper (" & CountRows(galGrupper.AllItems) & ")"'),
                    hjalptext(
                        "txtGrpTom",
                        '"Du är inte med i någon grupp än. Skapa en ny grupp – eller be en kollega lägga till dig i sin grupp under Gruppinställningar."',
                        Visible="CountRows(galGrupper.AllItems) = 0",
                    ),
                    galleri_,
                ],
                FillPortions=1,
            ),
            hjalptext("txtGrpWebb", '"Elevernas övningssida: " & WebbAdress'),
        ],
        riktning="v",
        PaddingLeft=32,
        PaddingRight=32,
        PaddingTop=24,
    )
    return "scrGrupper", {"Fill": "Tema.Bakgrund", "OnVisible": LADDA_MINA_GRUPPER}, [
        skarm("Grp", '"Glosor – lärarverktyg"', innehall)
    ]


# =====================================================================
# Skärm 2: scrGruppInst – skapa grupp / gruppinställningar
# =====================================================================

NY = "IsBlank(varRedigeraGrupp)"
SENASTE_GRUPP = "First(Sort(colMinaGrupper, ID, SortOrder.Descending))"

SPARA_GRUPP = """If(
    IsBlank(varRedigeraGrupp),
    Set(
        varGrupp,
        Patch(
            glosor_grupper,
            Defaults(glosor_grupper),
            {
                Title: Trim(txtGruppNamn.Text),
                SkolaID: cmbSkola.Selected.ID,
                SkolaNamn: cmbSkola.Selected.Title,
                Sprak: cmbGruppSprak.Selected.Kod,
                Aktiv: chkGruppAktiv.Checked
            }
        )
    );
    If(
        IsBlank(varGrupp.ID),
        Notify("Gruppen kunde inte sparas: " & First(Errors(glosor_grupper)).Message, NotificationType.Error),
        Patch(glosor_gruppagare, Defaults(glosor_gruppagare), { Title: MinEpost, GruppID: varGrupp.ID, Namn: User().FullName });
        Collect(colMinaGrupper, varGrupp);
        Notify("Gruppen är skapad. Nu kan du lägga in gloslistor.", NotificationType.Success);
        Navigate(scrGrupp, ScreenTransition.None)
    ),
    With(
        {
            sparad: Patch(
                glosor_grupper,
                LookUp(glosor_grupper, ID = varRedigeraGrupp.ID),
                {
                    Title: Trim(txtGruppNamn.Text),
                    SkolaID: cmbSkola.Selected.ID,
                    SkolaNamn: cmbSkola.Selected.Title,
                    Aktiv: chkGruppAktiv.Checked
                }
            )
        },
        If(
            IsBlank(sparad.ID),
            Notify("Något gick fel: " & First(Errors(glosor_grupper)).Message, NotificationType.Error),
            Set(varGrupp, sparad);
            Set(varRedigeraGrupp, sparad);
            RemoveIf(colMinaGrupper, ID = sparad.ID);
            Collect(colMinaGrupper, sparad);
            Notify("Ändringarna är sparade.", NotificationType.Success)
        )
    )
)"""

TA_BORT_AGARE = """With(
    { jag: ThisItem.Title = MinEpost },
    Remove(glosor_gruppagare, ThisItem);
    If(
        jag,
        RemoveIf(colMinaGrupper, ID = varRedigeraGrupp.ID);
        Notify("Du har lämnat gruppen.", NotificationType.Success);
        Navigate(scrGrupper, ScreenTransition.None)
    )
)"""

LAGG_TILL_AGARE = """Patch(
    glosor_gruppagare,
    Defaults(glosor_gruppagare),
    { Title: Lower(ThisItem.UserPrincipalName), GruppID: varRedigeraGrupp.ID, Namn: ThisItem.DisplayName }
);
Notify(ThisItem.DisplayName & " kan nu arbeta med gruppen.", NotificationType.Success)"""

FINNS_REDAN = "!IsBlank(LookUp(galAgare.AllItems, Title = Lower(ThisItem.UserPrincipalName)))"


def skarm_grupp_inst():
    uppgifter = kort(
        "conGinUppgifter",
        [
            rubrik("txtGinRubrik", '"Gruppen"'),
            etikett("txtGinNamnEt", '"Namn"'),
            inmatning(
                "txtGruppNamn",
                "t.ex. 8B spanska",
                varde=f'If({NY}, "", varRedigeraGrupp.Title)',
            ),
            etikett("txtGinSkolaEt", '"Skola"'),
            kombo(
                "cmbSkola",
                "Sort(info_instanser, Title)",
                "ThisItem.Title",
                "Välj skola",
                DefaultSelectedItems=f"Filter(info_instanser, ID = If({NY}, {SENASTE_GRUPP}.SkolaID, varRedigeraGrupp.SkolaID))",
            ),
            etikett("txtGinSprakEt", '"Språk"'),
            kombo(
                "cmbGruppSprak",
                "Sprakval",
                "ThisItem.Namn",
                "Välj språk",
                DefaultSelectedItems=f"Filter(Sprakval, Kod = If({NY}, {SENASTE_GRUPP}.Sprak, varRedigeraGrupp.Sprak))",
                DisplayMode=f"If({NY}, DisplayMode.Edit, DisplayMode.Disabled)",
            ),
            hjalptext(
                "txtGinSprakInfo",
                '"Språket kan inte ändras när gruppen är skapad. Gloslistorna och glosbanken hör till språket."',
                Visible=f"!{NY}",
            ),
            kryss(
                "chkGruppAktiv",
                '"Aktiv – gruppen syns för eleverna på webbsidan"',
                Default=f"If({NY}, true, varRedigeraGrupp.Aktiv)",
            ),
            hjalptext(
                "txtGinAktivInfo",
                '"Avmarkera när gruppen är klar (t.ex. vid läsårsslut). Den döljs då för eleverna och hamnar under Arkiverade grupper i appen."',
            ),
            knapp(
                "btnSparaGrupp",
                f'If({NY}, "Skapa gruppen", "Spara ändringar")',
                SPARA_GRUPP,
                Height=48,
                DisplayMode=(
                    "If(!IsBlank(Trim(txtGruppNamn.Text)) && !IsBlank(cmbSkola.Selected.ID) && "
                    "!IsBlank(cmbGruppSprak.Selected.Kod), DisplayMode.Edit, DisplayMode.Disabled)"
                ),
            ),
            hjalptext(
                "txtGinNyInfo",
                '"När gruppen är skapad kan du lägga till kollegor som ska dela den med dig."',
                Visible=NY,
            ),
        ],
        FillPortions=1,
        LayoutMinWidth=340,
    )

    agare = galleri(
        "galAgare",
        "Sort(Filter(glosor_gruppagare, GruppID = varRedigeraGrupp.ID), Namn)",
        56,
        [
            text("txtAgNamn", "Coalesce(ThisItem.Namn, ThisItem.Title)", fet=True, **pos(12, 6, "Parent.TemplateWidth - 170", 24)),
            text(
                "txtAgEpost",
                "ThisItem.Title",
                storlek=10,
                farg="Tema.TextDampad",
                **pos(12, 30, "Parent.TemplateWidth - 170", 20),
            ),
            knapp(
                "btnAgTaBort",
                'If(ThisItem.Title = MinEpost, "Lämna gruppen", "Ta bort")',
                TA_BORT_AGARE,
                sekundar=True,
                Visible="CountRows(galAgare.AllItems) > 1",
                **pos("Parent.TemplateWidth - 150", 10, 140, 36),
            ),
            avdelare("rectAgLinje"),
        ],
        LayoutMinHeight=120,
    )
    sok = galleri(
        "galSokLarare",
        "If(Len(varSokLarare) >= 2, Office365Users.SearchUserV2({ searchTerm: varSokLarare, top: 10 }).value)",
        56,
        [
            text("txtSokNamn", "ThisItem.DisplayName", fet=True, **pos(12, 6, "Parent.TemplateWidth - 170", 24)),
            text(
                "txtSokEpost",
                'ThisItem.Mail & If(IsBlank(ThisItem.Department), "", " · " & ThisItem.Department)',
                storlek=10,
                farg="Tema.TextDampad",
                **pos(12, 30, "Parent.TemplateWidth - 170", 20),
            ),
            knapp(
                "btnSokLaggTill",
                f'If({FINNS_REDAN}, "Redan med", "Lägg till")',
                LAGG_TILL_AGARE,
                ikon="PersonAdd",
                DisplayMode=f"If({FINNS_REDAN}, DisplayMode.Disabled, DisplayMode.Edit)",
                **pos("Parent.TemplateWidth - 150", 10, 140, 36),
            ),
            avdelare("rectSokLinje"),
        ],
        LayoutMinHeight=120,
    )
    larare = kort(
        "conGinLarare",
        [
            rubrik("txtGinLarare", '"Lärare i gruppen"'),
            hjalptext(
                "txtGinLarareInfo",
                '"Alla lärare i gruppen ser gruppen i appen och kan skapa, ändra, kopiera och ta bort gruppens gloslistor."',
            ),
            agare,
            rubrik("txtGinLaggTill", '"Lägg till en kollega"'),
            rad(
                "conGinSok",
                [
                    inmatning("txtSokLarare", "Sök på namn eller e-post", FillPortions=1),
                    knapp(
                        "btnSokLarare",
                        '"Sök"',
                        "Set(varSokLarare, Trim(txtSokLarare.Text))",
                        sekundar=True,
                        ikon="Search",
                        Width=110,
                    ),
                ],
            ),
            sok,
        ],
        FillPortions=1,
        LayoutMinWidth=340,
        Visible=f"!{NY}",
    )
    innehall = kropp("conGinKropp", [uppgifter, larare])
    tillbaka = (
        f'If({NY}, "Tillbaka till mina grupper", "Tillbaka till " & varRedigeraGrupp.Title)',
        f"If({NY}, Navigate(scrGrupper, ScreenTransition.None), Navigate(scrGrupp, ScreenTransition.None))",
    )
    onvisible = (
        'Set(varSokLarare, "");\n'
        "Reset(txtGruppNamn);\nReset(cmbSkola);\nReset(cmbGruppSprak);\nReset(chkGruppAktiv);\nReset(txtSokLarare)"
    )
    return "scrGruppInst", {"Fill": "Tema.Bakgrund", "OnVisible": onvisible}, [
        skarm("Gin", f'If({NY}, "Ny grupp", "Gruppinställningar")', innehall, tillbaka)
    ]


# =====================================================================
# Skärm 3: scrGrupp – gruppens gloslistor
# =====================================================================

ANTAL_GLOSOR = "IfError(CountRows(Table(ParseJSON(ThisItem.Glosor))), 0)"
BOK_KAPITEL = (
    'If(ThisItem.BokID > 0, " · " & LookUp(glosor_bocker, ID = ThisItem.BokID).Title & '
    'If(ThisItem.KapitelID > 0, ", " & LookUp(glosor_kapitel, ID = ThisItem.KapitelID).Title, ""), "")'
)

KOPIERA = """With(
    { till: cmbKopieraTill.Selected },
    If(
        IsBlank(till.ID),
        Notify("Välj en grupp att kopiera till.", NotificationType.Warning),
        With(
            {
                kopia: Patch(
                    glosor_gloslistor,
                    Defaults(glosor_gloslistor),
                    {
                        Title: If(till.ID = varGrupp.ID, "Kopia av " & varKopiera.Title, varKopiera.Title),
                        Beskrivning: varKopiera.Beskrivning,
                        GruppID: till.ID,
                        Sprak: varKopiera.Sprak,
                        BokID: varKopiera.BokID,
                        KapitelID: varKopiera.KapitelID,
                        Glosor: varKopiera.Glosor,
                        Aktiv: varKopiera.Aktiv,
                        LarareNamn: User().FullName,
                        LarareEpost: MinEpost
                    }
                )
            },
            If(
                IsBlank(kopia.ID),
                Notify("Något gick fel: " & First(Errors(glosor_gloslistor)).Message, NotificationType.Error),
                Notify("Listan är kopierad till " & till.Title & ".", NotificationType.Success);
                Set(varKopiera, Blank())
            )
        )
    )
)"""

TA_BORT_LISTA = """If(
    varTaBortID = ThisItem.ID,
    Remove(glosor_gloslistor, ThisItem);
    Set(varTaBortID, 0),
    Set(varTaBortID, ThisItem.ID)
)"""

ELEVLANK = 'WebbAdress & "?grupp=" & varGrupp.ID'


def skarm_grupp():
    T = "Max(200, Parent.TemplateWidth - 500)"
    listor = galleri(
        "galListor",
        "Sort(Filter(glosor_gloslistor, GruppID = varGrupp.ID), ID, SortOrder.Descending)",
        92,
        [
            text(
                "txtLTitel",
                "ThisItem.Title",
                hojd=30,
                storlek=16,
                fet="FontWeight.Bold",
                farg="If(ThisItem.Aktiv, Tema.Brodtext, Tema.TextDampad)",
                **pos(16, 14, T, 30),
            ),
            text(
                "txtLMeta",
                f'{ANTAL_GLOSOR} & " glosor" & {BOK_KAPITEL} & " · " & Text(ThisItem.Created, "yyyy-mm-dd") & " " & ThisItem.LarareNamn'
                ' & If(ThisItem.Aktiv, "", " · DOLD för eleverna") & If(IsBlank(ThisItem.Beskrivning), "", " · " & ThisItem.Beskrivning)',
                storlek=12,
                farg="Tema.TextDampad",
                **pos(16, 48, T, 28),
            ),
            knapp(
                "btnLRedigera",
                '"Redigera"',
                "Set(varLista, ThisItem);\nNavigate(scrLista, ScreenTransition.None)",
                sekundar=True,
                **pos("Parent.TemplateWidth - 486", 26, 105, 40),
            ),
            knapp(
                "btnLKopiera",
                '"Kopiera…"',
                "Set(varKopiera, ThisItem);\nReset(cmbKopieraTill)",
                sekundar=True,
                **pos("Parent.TemplateWidth - 371", 26, 115, 40),
            ),
            knapp(
                "btnLAktiv",
                'If(ThisItem.Aktiv, "Dölj", "Visa")',
                "Patch(glosor_gloslistor, ThisItem, { Aktiv: !ThisItem.Aktiv })",
                sekundar=True,
                **pos("Parent.TemplateWidth - 246", 26, 90, 40),
            ),
            ctl(
                "btnLTaBort",
                KNAPP,
                dict(
                    Text='If(varTaBortID = ThisItem.ID, "Bekräfta!", "Ta bort")',
                    OnSelect=TA_BORT_LISTA,
                    Appearance="If(varTaBortID = ThisItem.ID, ButtonAppearance.Primary, ButtonAppearance.Secondary)",
                    BasePaletteColor="Tema.Fel",
                    **pos("Parent.TemplateWidth - 146", 26, 130, 40),
                ),
            ),
            avdelare("rectLLinje"),
        ],
    )
    innehall = kropp(
        "conGrKropp",
        [
            rad(
                "conGrVerktyg",
                [
                    text(
                        "txtGrInfo",
                        f'varGrupp.SkolaNamn & " · " & {SPRAKNAMN.format(x="varGrupp.Sprak")}'
                        ' & If(varGrupp.Aktiv, "", " · ARKIVERAD – syns inte för eleverna")',
                        hojd=40,
                        storlek=14,
                        FillPortions=1,
                    ),
                    knapp(
                        "btnGrLank",
                        '"Kopiera elevlänk"',
                        f'Copy({ELEVLANK});\nNotify("Länken är kopierad. Dela den med eleverna.", NotificationType.Success)',
                        sekundar=True,
                        ikon="Link",
                        Width=180,
                    ),
                    knapp(
                        "btnGrInst",
                        '"Gruppinställningar"',
                        "Set(varRedigeraGrupp, varGrupp);\nNavigate(scrGruppInst, ScreenTransition.None)",
                        sekundar=True,
                        ikon="Settings",
                        Width=200,
                    ),
                    knapp(
                        "btnGrNyLista",
                        '"Ny gloslista"',
                        "Set(varLista, Blank());\nNavigate(scrLista, ScreenTransition.None)",
                        ikon="Add",
                        Width=170,
                    ),
                ],
                LayoutAlignItems="LayoutAlignItems.Center",
            ),
            hjalptext(
                "txtGrLank",
                f'"Elevlänk: " & {ELEVLANK} & " – där ser eleverna gruppens aktiva listor överst och kan välja att visa de dolda."',
            ),
            kort(
                "conGrListor",
                [
                    rubrik("txtGrListor", '"Gloslistor (" & CountRows(galListor.AllItems) & ")"'),
                    hjalptext(
                        "txtGrTom",
                        '"Gruppen har inga gloslistor än. Klicka på Ny gloslista."',
                        Visible="CountRows(galListor.AllItems) = 0",
                    ),
                    listor,
                ],
                FillPortions=1,
            ),
        ],
        riktning="v",
    )

    dialog = behallare(
        "conKopiera",
        "v",
        [
            kort(
                "conKopieraKort",
                [
                    rubrik("txtKopieraRubrik", '"Kopiera gloslistan"'),
                    text(
                        "txtKopieraInfo",
                        '"”" & varKopiera.Title & "” kopieras med alla glosor. Kopian är fristående – ändrar du i den ena listan påverkas inte den andra."',
                        AutoHeight="true",
                    ),
                    etikett("txtKopieraTillEt", '"Till grupp"'),
                    kombo(
                        "cmbKopieraTill",
                        "Sort(Filter(colMinaGrupper, Sprak = varGrupp.Sprak), Title)",
                        'ThisItem.Title & " (" & ThisItem.SkolaNamn & ")"',
                        "Välj grupp",
                        DefaultSelectedItems="Filter(colMinaGrupper, ID = varGrupp.ID)",
                    ),
                    hjalptext(
                        "txtKopieraTillInfo",
                        '"Du kan kopiera till alla grupper du är med i som har samma språk. Väljer du samma grupp får kopian namnet ”Kopia av …”."',
                    ),
                    rad(
                        "conKopieraKnappar",
                        [
                            knapp("btnKopieraOk", '"Kopiera"', KOPIERA, ikon="Copy", FillPortions=1),
                            knapp("btnKopieraAvbryt", '"Avbryt"', "Set(varKopiera, Blank())", sekundar=True, FillPortions=1),
                        ],
                    ),
                ],
                Width=480,
                Height=380,
                FillPortions=0,
                LayoutOverflowY="LayoutOverflow.Hide",
            ),
        ],
        X=0,
        Y=0,
        Width="Parent.Width",
        Height="Parent.Height",
        Fill="RGBA(0, 0, 0, 0.45)",
        LayoutAlignItems="LayoutAlignItems.Center",
        LayoutJustifyContent="LayoutJustifyContent.Center",
        Visible="!IsBlank(varKopiera)",
    )
    onvisible = "Set(varTaBortID, 0);\nSet(varKopiera, Blank())"
    return "scrGrupp", {"Fill": "Tema.Bakgrund", "OnVisible": onvisible}, [
        skarm("Gr", "varGrupp.Title", innehall, ('"Byt grupp"', "Navigate(scrGrupper, ScreenTransition.None)")),
        dialog,
    ]


# =====================================================================
# Skärm 4: scrLista – skapa / redigera gloslista
# =====================================================================

LADDA_LISTA = """Set(varSenasteLista, First(Sort(Filter(glosor_gloslistor, GruppID = varGrupp.ID), ID, SortOrder.Descending)));
Set(varBokID, If(IsBlank(varLista), Coalesce(varSenasteLista.BokID, 0), varLista.BokID));
Set(varKapitelID, If(IsBlank(varLista), 0, varLista.KapitelID));
Set(varForslagNamn, "");
With(
    { t: Table(ParseJSON(If(IsBlank(varLista.Glosor), "[]", varLista.Glosor))) },
    ClearCollect(
        colLista,
        ForAll(
            Sequence(CountRows(t)) As n,
            With(
                { g: Index(t, n.Value).Value },
                {
                    Nr: n.Value,
                    Mal: Text(g.m),
                    Svenska: Text(g.s),
                    Genus: Coalesce(Text(g.g), ""),
                    BankID: Coalesce(Value(g.b), 0)
                }
            )
        )
    )
);
Reset(cmbBok);
Reset(cmbKapitel);
Reset(txtListNamn);
Reset(txtListBeskr);
Reset(chkListAktiv);
Reset(txtNyMal);
Reset(txtNySv);
Reset(txtKlistra)"""

NY_LISTA = "IsBlank(varLista)"
KAPITEL = "cmbKapitel.Selected.ID"
UTAN_BOK = "IsBlank(cmbBok.Selected.ID)"
KRAVER_BOK = f"If({UTAN_BOK}, DisplayMode.Disabled, DisplayMode.Edit)"
NASTA_NR = "Coalesce(Max(colLista, Nr), 0) + 1"

SKAPA_BOK = """If(
    !IsBlank(Trim(txtNyBok.Text)),
    Set(varBokID, Patch(glosor_bocker, Defaults(glosor_bocker), { Title: Trim(txtNyBok.Text), Sprak: varGrupp.Sprak }).ID);
    Set(varKapitelID, 0);
    Reset(txtNyBok);
    Reset(cmbBok);
    Reset(cmbKapitel),
    Notify("Skriv bokens namn först.", NotificationType.Warning)
)"""

SKAPA_KAPITEL = """If(
    !IsBlank(Trim(txtNyttKapitel.Text)) && !IsBlank(cmbBok.Selected.ID),
    Set(varBokID, cmbBok.Selected.ID);
    Set(
        varKapitelID,
        Patch(
            glosor_kapitel,
            Defaults(glosor_kapitel),
            {
                Title: Trim(txtNyttKapitel.Text),
                BokID: cmbBok.Selected.ID,
                Ordning: Coalesce(
                    First(Sort(Filter(glosor_kapitel, BokID = cmbBok.Selected.ID), Ordning, SortOrder.Descending)).Ordning,
                    0
                ) + 1
            }
        ).ID
    );
    Reset(txtNyttKapitel);
    Reset(cmbKapitel),
    Notify("Välj bok och skriv kapitlets namn.", NotificationType.Warning)
)"""

FORESLA_NAMN = """If(
    IsBlank(Trim(txtListNamn.Text)) && !IsBlank(cmbKapitel.Selected.ID),
    Set(varForslagNamn, cmbBok.Selected.Title & " – " & cmbKapitel.Selected.Title);
    Reset(txtListNamn)
)"""

BANK = f"If(!IsBlank({KAPITEL}), Filter(glosor_glosor, KapitelID = {KAPITEL}), Filter(glosor_glosor, ID = -1))"

MARKERA_ALLA = """With(
    {
        start: Coalesce(Max(colLista, Nr), 0),
        nya: Filter(galBank.AllItems, !(ID in colLista.BankID))
    },
    Collect(
        colLista,
        ForAll(
            Sequence(CountRows(nya)) As n,
            With(
                { g: Index(nya, n.Value) },
                { Nr: start + n.Value, Mal: g.Title, Svenska: g.Svenska, Genus: Coalesce(g.Genus, ""), BankID: g.ID }
            )
        )
    )
)"""

BANK_IN = f"""If(
    !(ThisItem.ID in colLista.BankID),
    Collect(colLista, {{ Nr: {NASTA_NR}, Mal: ThisItem.Title, Svenska: ThisItem.Svenska, Genus: Coalesce(ThisItem.Genus, ""), BankID: ThisItem.ID }})
)"""

LAGG_TILL_EN = f"""If(
    !IsBlank(Trim(txtNyMal.Text)),
    Collect(
        colLista,
        {{
            Nr: {NASTA_NR},
            Mal: Trim(txtNyMal.Text),
            Svenska: Trim(txtNySv.Text),
            Genus: {genusforslag("txtNyMal.Text")},
            BankID: 0
        }}
    );
    Reset(txtNyMal);
    Reset(txtNySv)
)"""

TOLKA = f"""With(
    {{
        rader: Filter(
            Split(Substitute(txtKlistra.Text, Char(13), ""), Char(10)),
            !IsBlank(Trim(Value))
        ),
        start: Coalesce(Max(colLista, Nr), 0)
    }},
    Collect(
        colLista,
        ForAll(
            Sequence(CountRows(rader)) As n,
            With(
                {{ rad: Index(rader, n.Value).Value }},
                With(
                    {{
                        delar: If(
                            !IsBlank(Find(Char(9), rad)), Split(rad, Char(9)),
                            !IsBlank(Find(";", rad)), Split(rad, ";"),
                            !IsBlank(Find(" - ", rad)), Split(rad, " - "),
                            !IsBlank(Find(" = ", rad)), Split(rad, " = "),
                            Split(rad, Char(9))
                        )
                    }},
                    With(
                        {{
                            mal: Trim(First(delar).Value),
                            sv: If(CountRows(delar) > 1, Trim(Last(delar).Value), "")
                        }},
                        {{
                            Nr: start + n.Value,
                            Mal: mal,
                            Svenska: sv,
                            Genus: {genusforslag("mal")},
                            BankID: 0
                        }}
                    )
                )
            )
        )
    )
);
Reset(txtKlistra)"""

BYT = f"""ClearCollect(colListaTmp, Filter(colLista, BankID = 0));
ForAll(
    colListaTmp As r,
    Patch(
        colLista,
        LookUp(colLista, Nr = r.Nr),
        {{ Mal: r.Svenska, Svenska: r.Mal, Genus: {genusforslag("r.Svenska")} }}
    )
);
Clear(colListaTmp)"""

VARNING = (
    'If(CountRows(Filter(colLista, IsBlank(Trim(Svenska)) || IsBlank(Trim(Mal)))) > 0, "Någon rad saknar ord.", '
    'IsBlank(Trim(txtListNamn.Text)), "Skriv ett namn på listan.", "")'
)

SPARA_LISTA = """With(
    {
        bok: Coalesce(cmbBok.Selected.ID, 0),
        kap: Coalesce(cmbKapitel.Selected.ID, 0)
    },
    // 1. Nya glosor (inte hämtade ur kapitlet) sparas också i kapitlets glosbank,
    //    så att nästa lärare som väljer kapitlet hittar dem. Finns glosan redan där återanvänds den.
    If(
        kap > 0,
        ClearCollect(colListaNya, Filter(colLista, BankID = 0));
        ForAll(
            colListaNya As r,
            With(
                { fanns: LookUp(glosor_glosor, KapitelID = kap && Title = Trim(r.Mal) && Svenska = Trim(r.Svenska)) },
                Patch(
                    colLista,
                    LookUp(colLista, Nr = r.Nr),
                    {
                        BankID: If(
                            IsBlank(fanns.ID),
                            Patch(
                                glosor_glosor,
                                Defaults(glosor_glosor),
                                {
                                    Title: Trim(r.Mal),
                                    Svenska: Trim(r.Svenska),
                                    Genus: r.Genus,
                                    Sprak: varGrupp.Sprak,
                                    BokID: bok,
                                    KapitelID: kap,
                                    SkapadAv: User().FullName,
                                    SkapadAvEpost: MinEpost
                                }
                            ).ID,
                            fanns.ID
                        )
                    }
                )
            )
        );
        Clear(colListaNya)
    );
    // 2. Själva listan. Glosorna kopieras in som text (JSON) – ändringar i glosbanken påverkar inte listan.
    With(
        {
            falt: {
                Title: Trim(txtListNamn.Text),
                Beskrivning: Trim(txtListBeskr.Text),
                GruppID: varGrupp.ID,
                Sprak: varGrupp.Sprak,
                BokID: bok,
                KapitelID: kap,
                Aktiv: chkListAktiv.Checked,
                Glosor: JSON(
                    ForAll(colLista As r, { m: Trim(r.Mal), s: Trim(r.Svenska), g: r.Genus, b: r.BankID }),
                    JSONFormat.Compact
                )
            }
        },
        With(
            {
                sparad: If(
                    IsBlank(varLista),
                    Patch(glosor_gloslistor, Defaults(glosor_gloslistor), falt, { LarareNamn: User().FullName, LarareEpost: MinEpost }),
                    Patch(glosor_gloslistor, LookUp(glosor_gloslistor, ID = varLista.ID), falt)
                )
            },
            If(
                IsBlank(sparad.ID),
                Notify("Något gick fel: " & First(Errors(glosor_gloslistor)).Message, NotificationType.Error),
                Set(varLista, sparad);
                Notify("Gloslistan är sparad.", NotificationType.Success);
                Navigate(scrGrupp, ScreenTransition.None)
            )
        )
    )
)"""

TIPS = '''"Tips när du skriver glosor

• Skriv grundform om inget annat ska tränas.
• Skriv gärna artikel på substantiv: la casa, der Hund – inte bara casa, Hund.
• Genusknappen efter ordet färgar det: röd = femininum, blå = maskulinum, grön = neutrum. Appen föreslår genus utifrån artikeln.
• Flera godkända svar: skriv / mellan (la casa / el hogar). Valfri del inom parentes: (se) llamar.
• Klistra in från Word eller Excel: en glosa per rad, tabb mellan målspråk och svenska."'''


def skarm_lista():
    B = "(Parent.TemplateWidth - 220) / 2"
    bank = galleri(
        "galBank",
        BANK,
        44,
        [
            ctl(
                "chkBank",
                KRYSS,
                dict(
                    Label='""',
                    Default="ThisItem.ID in colLista.BankID",
                    OnCheck=BANK_IN,
                    OnUncheck="RemoveIf(colLista, BankID = ThisItem.ID)",
                    **pos(8, 6, 40, 30),
                ),
            ),
            inmatning(
                "txtBankMal",
                varde="ThisItem.Title",
                Color=genusfarg("ThisItem.Genus"),
                OnChange="Patch(glosor_glosor, ThisItem, { Title: Trim(Self.Text) })",
                **pos(48, 4, B, 36),
            ),
            inmatning(
                "txtBankSv",
                varde="ThisItem.Svenska",
                OnChange="Patch(glosor_glosor, ThisItem, { Svenska: Trim(Self.Text) })",
                **pos(f"52 + {B}", 4, B, 36),
            ),
            genusknapp(
                "btnBankGenus",
                "ThisItem.Genus",
                f"Patch(glosor_glosor, ThisItem, {{ Genus: {nasta_genus('ThisItem.Genus')} }})",
                **pos("Parent.TemplateWidth - 124", 7, 78, 30),
            ),
            kryssknapp(
                "btnBankTaBort",
                "Remove(glosor_glosor, ThisItem)",
                Visible="ThisItem.SkapadAvEpost = MinEpost",
                **pos("Parent.TemplateWidth - 42", 7, 38, 30),
            ),
            avdelare("rectBankLinje"),
        ],
        Visible=f"!IsBlank({KAPITEL})",
    )
    kalla = kort(
        "conLiKalla",
        [
            rubrik("txtLiSteg1", '"1. Bok och kapitel (valfritt)"'),
            hjalptext(
                "txtLiSteg1Info",
                '"Kopplar du listan till ett kapitel ser du glosorna som redan lagts in där. Dina nya glosor sparas också till kapitlet, så att kollegorna hittar dem."',
            ),
            rad(
                "conLiBokKapitel",
                [
                    kombo(
                        "cmbBok",
                        "Sort(Filter(glosor_bocker, Sprak = varGrupp.Sprak), Title)",
                        "ThisItem.Title",
                        "Ingen bok",
                        FillPortions=1,
                        DefaultSelectedItems="Filter(glosor_bocker, ID = varBokID)",
                        OnChange="Set(varKapitelID, 0);\nReset(cmbKapitel)",
                    ),
                    kombo(
                        "cmbKapitel",
                        "Sort(Filter(glosor_kapitel, BokID = Coalesce(cmbBok.Selected.ID, -1)), Ordning)",
                        "ThisItem.Title",
                        "Inget kapitel",
                        FillPortions=1,
                        DefaultSelectedItems="Filter(glosor_kapitel, ID = varKapitelID)",
                        DisplayMode=KRAVER_BOK,
                        OnChange=FORESLA_NAMN,
                    ),
                ],
            ),
            rad(
                "conLiNyBok",
                [
                    inmatning("txtNyBok", "Ny bok…", FillPortions=1),
                    knapp("btnNyBok", '"Skapa bok"', SKAPA_BOK, sekundar=True, Width=130),
                    inmatning("txtNyttKapitel", "Nytt kapitel i boken…", FillPortions=1, DisplayMode=KRAVER_BOK),
                    knapp("btnNyttKapitel", '"Skapa kapitel"', SKAPA_KAPITEL, sekundar=True, Width=140, DisplayMode=KRAVER_BOK),
                ],
            ),
            rubrik(
                "txtLiBank",
                '"Glosor i kapitlet (" & CountRows(galBank.AllItems) & ")"',
                Visible=f"!IsBlank({KAPITEL})",
            ),
            hjalptext(
                "txtLiBankInfo",
                '"Bocka för glosorna du vill ha med. Rättar du en glosa här ändras den för alla lärare – men inte i listor som redan är sparade, där finns en egen kopia."',
                Visible=f"!IsBlank({KAPITEL})",
            ),
            rad(
                "conLiMarkera",
                [
                    knapp("btnMarkeraAlla", '"Markera alla"', MARKERA_ALLA, sekundar=True, Width=150),
                    knapp(
                        "btnAvmarkeraAlla",
                        '"Avmarkera alla"',
                        "RemoveIf(colLista, BankID > 0 && BankID in galBank.AllItems.ID)",
                        sekundar=True,
                        Width=150,
                    ),
                ],
                Visible=f"!IsBlank({KAPITEL})",
            ),
            hjalptext(
                "txtLiBankTom",
                '"Inga glosor i kapitlet än. Glosorna du lägger in i listan sparas hit."',
                Visible=f"!IsBlank({KAPITEL}) && CountRows(galBank.AllItems) = 0",
            ),
            bank,
            ctl(
                "conLiTips",
                CONTAINER,
                dict(
                    LayoutDirection="LayoutDirection.Vertical",
                    LayoutAlignItems="LayoutAlignItems.Stretch",
                    LayoutGap=8,
                    Fill="Tema.PrimarLjus",
                    DropShadow="DropShadow.None",
                    RadiusTopLeft=8,
                    RadiusTopRight=8,
                    RadiusBottomLeft=8,
                    RadiusBottomRight=8,
                    PaddingTop=12,
                    PaddingBottom=12,
                    PaddingLeft=14,
                    PaddingRight=14,
                    Height=230,
                    LayoutMinHeight=160,
                    Visible=f"IsBlank({KAPITEL})",
                ),
                [text("txtLiTips", TIPS, storlek=11, FillPortions=1)],
                variant="AutoLayout",
            ),
        ],
        FillPortions=1,
        LayoutMinWidth=400,
    )

    R = "(Parent.TemplateWidth - 140) / 2"
    galLista = galleri(
        "galLista",
        "colLista",
        44,
        [
            inmatning(
                "txtRadMal",
                varde="ThisItem.Mal",
                Color=genusfarg("ThisItem.Genus"),
                OnChange="Patch(colLista, LookUp(colLista, Nr = ThisItem.Nr), { Mal: Self.Text })",
                **pos(4, 4, R, 36),
            ),
            inmatning(
                "txtRadSv",
                varde="ThisItem.Svenska",
                OnChange="Patch(colLista, LookUp(colLista, Nr = ThisItem.Nr), { Svenska: Self.Text })",
                **pos(f"8 + {R}", 4, R, 36),
            ),
            genusknapp(
                "btnRadGenus",
                "ThisItem.Genus",
                f"Patch(colLista, LookUp(colLista, Nr = ThisItem.Nr), {{ Genus: {nasta_genus('ThisItem.Genus')} }})",
                **pos("Parent.TemplateWidth - 124", 7, 78, 30),
            ),
            kryssknapp(
                "btnRadTaBort",
                "Remove(colLista, LookUp(colLista, Nr = ThisItem.Nr))",
                **pos("Parent.TemplateWidth - 42", 7, 38, 30),
            ),
            avdelare("rectRadLinje"),
        ],
        LayoutMinHeight=200,
    )
    listan = kort(
        "conLiLista",
        [
            rubrik("txtLiSteg2", '"2. Gloslistan"'),
            rad(
                "conLiNamn",
                [
                    inmatning(
                        "txtListNamn",
                        "Namn, t.ex. Kapitel 3 – Familjen",
                        varde=f"If({NY_LISTA}, varForslagNamn, varLista.Title)",
                        FillPortions=2,
                    ),
                    inmatning(
                        "txtListBeskr",
                        "Beskrivning (valfri), t.ex. Prov fredag v. 12",
                        varde=f'If({NY_LISTA}, "", varLista.Beskrivning)',
                        FillPortions=3,
                    ),
                ],
            ),
            kryss(
                "chkListAktiv",
                '"Aktiv – listan visas överst för eleverna"',
                Default=f"If({NY_LISTA}, true, varLista.Aktiv)",
            ),
            etikett("txtLiNyaEt", '"Lägg till nya glosor"'),
            rad(
                "conLiEnGlosa",
                [
                    inmatning("txtNyMal", "Målspråk, t.ex. la casa", FillPortions=1),
                    inmatning("txtNySv", "Svenska, t.ex. huset", FillPortions=1),
                    knapp("btnLaggTill", '"Lägg till"', LAGG_TILL_EN, ikon="Add", Width=130),
                ],
            ),
            inmatning(
                "txtKlistra",
                "…eller klistra in många på en gång: en glosa per rad, tabb (eller ; eller -) mellan orden",
                Type="TextInputType.Multiline",
                Height=80,
                LayoutMinHeight=80,
            ),
            rad(
                "conLiKlistraKnappar",
                [
                    knapp("btnTolka", '"Lägg till raderna"', TOLKA, sekundar=True, FillPortions=1),
                    knapp("btnByt", '"⇄ Byt plats på språken (nya rader)"', BYT, sekundar=True, FillPortions=1),
                ],
            ),
            rad(
                "conLiValdaRubrik",
                [
                    rubrik("txtLiValda", '"Glosor i listan (" & CountRows(colLista) & ")"', FillPortions=1),
                    knapp("btnTomLista", '"Töm"', "Clear(colLista)", sekundar=True, Width=90),
                ],
            ),
            hjalptext(
                "txtLiValdaInfo",
                '"Det här är listans egna kopior. Ändringar här påverkar inte kapitlets glosor eller andra listor."',
            ),
            galLista,
            text("txtListVarning", VARNING, hojd=22, storlek=11, farg="Tema.Fel"),
            knapp(
                "btnSparaLista",
                f'If({NY_LISTA}, "Spara gloslistan", "Spara ändringar")',
                SPARA_LISTA,
                ikon="Save",
                Height=48,
                LayoutMinHeight=48,
                DisplayMode="If(CountRows(colLista) > 0 && IsBlank(txtListVarning.Text), DisplayMode.Edit, DisplayMode.Disabled)",
            ),
        ],
        FillPortions=1,
        LayoutMinWidth=440,
    )
    innehall = kropp("conLiKropp", [kalla, listan])
    tillbaka = ('"Tillbaka till " & varGrupp.Title', "Navigate(scrGrupp, ScreenTransition.None)")
    return "scrLista", {"Fill": "Tema.Bakgrund", "OnVisible": LADDA_LISTA}, [
        skarm("Li", f'If({NY_LISTA}, "Ny gloslista", "Redigera: " & varLista.Title)', innehall, tillbaka)
    ]


# ---------- App.Formulas ----------


def app_formulas():
    r = [
        "// Klistra in i App → egenskapen Formulas (välj App i trädvyn, sedan Formulas i listan uppe till vänster).",
        "",
        "// Adressen till elevernas övningssida. Används för elevlänkarna.",
        'WebbAdress = "https://fjellandermedia.github.io/glosor/";',
        "",
        "// Inloggad lärares e-post med små bokstäver. Används för att hitta lärarens grupper.",
        "MinEpost = Lower(User().Email);",
        "",
        "// Färgschemat. Alla färger i appen hämtas härifrån – ändra en färgkod så ändras hela appen.",
        "Tema = {",
    ]
    for i, (namn, hex_, beskr) in enumerate(TEMA):
        komma = "," if i < len(TEMA) - 1 else ""
        r.append(f'    {namn}: ColorValue("{hex_}"){komma}    // {beskr}')
    r += ["};", "", "Sprakval = Table("]
    for i, (kod, namn) in enumerate(SPRAKVAL):
        komma = "," if i < len(SPRAKVAL) - 1 else ""
        r.append(f'    {{ Kod: "{kod}", Namn: "{namn}" }}{komma}')
    r += [
        ");",
        "",
        "// Förslag på genus utifrån språk och artikel. m = maskulinum, f = femininum, n = neutrum.",
        "GenusArtiklar = Table(",
    ]
    poster = []
    for sprak, m, f, n in GENUS_ARTIKLAR:
        for genus, artiklar in (("m", m), ("f", f), ("n", n)):
            for a in artiklar:
                poster.append(f'    {{ Sprak: "{sprak}", Artikel: "{a}", Genus: "{genus}" }}')
    r += [p + ("," if i < len(poster) - 1 else "") for i, p in enumerate(poster)]
    r += [");"]
    return "\n".join(r) + "\n"


def till_svensk_syntax(kod):
    """, -> ; och ; -> ;; utanför kommentarer och textsträngar."""
    ut = []
    for rad_ in kod.split("\n"):
        if rad_.lstrip().startswith("//"):
            ut.append(rad_)
            continue
        kodbit, sep, kommentar = rad_.partition("    //")
        delar = re.split(r'("(?:[^"]|"")*")', kodbit)
        for i in range(0, len(delar), 2):
            delar[i] = delar[i].replace(";", ";;").replace(",", ";")
        ut.append("".join(delar) + sep + kommentar)
    return "\n".join(ut)


# ---------- YAML-utskrift ----------


def skriv_varde(rader, nyckel, v, indrag):
    s = "=" + str(v)
    pad = " " * indrag
    if "\n" in s or any(t in s for t in (": ", " #", "\t")) or s.endswith(":"):
        rader.append(f"{pad}{nyckel}: |-")
        for r in s.split("\n"):
            rader.append(f"{pad}  {r}" if r else "")
    else:
        rader.append(f"{pad}{nyckel}: {s}")


def skriv_kontroll(rader, k, indrag):
    pad = " " * indrag
    rader.append(f"{pad}- {k['namn']}:")
    rader.append(f"{pad}    Control: {k['typ']}")
    if k["variant"]:
        rader.append(f"{pad}    Variant: {k['variant']}")
    rader.append(f"{pad}    Properties:")
    for nyckel, v in k["props"].items():
        skriv_varde(rader, nyckel, v, indrag + 6)
    if k["children"]:
        rader.append(f"{pad}    Children:")
        for barn in k["children"]:
            skriv_kontroll(rader, barn, indrag + 6)


def skriv_skarm(namn, props, kontroller):
    rader = ["Screens:", f"  {namn}:", "    Properties:"]
    for nyckel, v in props.items():
        skriv_varde(rader, nyckel, v, 6)
    rader.append("    Children:")
    for k in kontroller:
        skriv_kontroll(rader, k, 6)
    return "\n".join(rader) + "\n"


def skriv_kontroller(kontroller):
    rader = []
    for k in kontroller:
        skriv_kontroll(rader, k, 0)
    return "\n".join(rader) + "\n"


def kontrollera_unika(skarmar):
    sedda = {}

    def ga(k, skarm_):
        if k["namn"] in sedda:
            raise SystemExit(f"Dubbelt kontrollnamn: {k['namn']} ({skarm_} och {sedda[k['namn']]})")
        sedda[k["namn"]] = skarm_
        for b in k["children"]:
            ga(b, skarm_)

    for namn, _, kontroller in skarmar:
        if namn in sedda:
            raise SystemExit(f"Dubbelt namn: {namn}")
        sedda[namn] = namn
        for k in kontroller:
            ga(k, namn)


def main():
    skarmar = [skarm_grupper(), skarm_grupp_inst(), skarm_grupp(), skarm_lista()]
    kontrollera_unika(skarmar)
    (UT / "kontroller").mkdir(parents=True, exist_ok=True)
    for gammal in [*UT.glob("*.yaml"), *(UT / "kontroller").glob("*.yaml")]:
        gammal.unlink()
    for i, (namn, props, kontroller) in enumerate(skarmar, 1):
        fil = UT / f"{i}-{namn}.yaml"
        fil.write_text(skriv_skarm(namn, props, kontroller), encoding="utf-8")
        (UT / "kontroller" / f"{i}-{namn}.yaml").write_text(skriv_kontroller(kontroller), encoding="utf-8")
        print("skrev", fil.relative_to(ROT))
    formler = app_formulas()
    (UT / "App.Formulas.txt").write_text(formler, encoding="utf-8")
    sv = (
        "// Svensk version: semikolon mellan argument och dubbelsemikolon mellan formlerna.\n"
        "// Använd den här om Power Apps Studio är på svenska. Annars: App.Formulas.txt.\n"
        + till_svensk_syntax(formler)
    )
    (UT / "App.Formulas.sv.txt").write_text(sv, encoding="utf-8")
    print("skrev powerapps/App.Formulas.txt och App.Formulas.sv.txt")


if __name__ == "__main__":
    main()
