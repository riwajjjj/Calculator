# Scientific calculator

A web scientific calculator modelled on the Casio ClassWiz fx-991CW+, with 13 apps:
Calculate, Statistics, Table, Equation, Inequality, Distribution, Complex, Matrix,
Vector, Spreadsheet, Ratio, Math Box and Base-N.

Plain HTML, CSS and JavaScript. No build step and no libraries.

## Folder structure

```
scientific-calculator/
├── index.html        Page layout: calculator body, display, keypad, panels
├── css/
│   └── style.css     All styling: theme colours, LCD screen, keys, apps, dark mode
├── js/
│   ├── engine.js     Maths core: expression parser, real/complex/matrix/vector maths,
│   │                 calculus, probability, and output formats (fractions, surds, …)
│   ├── apps.js       The 12 apps besides Calculate
│   └── main.js       Calculate app, Home screen, Catalog, Format, Variables, CALC,
│                     Settings, history and saving
└── README.md
```

The scripts must load in this order: `engine.js`, then `apps.js`, then `main.js`
(already set up in `index.html`).

## Running it

- **On your computer:** open `index.html` in a browser.
- **On GitHub Pages:** upload the whole folder to a repository, then turn on
  Settings → Pages and choose the branch. Keep the folder structure as it is.

The fonts (Sora and JetBrains Mono) load from Google Fonts. Without internet the
calculator still works and uses your system fonts.

## Keyboard shortcuts (Calculate app)

| Key                                       | Action                       |
|-------------------------------------------|------------------------------|
| `0–9` `.` `+ - * /` `^` `( )` `!` `%` `,` | Type as shown                |
| `Enter` or `=`                            | Calculate                    |
| `Backspace`                               | Delete                       |
| `Esc`                                     | Clear (or close a panel)     |
| `←` `→` `Home` `End`                      | Move the cursor              |
| `s` `c` `t`                               | sin, cos, tan                |
| `l` `g` `r`                               | ln, log, √                   |
| `p` `e` `a`                               | π, e, Ans                    |
| `x` `y` `z`                               | Variables                    |
| `E`                                       | ×10ˣ                         |
| `f`                                       | Switch exact / decimal (S⇔D) |

Other functions (∫, d/dx, Σ, Pol, GCD, constants, unit conversions…) are in the Catalog.

## Roots

- Square root: `√` then the number, e.g. `√ 8`. `3√8` means 3 × √8 = 6√2.
- Cube root: `2nd` then `√` (∛), then the number.
- Any root: type the root number, press `2nd` then `xʸ` (ˣ√), then the number.
  `4` `ˣ√` `8` is the 4th root of 8 and shows as ⁴√(8).

## Saved data

Settings, variables, history and app data are saved in the browser's local storage.
Settings → Reset clears everything.